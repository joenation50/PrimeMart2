'use server';

import { createServerSupabase } from '@/lib/supabase';
import { redirect } from 'next/navigation';

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const next = formData.get('next') as string;

  const supabase = await createServerSupabase();
  const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: error.message };

  if (authData?.user) {
    const { data: profile } = await supabase.from('users').select('account_status, role, seller_status').eq('id', authData.user.id).single();
    
    if (profile?.account_status === 'banned') {
      await supabase.auth.signOut();
      redirect('/banned');
    }
    
    if (!next) {
      if (profile?.role === 'admin') redirect('/admin');
      
      if (profile?.role === 'seller') {
        if (profile.seller_status === 'unpaid' || profile.seller_status === 'pending') {
          redirect('/seller/paywall');
        }
        redirect('/seller'); 
      }
      
      redirect('/marketplace'); 
    }
  }
  redirect(next || '/marketplace');
}

export async function signupAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const name = formData.get('name') as string || email.split('@')[0];
  
  // Extract the new fields from the 4-step signup flow
  const intent = formData.get('intent') as string || 'browse';
  const whatsapp = formData.get('whatsapp') as string || null;
  const city = formData.get('city') as string || null;
  const business_name = formData.get('business_name') as string || null;

  const supabase = await createServerSupabase();
  
  // 1. Create the Auth User
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) return { error: error.message };

  // 2. Create the Public User Profile
  if (data.user) {
    const isSelling = intent === 'sell';
    
    const { error: dbError } = await supabase.from('users').insert({
      id: data.user.id,
      name: name,
      email: email,
      phone: whatsapp,
      role: isSelling ? 'seller' : 'buyer',
      account_mode: 'store', // <--- Added Default Mode
      seller_status: isSelling ? 'unpaid' : null,
      seller_code: `USR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      country: 'NG',
      timezone: 'Africa/Lagos',
      auth_method: 'email',
      account_status: 'active',
      verification_level: 'none'
    });

    if (dbError) {
      console.error("Database Insert Error:", dbError);
      return { error: "Failed to create user profile. Please contact support." };
    }

    // Optional: If they are selling, you might want to auto-create a basic seller profile
    if (isSelling) {
      await supabase.from('seller_profiles').insert({
        user_id: data.user.id,
        real_name: name,
        business_name: business_name || `${name}'s Store`,
        based_city: city || 'Lagos',
        based_country: 'NG'
      });
    }
  }

  // 3. Handle Redirects
  if (!data.session) {
    return { requiresEmailConfirmation: true, email };
  }
  
  // If they intended to sell, send them straight to the paywall!
  if (intent === 'sell') {
    return { redirectTo: '/seller/paywall?mode=store' };
  }
  
  return { redirectTo: '/marketplace' };
}