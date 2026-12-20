'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';

type Props = {
  href?: string;
  className?: string;
  iconClassName?: string;
  /** 'sm' for mobile header, 'md' for desktop nav */
  size?: 'sm' | 'md';
};

export function NotificationBell({
  href = '/buyer/notifications',
  className,
  iconClassName,
  size = 'md',
}: Props) {
  const [unread, setUnread] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = createBrowserSupabase();

    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!user) { setUnread(0); return; }

      setUserId(user.id);
      await fetchUnread(user.id);

      channelRef.current = supabase
        .channel(`bell_${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`,
          },
          () => { fetchUnread(user.id); }
        )
        .subscribe();
    }

    async function fetchUnread(uid: string) {
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', uid)
        .is('read_at', null);
      if (!cancelled) setUnread(count || 0);
    }

    init();

    return () => {
      cancelled = true;
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, []);

  // Refetch when the tab becomes visible again (in case realtime was disconnected)
  useEffect(() => {
    if (!userId) return;
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        const supabase = createBrowserSupabase();
        supabase
          .from('notifications')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
          .is('read_at', null)
          .then(({ count }) => setUnread(count || 0));
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [userId]);

  const iconSize = size === 'sm' ? 'h-5 w-5' : 'h-4 w-4';
  const badgeSize = size === 'sm' ? 'h-3.5 w-3.5 text-[8px]' : 'h-4 w-4 text-[9px]';

  return (
    <Link
      href={href}
      className={cn(
        'relative flex items-center justify-center rounded-full transition-colors',
        size === 'sm'
          ? 'h-8 w-8 hover:bg-secondary text-foreground'
          : 'h-9 w-9 border border-border hover:bg-secondary text-muted-foreground hover:text-foreground',
        className
      )}
      aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ''}`}
    >
      <Bell className={cn(iconSize, iconClassName)} />
      {unread > 0 && (
        <span
          className={cn(
            'absolute -top-1 -right-1 flex items-center justify-center rounded-full bg-red-500 font-bold text-white border-2 border-background',
            badgeSize
          )}
        >
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}