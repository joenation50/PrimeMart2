'use client';

import { ShieldAlert, LogOut } from 'lucide-react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';

export default function BannedPage() {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    router.replace('/login');
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-red-500/10 border border-red-500/20">
        <ShieldAlert className="h-12 w-12 text-red-500" />
      </div>
      <h1 className="text-3xl font-black text-foreground mb-2">Account Suspended</h1>
      <p className="text-muted-foreground max-w-md mb-8">
        Your PrimeMart account has been suspended for violating our terms of service. If you believe this was a mistake, please contact support.
      </p>
      
      <div className="flex gap-4">
        <button 
          onClick={handleLogout}
          className="flex items-center gap-2 rounded-xl bg-secondary px-6 py-3 text-sm font-bold text-foreground hover:bg-secondary/80 transition-colors"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
        <a 
          href="mailto:support@primemartapp.name.ng" 
          className="rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Contact Support
        </a>
      </div>
    </div>
  );
}