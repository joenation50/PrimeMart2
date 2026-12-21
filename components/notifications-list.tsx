'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell, AtSign, UserPlus, Star, Package, Megaphone,
  Loader2, CheckCheck,
} from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';

function timeAgo(dateString: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getNotifMeta(type: string) {
  switch (type) {
    case 'mention':   return { icon: AtSign,    color: 'text-primary',          bg: 'bg-primary/10' };
    case 'follow':    return { icon: UserPlus,  color: 'text-blue-500',         bg: 'bg-blue-500/10' };
    case 'review':    return { icon: Star,      color: 'text-amber-500',        bg: 'bg-amber-500/10' };
    case 'order':     return { icon: Package,   color: 'text-emerald-500',      bg: 'bg-emerald-500/10' };
    case 'broadcast': return { icon: Megaphone, color: 'text-orange-500',       bg: 'bg-orange-500/10' };
    default:          return { icon: Bell,      color: 'text-muted-foreground', bg: 'bg-secondary' };
  }
}

export function NotificationsList() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const haptic = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10);
  };

  const fetchAll = useCallback(async (uid: string, supabase: any) => {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(200);
    setNotifications(data || []);
  }, []);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    let channel: any = null;

    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) {
        router.push('/login');
        return;
      }
      const uid = session.user.id;
      setUserId(uid);
      await fetchAll(uid, supabase);
      setLoading(false);

      channel = supabase
        .channel(`notifications_list_${uid}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${uid}`,
          },
          () => { fetchAll(uid, supabase); }
        )
        .subscribe();
    }

    init();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [router, fetchAll]);

  async function handleClick(n: any) {
    haptic();
    const supabase = createBrowserSupabase();

    if (!n.read_at) {
      await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', n.id);
      setNotifications((prev) =>
        prev.map((x) =>
          x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x
        )
      );
    }

    if (n.link) {
      if (typeof n.link === 'string' && n.link.startsWith('http')) {
        window.location.href = n.link;
      } else {
        router.push(n.link);
      }
    }
  }

  async function handleMarkAllRead() {
    if (!userId) return;
    haptic();
    setMarkingAll(true);
    const supabase = createBrowserSupabase();
    const now = new Date().toISOString();

    await supabase
      .from('notifications')
      .update({ read_at: now })
      .eq('user_id', userId)
      .is('read_at', null);

    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: now }))
    );
    setMarkingAll(false);
  }

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-2xl font-black tracking-tight">Notifications</h1>
          {unreadCount > 0 && (
            <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-primary">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            disabled={markingAll}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary/20 active:scale-95 disabled:opacity-50"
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

      {/* List */}
      {notifications.length === 0 ? (
        <div className="rounded-3xl border border-border bg-card p-12 text-center">
          <Bell className="mx-auto mb-3 h-10 w-10 text-muted-foreground/30" />
          <p className="text-sm font-bold text-foreground">No notifications yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            We'll let you know when something happens.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border bg-card">
          {notifications.map((n, idx) => {
            const meta = getNotifMeta(n.type);
            const Icon = meta.icon;
            const isUnread = !n.read_at;
            return (
              <button
                key={n.id}
                onClick={() => handleClick(n)}
                className={cn(
                  'w-full flex items-start gap-3 p-4 text-left transition-colors hover:bg-secondary active:bg-secondary/80',
                  isUnread && 'bg-primary/5',
                  idx !== notifications.length - 1 && 'border-b border-border/50'
                )}
              >
                <div className={cn('shrink-0 rounded-xl p-2.5', meta.bg)}>
                  <Icon className={cn('h-4 w-4', meta.color)} strokeWidth={1.8} />
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'text-sm leading-snug text-foreground',
                      isUnread ? 'font-black' : 'font-semibold'
                    )}
                  >
                    {n.title}
                  </p>
                  {n.body && (
                    <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                      {n.body}
                    </p>
                  )}
                  <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {timeAgo(n.created_at)}
                  </p>
                </div>

                {isUnread && (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary animate-pulse" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default NotificationsList;