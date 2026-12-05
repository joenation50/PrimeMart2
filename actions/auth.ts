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
    const { data: profile } = await supabase.from('users').select('account_status, role').eq('id', authData.user.id).single();
    if (profile?.account_status === 'banned') {
      await supabase.auth.signOut();
      redirect('/banned');
    }
    if (!next) {
      if (profile?.role === 'admin') redirect('/admin');
      if (profile?.role === 'seller') redirect('/seller');
      redirect('/buyer'); 
    }
  }
  redirect(next || '/marketplace');
}

export async function signupAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const name = formData.get('name') as string || email.split('@')[0];

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) return { error: error.message };

  if (data.user) {
    await supabase.from('users').insert({
      id: data.user.id,
      name: name,
      email: email,
      role: 'buyer',
      seller_code: `USR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      country: 'NG',
      timezone: 'Africa/Lagos',
      auth_method: 'email',
      account_status: 'active',
      verification_level: 'none'
    });
  }

  if (!data.session) return { requiresEmailConfirmation: true, email };
  return { redirectTo: '/marketplace' };
}