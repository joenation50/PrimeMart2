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

    // 1. Verify the caller is an admin
    const supabase = await createServerSupabase();
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

    const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
    if (profile?.role !== 'admin') return NextResponse.json({ error: 'Admin only.' }, { status: 403 });

    // 2. Ensure service role key exists
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      return NextResponse.json(
        { error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY. Add it in Render environment variables.' },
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

    // 5. Read both camelCase and snake_case (Supabase SDK quirk)
    const props = data.properties as unknown as {
      action_link?: string;
      actionLink?: string;
      redirect_to?: string;
      redirectTo?: string;
    };

    const actionLink = props.action_link || props.actionLink || '';
    const actualRedirect = props.redirect_to || props.redirectTo || redirectTo;

    if (!actionLink) {
      return NextResponse.json(
        { error: 'Supabase did not return a valid link. Check your project settings.' },
        { status: 500 }
      );
    }

    // 6. Build the CLEAN PrimeMart-branded short link
    let cleanLink = actionLink; // fallback if parsing fails
    try {
      const verifyUrl = new URL(actionLink);
      const token = verifyUrl.searchParams.get('token') || verifyUrl.searchParams.get('hashed_token') || '';
      if (token) {
        cleanLink = `${siteUrl}/r/${encodeURIComponent(token)}`;
      }
    } catch {
      // Keep the raw link if parsing fails
    }

    return NextResponse.json({
      success: true,
      actionLink,      // raw Supabase link (for backup/debugging)
      cleanLink,       // PrimeMart-branded link (this is what the admin sends)
      email,
      redirectTo,
      actualRedirect,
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