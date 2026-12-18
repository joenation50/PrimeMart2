'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Link2, Loader2, CheckCircle2, AlertCircle, Copy, Info, Share2, AlertTriangle,
} from 'lucide-react';

export default function AdminResetLinkPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    actionLink: string;
    email: string;
    redirectTo?: string;
    actualRedirect?: string;
    redirectMatched?: boolean;
  } | null>(null);
  const [copied, setCopied] = useState<'link' | 'message' | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/admin/generate-reset-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || 'Failed to generate link.');
      } else {
        setResult(data);
      }
    } catch {
      setError('Network error. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  async function copyToClipboard(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch { /* fall through to legacy */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }

  async function copyLink() {
    if (!result) return;
    const ok = await copyToClipboard(result.actionLink);
    if (ok) {
      setCopied('link');
      setTimeout(() => setCopied(null), 2000);
    }
  }

  async function copyWhatsAppMessage() {
    if (!result) return;
    const msg = `Hi! Here's your PrimeMart password reset link. Open it, set a new password, and log in. The link expires soon, so please use it right away:\n\n${result.actionLink}`;
    const ok = await copyToClipboard(msg);
    if (ok) {
      setCopied('message');
      setTimeout(() => setCopied(null), 2000);
    }
  }

  async function shareLink() {
    if (!result) return;
    const message = `Hi! Here's your PrimeMart password reset link:\n\n${result.actionLink}`;
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({ title: 'PrimeMart password reset', text: message });
      } catch { /* user cancelled */ }
    } else {
      copyWhatsAppMessage();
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

        <div className="mb-6">
          <h1 className="text-2xl font-black text-foreground flex items-center gap-2">
            <Link2 className="h-6 w-6 text-primary" /> Generate Password Reset Link
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Creates a one-time link the user can open to set a new password themselves.
            No email is sent — you share the link directly via WhatsApp.
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-500/10 p-4 text-red-500 border border-red-500/20">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-3xl p-6 space-y-5 shadow-sm">
          <div>
            <label className="mb-2 block text-sm font-bold text-foreground">User Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="theuser@example.com"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary transition"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Must match the email the user signed up with.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || !email.trim()}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 disabled:opacity-50 transition"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Generate Reset Link'}
          </button>
        </form>

        {result && (
          <div className="mt-6 bg-green-500/5 border border-green-500/30 rounded-3xl p-6 space-y-4 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-2 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
              <p className="font-bold">Link Generated</p>
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-blue-500/10 border border-blue-500/20 p-3 text-blue-600 dark:text-blue-400">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="text-xs font-medium leading-relaxed space-y-1">
                <p className="font-bold">Send this to {result.email}</p>
                <p className="opacity-80">The link expires in ~1 hour. Generate a fresh one if it stops working.</p>
                <p className="opacity-80">
                  ⚠️ <strong>Don&apos;t click it yourself</strong> — it will sign you in as the user.
                  Test in a private/incognito window if you need to verify.
                </p>
              </div>
            </div>

            {result.redirectMatched === false && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="text-xs font-medium leading-relaxed">
                  <p className="font-bold">Redirect URL was rewritten by Supabase</p>
                  <p className="mt-1 opacity-80">
                    Requested: <code className="break-all">{result.redirectTo}</code>
                  </p>
                  <p className="opacity-80">
                    Actual: <code className="break-all">{result.actualRedirect}</code>
                  </p>
                  <p className="mt-1 opacity-80">
                    Add <code>https://primemartapp.name.ng/**</code> to Supabase → Authentication → URL Configuration.
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-background border border-border p-3 font-mono text-[11px] break-all text-foreground max-h-32 overflow-y-auto">
              {result.actionLink}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={copyLink}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition"
              >
                <Copy className="h-3.5 w-3.5" /> {copied === 'link' ? 'Copied!' : 'Copy Link'}
              </button>
              <button
                onClick={copyWhatsAppMessage}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-xs font-bold text-foreground hover:bg-secondary transition"
              >
                <Copy className="h-3.5 w-3.5" /> {copied === 'message' ? 'Copied!' : 'WhatsApp Text'}
              </button>
              <button
                onClick={shareLink}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-xs font-bold text-foreground hover:bg-secondary transition"
              >
                <Share2 className="h-3.5 w-3.5" /> Share
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}