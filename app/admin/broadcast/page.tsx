'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import {
  ArrowLeft, Megaphone, Loader2, CheckCircle2, AlertCircle,
  Users, ShoppingBag, Store, Briefcase, Send, Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const AUDIENCES = [
  { id: 'all',        label: 'All Users',    desc: 'Everyone (buyers + sellers + freelancers)', icon: Users,         color: 'text-primary',     bg: 'bg-primary/10' },
  { id: 'buyers',     label: 'Buyers Only',  desc: 'Accounts with role = buyer',                icon: ShoppingBag,   color: 'text-blue-500',    bg: 'bg-blue-500/10' },
  { id: 'sellers',    label: 'Store Sellers', desc: 'Sellers in store mode',                     icon: Store,         color: 'text-orange-500',  bg: 'bg-orange-500/10' },
  { id: 'freelancers',label: 'Freelancers',  desc: 'Sellers in freelancer mode',                icon: Briefcase,     color: 'text-teal-500',    bg: 'bg-teal-500/10' },
];

export default function AdminBroadcastPage() {
  const [audience, setAudience] = useState('all');
  const [title, setTitle] = useState('PrimeMart Announcement');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ count: number } | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) { setError('Message cannot be empty.'); return; }

    setSending(true);
    setError(null);
    setResult(null);

    try {
      const supabase = createBrowserSupabase();

      // Fetch target user IDs
      let query = supabase.from('users').select('id');
      if (audience === 'buyers') query = query.eq('role', 'buyer');
      else if (audience === 'sellers') query = query.eq('role', 'seller').eq('account_mode', 'store');
      else if (audience === 'freelancers') query = query.eq('role', 'seller').eq('account_mode', 'freelancer');

      const { data: users, error: usersErr } = await query;
      if (usersErr) throw new Error(usersErr.message);
      if (!users || users.length === 0) throw new Error('No users match this audience.');

      // Batch insert notifications (chunk 500 at a time)
      const rows = users.map((u: any) => ({
        user_id: u.id,
        type: 'broadcast',
        title: title.trim() || 'PrimeMart Announcement',
        body: message.trim(),
        link: link.trim() || null,
      }));

      let inserted = 0;
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows.slice(i, i + 500);
        const { error } = await supabase.from('notifications').insert(chunk);
        if (error) throw new Error(error.message);
        inserted += chunk.length;
      }

      setResult({ count: inserted });
      setMessage('');
      setLink('');
    } catch (err: any) {
      setError(err.message || 'Broadcast failed.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8 pb-32">
      <div className="max-w-lg mx-auto">
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Admin
        </Link>

        <div className="mb-6 flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-500/10 text-orange-500">
            <Megaphone className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-foreground">Broadcast Notification</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Send an announcement to a group of users. It appears in their notification list — no email or push needed.
            </p>
          </div>
        </div>

        {result && (
          <div className="mb-4 rounded-2xl border border-green-500/30 bg-green-500/10 p-4 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2">
            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-green-600 dark:text-green-400">
                Sent to {result.count} {result.count === 1 ? 'user' : 'users'}
              </p>
              <p className="text-sm text-muted-foreground mt-0.5">
                Users will see it in their notification list. Bell badge will update automatically.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4 flex items-start gap-2 text-red-500">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        <form onSubmit={handleSend} className="rounded-3xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">

          {/* Audience */}
          <div>
            <label className="mb-2 block text-sm font-bold text-foreground">Send to</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AUDIENCES.map((a) => {
                const Icon = a.icon;
                const isActive = audience === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAudience(a.id)}
                    disabled={sending}
                    className={cn(
                      'flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-all active:scale-[0.98]',
                      isActive
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-background hover:border-primary/40'
                    )}
                  >
                    <div className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', a.bg)}>
                      <Icon className={cn('h-5 w-5', a.color)} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={cn('text-sm font-bold', isActive ? 'text-primary' : 'text-foreground')}>
                        {a.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground truncate">{a.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="mb-2 block text-sm font-bold text-foreground">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="PrimeMart Announcement"
              maxLength={80}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary transition-all"
              disabled={sending}
            />
          </div>

          {/* Message */}
          <div>
            <label className="mb-2 block text-sm font-bold text-foreground">Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell your users what's new..."
              rows={4}
              maxLength={300}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary resize-none transition-all"
              disabled={sending}
            />
            <p className="text-[10px] text-muted-foreground mt-1 text-right">
              {message.length}/300
            </p>
          </div>

          {/* Optional link */}
          <div>
            <label className="mb-2 block text-sm font-bold text-foreground">
              Link <span className="text-muted-foreground font-medium">(optional)</span>
            </label>
            <input
              type="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="/marketplace or /gigs — where should tapping the notification take them?"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary transition-all"
              disabled={sending}
            />
          </div>

          <div className="rounded-xl bg-blue-500/5 border border-blue-500/20 p-3 flex items-start gap-2 text-blue-600 dark:text-blue-400">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">
              Broadcasts appear in the notification bell + list. Users can mark them as read.
              This is a database write — no third-party push service required.
            </p>
          </div>

          <button
            type="submit"
            disabled={sending || !message.trim()}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-black text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {sending ? (
              <><Loader2 className="h-5 w-5 animate-spin" /> Sending...</>
            ) : (
              <><Send className="h-4 w-4" /> Send Broadcast</>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}