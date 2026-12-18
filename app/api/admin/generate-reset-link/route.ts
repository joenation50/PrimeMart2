import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createServerSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.email !== 'string' || !body.email.trim()) {
      return NextResponse.json({ error: 'A valid email is required.' }, { status: 400 });
    }
    const email = body.email.trim().toLowerCase();

    // 1. Admin check
    const supabase = await createServerSupabase();
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

    const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
    if (profile?.role !== 'admin') return NextResponse.json({ error: 'Admin only.' }, { status: 403 });

    // 2. Service key
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      return NextResponse.json(
        { error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY.' },
        { status: 500 }
      );
    }

    // 3. Admin client
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 4. Generate the recovery link
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://primemartapp.name.ng').replace(/\/$/, '');
    const redirectTo = `${siteUrl}/reset-password`;

    const { data, error } = await admin.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: { redirectTo },
    });

    if (error) {
      const isMissing = /not\s*found/i.test(error.message);
      return NextResponse.json(
        { error: isMissing ? `No user found with email "${email}".` : error.message },
        { status: 400 }
      );
    }

    if (!data?.properties) {
      return NextResponse.json({ error: 'Could not generate a link. Try again.' }, { status: 500 });
    }

    const props = data.properties as unknown as {
      action_link?: string;
      hashed_token?: string;
    };

    const actionLink = props.action_link || '';
    if (!actionLink) {
      return NextResponse.json({ error: 'Supabase did not return a valid link.' }, { status: 500 });
    }

    // 5. Encode action_link in a PrimeMart-branded short URL
    const encoded = Buffer.from(actionLink, 'utf-8').toString('base64url');
    const cleanLink = `${siteUrl}/r/${encoded}`;

    return NextResponse.json({
      success: true,
      cleanLink,
      actionLink,
      email,
      redirectTo,
      expiresIn: '~1 hour',
    });
  } catch (err: any) {
    console.error('[generate-reset-link] error:', err);
    return NextResponse.json(
      { error: err?.message || 'Unexpected error. Check server logs.' },
      { status: 500 }
    );
  }
}