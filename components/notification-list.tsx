'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Loader2, Bell, AtSign, UserPlus, Star, Package, Megaphone,
  Info, CheckCheck, ArrowLeft, Inbox, RefreshCw,
} from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';

const TYPE_META: Record<string, { icon: any; color: string; bg: string; label: string }> = {
  mention:   { icon: AtSign,    color: 'text-primary',      bg: 'bg-primary/10',      label: 'Mention' },
  follow:    { icon: UserPlus,  color: 'text-blue-500',     bg: 'bg-blue-500/10',     label: 'New Follower' },
  review:    { icon: Star,      color: 'text-amber-500',    bg: 'bg-amber-500/10',    label: 'New Review' },
  order:     { icon: Package,   color: 'text-emerald-500',  bg: 'bg-emerald-500/10',  label: 'Order' },
  broadcast: { icon: Megaphone, color: 'text-orange-500',   bg: 'bg-orange-500/10',   label: 'Announcement' },
  system:    { icon: Info,      color: 'text-muted-foreground', bg: 'bg-secondary',   label: 'System' },
};

function timeAgo(dateString: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function NotificationsList() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isSeller, setIsSeller] = useState(false);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    let channel: any = null;

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      setUserId(user.id);

      const { data: profile } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single();
      setIsSeller(profile?.role === 'seller' || profile?.role === 'admin');

      await fetchAll(user.id);

      channel = supabase
        .channel(`notif_list_${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`,
          },
          () => fetchAll(user.id)
        )
        .subscribe();
    }

    load();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchAll(uid: string) {
    const supabase = createBrowserSupabase();
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(100);
    setNotifications(data || []);
    setLoading(false);
  }

  async function markAsRead(id: string) {
    const supabase = createBrowserSupabase();
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    );
  }

  async function handleTap(n: any) {
    if (!n.read_at) await markAsRead(n.id);
    if (n.link) router.push(n.link);
  }

  async function markAllRead() {
    if (!userId || markingAll) return;
    setMarkingAll(true);
    const supabase = createBrowserSupabase();
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null);
    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: new Date().toISOString() }))
    );
    setMarkingAll(false);
  }

  async function handleRefresh() {
    if (!userId || refreshing) return;
    setRefreshing(true);
    await fetchAll(userId);
    setRefreshing(false);
  }

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const backHref = isSeller ? '/seller' : '/buyer';

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link
            href={backHref}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-secondary transition-colors"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Link>
          <h1 className="flex-1 text-lg font-black text-foreground">Notifications</h1>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-50 transition-colors"
            aria-label="Refresh"
          >
            {refreshing ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : (
              <RefreshCw className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-4">
        {/* Summary bar */}
        {notifications.length > 0 && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 shadow-sm">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              <span className="text-sm font-bold text-foreground">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </span>
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                disabled={markingAll}
                className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/20 disabled:opacity-50 transition-colors"
              >
                {markingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="h-3.5 w-3.5" />
                )}
                Mark all read
              </button>
            )}
          </div>
        )}

        {/* List */}
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-border bg-card py-16 px-6 text-center shadow-sm">
            <div className="mb-4 grid h-20 w-20 place-items-center rounded-full bg-secondary">
              <Inbox className="h-10 w-10 text-muted-foreground/50" />
            </div>
            <h2 className="mb-1 text-lg font-black text-foreground">No notifications yet</h2>
            <p className="text-sm text-muted-foreground max-w-xs">
              When someone mentions you, follows your store, or sends an announcement — it will show up here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => {
              const meta = TYPE_META[n.type] || TYPE_META.system;
              const Icon = meta.icon;
              const isUnread = !n.read_at;

              return (
                <button
                  key={n.id}
                  onClick={() => handleTap(n)}
                  className={cn(
                    'group flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all active:scale-[0.98]',
                    isUnread
                      ? 'border-primary/30 bg-primary/5 hover:bg-primary/10'
                      : 'border-border bg-card hover:bg-secondary/50'
                  )}
                >
                  <div
                    className={cn(
                      'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                      meta.bg
                    )}
                  >
                    <Icon className={cn('h-5 w-5', meta.color)} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          'text-sm leading-snug',
                          isUnread
                            ? 'font-black text-foreground'
                            : 'font-bold text-foreground'
                        )}
                      >
                        {n.title}
                      </p>
                      {isUnread && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary animate-pulse" />
                      )}
                    </div>
                    {n.body && (
                      <p className="mb-1 line-clamp-2 break-words text-xs leading-relaxed text-muted-foreground">
                        {n.body}
                      </p>
                    )}
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
                      {meta.label} · {timeAgo(n.created_at)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}