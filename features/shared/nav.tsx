'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useTheme } from 'next-themes';
import {
  Bell, User, LogOut, LayoutDashboard, Heart, Shield,
  Sun, Moon, Search, MoreHorizontal, ChevronRight, PlusCircle, BarChart,
  Settings, Star, Mail, MessageCircle, Facebook, MessageSquare, Flame,
  Briefcase, X, FolderGit2, Store, Sparkles, HelpCircle, ShoppingBag,
  Clock, ArrowUpRight, CheckCircle2, Wallet, WifiOff, Command, ArrowUp,
  Users, AtSign, UserPlus, Package, Megaphone, Info,
} from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';
import { SITE_NAME } from '@/lib/constants';
import { ReportModal } from '@/components/report-modal';

// Haptic Feedback Helper
const triggerHaptic = () => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10);
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

// ---- Notification helpers (NEW) ----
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

function getNotifMeta(type: string) {
  switch (type) {
    case 'mention':   return { icon: AtSign,    color: 'text-primary' };
    case 'follow':    return { icon: UserPlus,  color: 'text-blue-500' };
    case 'review':    return { icon: Star,      color: 'text-amber-500' };
    case 'order':     return { icon: Package,   color: 'text-emerald-500' };
    case 'broadcast': return { icon: Megaphone, color: 'text-orange-500' };
    default:          return { icon: Bell,      color: 'text-muted-foreground' };
  }
}

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  // UI States
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showCmdPalette, setShowCmdPalette] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Network State
  const [isOnline, setIsOnline] = useState(true);

  // Scroll State
  const [scrollDirection, setScrollDirection] = useState<'up' | 'down'>('up');
  const lastScrollY = useRef(0);

  // Swipe to Close State (Bottom Sheet)
  const [touchStartY, setTouchStartY] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);

  // Auth States
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // ---- Notification States (NEW) ----
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  // ---- Toast State (NEW) ----
  const [toast, setToast] = useState<string | null>(null);

  const userName = session?.user?.email?.split('@')[0] || 'there';
  const greeting = useMemo(() => getGreeting(), []);

  // ---- Toast Helper (NEW) ----
  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2500);
  }

  // 1. Network Status Monitor
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setIsOnline(navigator.onLine);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // 2. Keyboard Shortcut for Command Palette (Cmd+K)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setShowCmdPalette((open) => !open);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  // 3. Scroll Listener for hiding Desktop Nav & Scroll-to-Top
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY.current && currentScrollY > 100) setScrollDirection('down');
      else setScrollDirection('up');
      setShowScrollTop(currentScrollY > 600);
      lastScrollY.current = currentScrollY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // 4. Auth & Profile Fetcher
  useEffect(() => {
    setMounted(true);
    const supabase = createBrowserSupabase();

    async function getSessionAndProfile() {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (session) {
        const { data } = await supabase.from('users').select('id, role, seller_status, account_mode, store_slug, seller_code').eq('id', session.user.id).single();
        setProfile(data);
      }
      setLoading(false);
    }
    getSessionAndProfile();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      if (session) {
        const { data } = await supabase.from('users').select('id, role, seller_status, account_mode, store_slug, seller_code').eq('id', session.user.id).single();
        setProfile(data);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // 5. Unread Messages Fetcher
  useEffect(() => {
    if (!session?.user?.id) { setUnreadCount(0); return; }
    const supabase = createBrowserSupabase();

    async function fetchUnread() {
      const { data: convs } = await supabase.from('conversations').select('id').or(`buyer_id.eq.${session.user.id},seller_id.eq.${session.user.id}`);
      if (convs && convs.length > 0) {
        const convIds = convs.map((c: any) => c.id);
        const { count } = await supabase.from('messages').select('*', { count: 'exact', head: true }).in('conversation_id', convIds).eq('is_read', false).neq('sender_id', session.user.id);
        setUnreadCount(count || 0);
      } else setUnreadCount(0);
    }

    fetchUnread();
    const channel = supabase.channel('nav_unread').on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => { fetchUnread(); }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [session]);

  // 6. Notifications Fetcher (NEW — real data from `notifications` table)
  useEffect(() => {
    if (!session?.user?.id) {
      setNotifications([]);
      setUnreadNotifCount(0);
      return;
    }
    const supabase = createBrowserSupabase();
    const userId = session.user.id;

    async function fetchNotifications() {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5);

      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .is('read_at', null);

      setNotifications(data || []);
      setUnreadNotifCount(count || 0);
    }

    fetchNotifications();

    const channel = supabase
      .channel(`nav_notifs_${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => { fetchNotifications(); }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [session]);

  // 7. Close menus on route change
  useEffect(() => {
    setMenuOpen(false);
    setShowUserMenu(false);
    setShowNotifMenu(false);
    setShowCmdPalette(false);
  }, [pathname]);

  useEffect(() => {
    if (menuOpen || showCmdPalette) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen, showCmdPalette]);

  async function signOut() {
    triggerHaptic();
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    window.location.href = '/';
  }

  // ---- Notification actions (NEW) ----
  async function handleNotificationClick(n: any) {
    triggerHaptic();
    const supabase = createBrowserSupabase();
    if (!n.read_at) {
      await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', n.id);
    }
    setShowNotifMenu(false);
    if (n.link) router.push(n.link);
  }

  async function handleMarkAllRead() {
    if (!session?.user?.id) return;
    triggerHaptic();
    const supabase = createBrowserSupabase();
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', session.user.id)
      .is('read_at', null);
    setUnreadNotifCount(0);
    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: new Date().toISOString() }))
    );
  }

  const handleTouchStart = (e: React.TouchEvent) => setTouchStartY(e.touches[0].clientY);
  const handleTouchMove = (e: React.TouchEvent) => {
    const offset = e.touches[0].clientY - touchStartY;
    if (offset > 0) setDragOffset(offset);
  };
  const handleTouchEnd = () => {
    if (dragOffset > 120) setMenuOpen(false);
    setDragOffset(0);
  };

  const isAdmin = profile?.role === 'admin';
  const isSeller = profile?.role === 'seller' || isAdmin;
  const isBuyer = profile?.role === 'buyer';
  const isFreelancer = profile?.account_mode === 'freelancer';
  const sellerIsUnpaid = isSeller && (profile?.seller_status === 'unpaid' || profile?.seller_status === 'pending');

  const portfolioHref = `/pro/${profile?.store_slug || profile?.seller_code || profile?.id || ''}`;

  if (loading) return null;

  const mainNavItems = isFreelancer
    ? [
        { label: 'Portfolio', href: portfolioHref, icon: FolderGit2, activeColor: 'text-purple-500', activeBg: 'bg-purple-500/10' },
        { label: 'Gigs', href: '/gigs', icon: Briefcase, activeColor: 'text-teal-500', activeBg: 'bg-teal-500/10' },
        { label: 'Buzz', href: '/buzz', icon: Flame, activeColor: 'text-orange-500', activeBg: 'bg-orange-500/10' },
      ]
    : [
        { label: 'Shop', href: '/marketplace', icon: Search, activeColor: 'text-primary', activeBg: 'bg-primary/10' },
        { label: 'Gigs', href: '/gigs', icon: Briefcase, activeColor: 'text-teal-500', activeBg: 'bg-teal-500/10' },
        { label: 'Buzz', href: '/buzz', icon: Flame, activeColor: 'text-orange-500', activeBg: 'bg-orange-500/10' },
      ];

  const notifHref = isSeller ? '/seller/notifications' : '/buyer/notifications';

  return (
    <>
      {/* OFFLINE BANNER */}
      {!isOnline && (
        <div className="fixed top-0 left-0 right-0 z-[200] bg-red-500 text-white text-xs font-bold py-1.5 text-center flex items-center justify-center gap-2 animate-in slide-in-from-top-full shadow-md">
          <WifiOff className="h-4 w-4" /> You are currently offline.
        </div>
      )}

      {/* ==================== DESKTOP NAV ==================== */}
      <header
        className={cn(
          "sticky top-0 z-50 w-full hidden md:block border-b border-border/40 bg-background/70 backdrop-blur-2xl transition-all duration-300",
          scrollDirection === 'down' ? "-translate-y-full shadow-none" : "translate-y-0 shadow-sm",
          !isOnline && "mt-[30px]"
        )}
      >
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-6">
          <div className="flex items-center gap-6 shrink-0">
            <Link href="/" className="flex items-center transition hover:opacity-80 active:scale-95">
              <Image src="/logo-black.png" alt={SITE_NAME} width={140} height={35} priority className="h-7 w-auto object-contain block dark:hidden" />
              <Image src="/logo-white.png" alt={SITE_NAME} width={140} height={35} priority className="h-7 w-auto object-contain hidden dark:block" />
            </Link>

            <nav className="flex items-center gap-1.5">
              {mainNavItems.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={triggerHaptic}
                    className={cn(
                      'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all duration-300 active:scale-95',
                      isActive
                        ? `${item.activeBg} ${item.activeColor} shadow-sm border border-current/10`
                        : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                    )}
                  >
                    <item.icon className={cn("h-4 w-4", isActive ? item.activeColor : "text-muted-foreground")} />
                    {item.label}
                  </Link>
                );
              })}

              {/* Following link (Wave 2A) */}
              <Link
                href="/following"
                onClick={triggerHaptic}
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all duration-300 active:scale-95',
                  pathname === '/following'
                    ? 'bg-purple-500/10 text-purple-500 shadow-sm border border-purple-500/20'
                    : 'text-muted-foreground hover:bg-secondary hover:text-purple-500'
                )}
              >
                <Users className="h-4 w-4" /> Following
              </Link>
            </nav>
          </div>

          {/* Command Palette Trigger */}
          <button
            onClick={() => setShowCmdPalette(true)}
            className="hidden lg:flex flex-1 max-w-sm items-center gap-2 rounded-full border border-border/50 bg-secondary/50 px-4 py-2 hover:bg-secondary transition-colors group text-left"
          >
            <Search className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            <span className="text-sm text-muted-foreground flex-1">Search or type a command...</span>
            <div className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground bg-background px-1.5 py-0.5 rounded border border-border">
              <Command className="h-3 w-3" /> K
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-90"
            >
              {mounted && (theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />)}
            </button>

            {!session ? (
              <div className="flex items-center gap-3 ml-2">
                <Link href="/login" className="text-sm font-bold text-muted-foreground hover:text-foreground transition-colors">Sign in</Link>
                <Link href="/signup" className="relative overflow-hidden group rounded-full bg-foreground px-5 py-2.5 text-sm font-bold text-background shadow-lg transition-transform hover:scale-105 active:scale-95">
                  <span className="relative z-10">Get Started</span>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 ml-2 pl-2 border-l border-border/50">
                {/* Messages */}
                <div className="relative group/tooltip">
                  <Link
                    href="/messages"
                    onClick={triggerHaptic}
                    className="relative flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground transition-all active:scale-90"
                  >
                    <MessageSquare className="h-5 w-5" />
                    {unreadCount > 0 && <span className="absolute top-2 right-2 flex h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-background animate-pulse" />}
                  </Link>
                  <div className="absolute top-12 left-1/2 -translate-x-1/2 bg-foreground text-background text-[10px] font-bold px-2 py-1 rounded opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">Messages</div>
                </div>

                {/* Notifications — real data (UPDATED) */}
                <div className="relative group/tooltip">
                  <button
                    onClick={() => { setShowNotifMenu(!showNotifMenu); setShowUserMenu(false); }}
                    className={cn(
                      "relative flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground transition-all active:scale-90",
                      showNotifMenu && "bg-secondary text-foreground"
                    )}
                  >
                    <Bell className="h-5 w-5" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white border-2 border-background">
                        {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                      </span>
                    )}
                  </button>
                  <div className="absolute top-12 left-1/2 -translate-x-1/2 bg-foreground text-background text-[10px] font-bold px-2 py-1 rounded opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">Alerts</div>

                  {showNotifMenu && (
                    <div className="absolute top-12 right-0 w-96 bg-card border border-border shadow-2xl rounded-2xl overflow-hidden animate-in fade-in slide-in-from-top-2">
                      {/* Header */}
                      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border/50">
                        <div className="flex items-center gap-2">
                          <Bell className="h-4 w-4 text-primary" />
                          <span className="font-black text-sm text-foreground">Notifications</span>
                          {unreadNotifCount > 0 && (
                            <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                              {unreadNotifCount} new
                            </span>
                          )}
                        </div>
                        {unreadNotifCount > 0 && (
                          <button
                            onClick={handleMarkAllRead}
                            className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded-full hover:bg-primary/20 transition-colors"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>

                      {/* List */}
                      <div className="max-h-[400px] overflow-y-auto">
                        {notifications.length > 0 ? (
                          notifications.map((n) => {
                            const meta = getNotifMeta(n.type);
                            const Icon = meta.icon;
                            const isUnread = !n.read_at;
                            return (
                              <button
                                key={n.id}
                                onClick={() => handleNotificationClick(n)}
                                className={cn(
                                  "w-full flex items-start gap-3 p-3 hover:bg-secondary transition-colors text-left border-b border-border/30 last:border-0",
                                  isUnread && "bg-primary/5"
                                )}
                              >
                                <div className={cn("p-2 rounded-lg bg-background shadow-sm shrink-0", meta.color)}>
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className={cn(
                                    "text-sm leading-tight line-clamp-1",
                                    isUnread ? 'font-black text-foreground' : 'font-semibold text-foreground'
                                  )}>
                                    {n.title}
                                  </p>
                                  {n.body && (
                                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                                  )}
                                  <p className="text-[10px] font-bold text-muted-foreground mt-1 uppercase tracking-wider">
                                    {timeAgo(n.created_at)}
                                  </p>
                                </div>
                                {isUnread && <span className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0 animate-pulse" />}
                              </button>
                            );
                          })
                        ) : (
                          <div className="text-center py-8 px-4 text-sm text-muted-foreground">
                            <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            <p className="font-bold text-foreground text-xs mb-1">No notifications yet</p>
                            <p className="text-[11px]">We'll let you know when something happens.</p>
                          </div>
                        )}
                      </div>

                      {/* Footer */}
                      <Link
                        href={notifHref}
                        onClick={() => setShowNotifMenu(false)}
                        className="flex items-center justify-center gap-1.5 w-full py-2.5 border-t border-border/50 text-xs font-bold text-primary hover:bg-primary/5 transition-colors"
                      >
                        View all notifications <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}
                </div>

                {/* User Menu */}
                <div className="relative ml-1 group/tooltip">
                  <button
                    onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifMenu(false); }}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-primary to-emerald-400 text-sm font-bold text-white shadow-md hover:opacity-90 transition-opacity active:scale-95 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background"
                  >
                    {session.user.email?.charAt(0).toUpperCase()}
                  </button>
                  <div className="absolute top-12 left-1/2 -translate-x-1/2 bg-foreground text-background text-[10px] font-bold px-2 py-1 rounded opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">Account</div>

                  {showUserMenu && (
                    <div className="absolute top-12 right-0 w-64 bg-card border border-border shadow-2xl rounded-2xl p-2 animate-in fade-in slide-in-from-top-2">
                      <div className="px-3 py-3 border-b border-border/50 mb-1 flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-primary to-emerald-400 flex items-center justify-center text-sm font-bold text-white shadow-sm">
                          {session.user.email?.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground truncate">{session.user.email}</p>
                          <p className="text-[10px] font-bold text-primary uppercase">
                            {isAdmin ? 'Admin' : isFreelancer ? 'Freelancer' : isSeller ? 'Store' : 'Buyer'}
                          </p>
                        </div>
                      </div>
                      <Link href={isSeller ? "/seller/account" : "/buyer/account"} className="flex items-center gap-3 p-2.5 hover:bg-secondary rounded-xl text-sm font-medium transition-colors">
                        <User className="h-4 w-4 text-muted-foreground" /> My Profile
                      </Link>
                      {isSeller && (
                        <Link href="/seller" className="flex items-center gap-3 p-2.5 hover:bg-secondary rounded-xl text-sm font-medium transition-colors">
                          <LayoutDashboard className="h-4 w-4 text-muted-foreground" /> {isFreelancer ? 'Freelancer Hub' : 'Dashboard'}
                        </Link>
                      )}
                      <Link href={isSeller ? "/seller/settings" : "/buyer/settings"} className="flex items-center gap-3 p-2.5 hover:bg-secondary rounded-xl text-sm font-medium transition-colors">
                        <Settings className="h-4 w-4 text-muted-foreground" /> Settings
                      </Link>
                      <div className="h-px bg-border/50 my-1" />
                      <button onClick={signOut} className="w-full flex items-center gap-3 p-2.5 hover:bg-red-500/10 text-red-500 rounded-xl text-sm font-bold transition-colors">
                        <LogOut className="h-4 w-4" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ==================== MOBILE HEADER ==================== */}
      <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-border/40 bg-background/80 px-4 backdrop-blur-xl md:hidden">
        <Link href="/" onClick={triggerHaptic} className="active:scale-95 transition-transform">
          <Image src="/logo-black.png" alt={SITE_NAME} width={100} height={25} className="h-6 w-auto block dark:hidden" />
          <Image src="/logo-white.png" alt={SITE_NAME} width={100} height={25} className="h-6 w-auto hidden dark:block" />
        </Link>
        <div className="flex items-center gap-2">
          {!session ? (
            <Link href="/signup" onClick={triggerHaptic} className="rounded-full bg-foreground px-4 py-1.5 text-xs font-bold text-background shadow-sm active:scale-95">
              Sign Up
            </Link>
          ) : (
            <>
              <button
                onClick={() => setShowCmdPalette(true)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary/50 text-foreground active:scale-90 transition-transform"
                aria-label="Search"
              >
                <Search className="h-4 w-4" />
              </button>

              {/* Notifications bell — mobile (NEW) */}
              <Link
                href={notifHref}
                onClick={triggerHaptic}
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-secondary/50 text-foreground active:scale-90 transition-transform"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white border border-background">
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </Link>

              <Link
                href="/messages"
                onClick={triggerHaptic}
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-secondary/50 text-foreground active:scale-90 transition-transform"
              >
                <MessageSquare className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-0 right-0 flex h-3 w-3 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white ring-2 ring-background">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              <Link
                href={isSeller ? "/seller/account" : "/buyer/account"}
                onClick={triggerHaptic}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-primary to-emerald-400 text-xs font-bold text-white shadow-sm active:scale-90 transition-transform"
              >
                {session.user.email?.charAt(0).toUpperCase()}
              </Link>
            </>
          )}
        </div>
      </header>

      {/* ==================== SCROLL TO TOP PILL ==================== */}
      {showScrollTop && (
        <button
          onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); triggerHaptic(); }}
          className="fixed bottom-[100px] left-1/2 -translate-x-1/2 z-40 md:bottom-8 md:right-8 md:left-auto md:translate-x-0 flex items-center justify-center h-10 w-10 md:h-12 md:w-12 rounded-full bg-foreground text-background shadow-xl hover:scale-110 active:scale-90 transition-all animate-in slide-in-from-bottom-4"
        >
          <ArrowUp className="h-5 w-5 md:h-6 md:w-6" />
        </button>
      )}

      {/* ==================== CONTEXTUAL FLOATING ACTION BUTTON (FAB) ==================== */}
      {session && !menuOpen && (pathname === '/buzz' || pathname === '/seller') && (
        <Link
          href={pathname === '/buzz' ? '/buzz?post=true' : '/seller/listings/new'}
          className="fixed bottom-[90px] right-4 z-40 md:hidden flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_30px_rgba(34,197,94,0.4)] active:scale-90 transition-transform animate-in zoom-in slide-in-from-bottom-8"
        >
          <PlusCircle className="h-6 w-6" />
        </Link>
      )}

      {/* ==================== MOBILE DOCK ==================== */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-safe pt-2 md:hidden">
        <nav className="pointer-events-auto relative mx-auto flex h-[68px] max-w-md items-center justify-between overflow-hidden rounded-[2rem] border border-border/60 bg-background/85 px-2 shadow-[0_8px_40px_-4px_rgba(0,0,0,0.15)] backdrop-blur-3xl">
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-secondary/60 to-transparent" />

          {mainNavItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={triggerHaptic}
                className={cn(
                  "relative flex flex-1 flex-col items-center justify-center gap-1 py-2 transition-all duration-300 active:scale-90",
                  isActive ? item.activeColor : "text-muted-foreground hover:text-foreground"
                )}
              >
                {isActive && <div className={cn("absolute inset-x-2 inset-y-1 -z-10 rounded-2xl opacity-20", item.activeBg)} />}
                <item.icon className={cn("h-6 w-6 transition-all duration-300", isActive && "scale-110 -translate-y-0.5")} />
                <span className="text-[10px] font-bold tracking-wide">{item.label}</span>
                {isActive && <div className={cn("absolute bottom-1 h-1 w-1 rounded-full", item.activeColor.replace('text-', 'bg-'))} />}
              </Link>
            );
          })}

          {session ? (
            <Link
              href="/messages"
              onClick={triggerHaptic}
              className={cn(
                "relative flex flex-1 flex-col items-center justify-center gap-1 py-2 transition-all duration-300 active:scale-90",
                pathname.includes('/messages') ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {pathname.includes('/messages') && <div className="absolute inset-x-2 inset-y-1 -z-10 rounded-2xl bg-primary/20" />}
              <div className="relative">
                <MessageSquare className={cn("h-6 w-6 transition-all duration-300", pathname.includes('/messages') && "scale-110 -translate-y-0.5")} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white ring-2 ring-background">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold tracking-wide">Inbox</span>
              {pathname.includes('/messages') && <div className="absolute bottom-1 h-1 w-1 rounded-full bg-primary" />}
            </Link>
          ) : (
            <Link
              href="/login"
              onClick={triggerHaptic}
              className={cn(
                "relative flex flex-1 flex-col items-center justify-center gap-1 py-2 transition-all duration-300 active:scale-90",
                pathname === '/login' ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <User className="h-6 w-6" />
              <span className="text-[10px] font-bold tracking-wide">Log in</span>
            </Link>
          )}

          <button
            onClick={() => { setMenuOpen(true); triggerHaptic(); }}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-1 py-2 transition-all duration-300 active:scale-90",
              menuOpen ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {menuOpen && <div className="absolute inset-x-2 inset-y-1 -z-10 rounded-2xl bg-primary/20" />}
            <div className="relative">
              <MoreHorizontal className={cn("h-6 w-6 transition-all duration-300", menuOpen && "scale-110 -translate-y-0.5")} />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white ring-2 ring-background">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-bold tracking-wide">More</span>
          </button>
        </nav>
      </div>

      {/* ==================== BOTTOM SHEET MENU ==================== */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm md:hidden animate-in fade-in duration-200"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full max-w-md h-[92vh] rounded-t-[2.5rem] bg-background border-t border-border/50 flex flex-col shadow-2xl"
            style={{
              transform: `translateY(${dragOffset}px)`,
              transition: dragOffset === 0 ? 'transform 0.3s ease-out' : 'none',
            }}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Drag Handle */}
            <div className="shrink-0 relative flex flex-col items-center pt-3 pb-2 bg-gradient-to-b from-background to-transparent z-10 rounded-t-[2.5rem]">
              <div className="h-1.5 w-12 rounded-full bg-border mb-2" />
              <button
                onClick={() => setMenuOpen(false)}
                className="absolute top-4 right-4 p-2 rounded-full bg-secondary text-muted-foreground hover:bg-secondary/80 active:scale-90 transition-all"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-4 pb-safe space-y-6">
              {session ? (
                <>
                  {/* DYNAMIC GREETING HEADER */}
                  <div className="flex flex-col gap-1 px-2">
                    <p className="text-sm font-bold text-muted-foreground">{greeting},</p>
                    <p className="text-2xl font-black text-foreground capitalize">{userName} 👋</p>
                  </div>

                  {/* iOS-STYLE QUICK ACTIONS GRID */}
                  <div className="grid grid-cols-4 gap-3">
                    {[
                      { label: 'Messages', icon: MessageSquare, href: '/messages', color: 'text-blue-500', bg: 'bg-blue-500/10' },
                      { label: isSeller ? 'Hub' : 'Saved', icon: isSeller ? LayoutDashboard : Heart, href: isSeller ? '/seller' : '/buyer/favorites', color: isSeller ? 'text-primary' : 'text-red-500', bg: isSeller ? 'bg-primary/10' : 'bg-red-500/10' },
                      { label: 'Wallet', icon: Wallet, href: '/wallet', color: 'text-amber-500', bg: 'bg-amber-500/10', comingSoon: true },
                      { label: 'Settings', icon: Settings, href: isSeller ? "/seller/settings" : "/buyer/settings", color: 'text-zinc-500', bg: 'bg-zinc-500/10' },
                    ].map((action: any, i) => {
                      // Wallet coming soon
                      if (action.comingSoon) {
                        return (
                          <button
                            key={i}
                            onClick={() => { triggerHaptic(); showToast('Wallet — coming soon'); }}
                            className="flex flex-col items-center justify-center gap-2 p-3 rounded-2xl bg-secondary/40 border border-border/50 active:scale-95 transition-transform relative"
                          >
                            <div className={cn("h-10 w-10 rounded-full flex items-center justify-center relative", action.bg)}>
                              <action.icon className={cn("h-5 w-5", action.color)} />
                            </div>
                            <span className="text-[10px] font-bold text-foreground">{action.label}</span>
                            <span className="absolute top-1 right-1 text-[7px] font-black uppercase bg-amber-500 text-white px-1.5 py-0.5 rounded-full tracking-wider">
                              Soon
                            </span>
                          </button>
                        );
                      }
                      return (
                        <Link
                          key={i}
                          href={action.href}
                          onClick={() => setMenuOpen(false)}
                          className="flex flex-col items-center justify-center gap-2 p-3 rounded-2xl bg-secondary/40 border border-border/50 active:scale-95 transition-transform"
                        >
                          <div className={cn("h-10 w-10 rounded-full flex items-center justify-center", action.bg)}>
                            <action.icon className={cn("h-5 w-5", action.color)} />
                          </div>
                          <span className="text-[10px] font-bold text-foreground">{action.label}</span>
                        </Link>
                      );
                    })}
                  </div>

                  {/* PROFILE COMPLETION CARD */}
                  <div className="flex items-center gap-4 p-4 rounded-3xl bg-gradient-to-br from-secondary/50 to-secondary/10 border border-border/50 relative overflow-hidden">
                    <div className="relative h-14 w-14 shrink-0">
                      <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="45" fill="none" className="stroke-secondary" strokeWidth="8" />
                        <circle cx="50" cy="50" r="45" fill="none" className="stroke-primary transition-all duration-1000 ease-out" strokeWidth="8" strokeDasharray="283" strokeDashoffset="70" strokeLinecap="round" />
                      </svg>
                      <div className="absolute inset-1 rounded-full bg-gradient-to-tr from-primary to-emerald-400 flex items-center justify-center text-xl font-black text-white shadow-inner">
                        {session.user.email?.charAt(0).toUpperCase()}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0 z-10">
                      <p className="text-sm font-black text-foreground truncate">{session.user.email}</p>
                      <p className="text-[10px] font-bold text-primary mt-0.5">75% Profile Complete</p>
                      <p className="text-[10px] text-muted-foreground">Finish your profile to stand out.</p>
                    </div>
                  </div>

                  {/* SOCIAL SECTION (NEW — Following + Notifications) */}
                  <div className="space-y-1 animate-in slide-in-from-bottom-4 fade-in duration-500 delay-75">
                    <p className="px-4 text-[11px] font-black text-muted-foreground uppercase tracking-wider mb-2">Social</p>
                    <Link
                      href="/following"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]"
                    >
                      <div className="flex items-center gap-3">
                        <Users className="h-5 w-5 text-purple-500" />
                        <span className="font-semibold text-sm">Following</span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                    </Link>
                    <Link
                      href={notifHref}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]"
                    >
                      <div className="flex items-center gap-3">
                        <Bell className="h-5 w-5 text-muted-foreground" />
                        <span className="font-semibold text-sm">Notifications</span>
                        {unreadNotifCount > 0 && (
                          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                            {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                          </span>
                        )}
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                    </Link>
                  </div>

                  {/* Business Hub */}
                  {isSeller && (
                    <div className="space-y-1 animate-in slide-in-from-bottom-4 fade-in duration-500 delay-100">
                      <p className="px-4 text-[11px] font-black text-muted-foreground uppercase tracking-wider mb-2">Business Hub</p>
                      {isAdmin && (
                        <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3.5 bg-primary text-primary-foreground mb-2 shadow-sm active:scale-95 transition-transform">
                          <div className="flex items-center gap-3"><Shield className="h-5 w-5" /><span className="font-bold">Admin Panel</span></div>
                          <ChevronRight className="h-5 w-5 opacity-70" />
                        </Link>
                      )}
                      <Link href="/seller" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                        <div className="flex items-center gap-3"><LayoutDashboard className="h-5 w-5 text-muted-foreground" /><span className="font-semibold text-sm">{isFreelancer ? 'Freelancer Hub' : 'Dashboard'}</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                      </Link>
                      <Link href="/seller/listings/new" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                        <div className="flex items-center gap-3"><PlusCircle className="h-5 w-5 text-muted-foreground" /><span className="font-semibold text-sm">{isFreelancer ? 'Create Gig' : 'Add Listing'}</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                      </Link>
                      {isFreelancer && (
                        <Link href={portfolioHref} onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                          <div className="flex items-center gap-3"><FolderGit2 className="h-5 w-5 text-purple-500" /><span className="font-semibold text-sm">My Portfolio</span></div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                        </Link>
                      )}
                      {!isFreelancer && (
                        <Link href="/seller/analytics" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                          <div className="flex items-center gap-3"><BarChart className="h-5 w-5 text-muted-foreground" /><span className="font-semibold text-sm">Analytics</span></div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                        </Link>
                      )}
                      <Link href="/seller/settings" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                        <div className="flex items-center gap-3"><Settings className="h-5 w-5 text-muted-foreground" /><span className="font-semibold text-sm">Settings</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                      </Link>
                    </div>
                  )}

                  {/* Buyer Tools */}
                  {isBuyer && (
                    <div className="space-y-1 animate-in slide-in-from-bottom-4 fade-in duration-500 delay-100">
                      <p className="px-4 text-[11px] font-black text-muted-foreground uppercase tracking-wider mb-2">Buyer Tools</p>
                      <Link href="/buyer/favorites" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                        <div className="flex items-center gap-3"><Heart className="h-5 w-5 text-muted-foreground" /><span className="font-semibold text-sm">Saved Items</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                      </Link>
                      <Link href="/buyer/buzz" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                        <div className="flex items-center gap-3"><Flame className="h-5 w-5 text-orange-500" /><span className="font-semibold text-sm">My Buzz Posts</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                      </Link>
                      <Link href="/buyer/account" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                        <div className="flex items-center gap-3"><User className="h-5 w-5 text-muted-foreground" /><span className="font-semibold text-sm">My Profile</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                      </Link>
                    </div>
                  )}

                  {/* Preferences */}
                  <div className="space-y-1 animate-in slide-in-from-bottom-4 fade-in duration-500 delay-150">
                    <p className="px-4 text-[11px] font-black text-muted-foreground uppercase tracking-wider mb-2">Preferences</p>
                    <button onClick={() => { setTheme(theme === 'dark' ? 'light' : 'dark'); triggerHaptic(); }} className="w-full flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                      <div className="flex items-center gap-3">
                        {theme === 'dark' ? <Moon className="h-5 w-5 text-primary" /> : <Sun className="h-5 w-5 text-amber-500" />}
                        <span className="font-semibold text-sm">Dark Mode</span>
                      </div>
                      <div className={cn("w-11 h-6 rounded-full p-0.5 transition-colors duration-300", theme === 'dark' ? "bg-primary" : "bg-muted-foreground/30")}>
                        <div className={cn("w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300", theme === 'dark' ? "translate-x-5" : "translate-x-0")} />
                      </div>
                    </button>
                    <Link href="/help" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-secondary transition-colors active:scale-[0.98]">
                      <div className="flex items-center gap-3"><HelpCircle className="h-5 w-5 text-muted-foreground" /><span className="font-semibold text-sm">Help & Support</span></div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                    </Link>
                    <button onClick={signOut} className="w-full flex items-center justify-between rounded-2xl px-4 py-3 hover:bg-red-500/10 text-red-500 transition-colors active:scale-[0.98] mt-2 border border-transparent hover:border-red-500/20">
                      <div className="flex items-center gap-3"><LogOut className="h-5 w-5" /><span className="font-bold text-sm">Sign Out</span></div>
                    </button>
                  </div>
                </>
              ) : (
                <div className="pt-8 space-y-4 px-2 animate-in slide-in-from-bottom-4 fade-in">
                  <div className="text-center mb-8">
                    <div className="h-16 w-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4"><Sparkles className="h-8 w-8 text-primary" /></div>
                    <h2 className="text-2xl font-black text-foreground">Welcome to PrimeMart</h2>
                    <p className="text-sm text-muted-foreground mt-1">Sign in or create an account to unlock the full experience.</p>
                  </div>
                  <Link href="/login" onClick={() => setMenuOpen(false)} className="flex w-full items-center justify-center rounded-2xl border-2 border-border py-4 font-bold text-foreground hover:bg-secondary transition-all active:scale-[0.98]">Sign In</Link>
                  <Link href="/signup" onClick={() => setMenuOpen(false)} className="flex w-full items-center justify-center rounded-2xl bg-primary py-4 font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]">Create Account</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== COMMAND PALETTE ==================== */}
      {showCmdPalette && (
        <div className="fixed inset-0 z-[300] bg-background/80 backdrop-blur-md flex items-start justify-center pt-[15vh] p-4 animate-in fade-in duration-200" onClick={() => setShowCmdPalette(false)}>
          <div className="w-full max-w-xl bg-card border border-border shadow-2xl rounded-2xl overflow-hidden animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
            <div className="flex items-center px-4 border-b border-border">
              <Search className="h-5 w-5 text-muted-foreground mr-3" />
              <input autoFocus type="text" placeholder="Type a command or search..." className="w-full bg-transparent py-4 text-foreground outline-none placeholder:text-muted-foreground" />
              <button onClick={() => setShowCmdPalette(false)} className="p-1 rounded bg-secondary text-xs font-bold text-muted-foreground">ESC</button>
            </div>
            <div className="p-2 max-h-[60vh] overflow-y-auto">
              <p className="px-3 py-2 text-xs font-bold text-muted-foreground uppercase tracking-widest">Suggestions</p>
              {mainNavItems.map(item => (
                <Link key={item.label} href={item.href} onClick={() => setShowCmdPalette(false)} className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-secondary text-foreground transition-colors group">
                  <div className="p-2 rounded-lg bg-background border border-border group-hover:border-primary/50 transition-colors"><item.icon className="h-4 w-4 text-muted-foreground group-hover:text-primary" /></div>
                  <span className="font-semibold text-sm">Go to {item.label}</span>
                </Link>
              ))}
              <Link href="/following" onClick={() => setShowCmdPalette(false)} className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-secondary text-foreground transition-colors group">
                <div className="p-2 rounded-lg bg-background border border-border group-hover:border-primary/50 transition-colors"><Users className="h-4 w-4 text-muted-foreground group-hover:text-primary" /></div>
                <span className="font-semibold text-sm">Following</span>
              </Link>
              {isSeller && (
                <Link href="/seller" onClick={() => setShowCmdPalette(false)} className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-secondary text-foreground transition-colors group">
                  <div className="p-2 rounded-lg bg-background border border-border group-hover:border-primary/50 transition-colors"><LayoutDashboard className="h-4 w-4 text-muted-foreground group-hover:text-primary" /></div>
                  <span className="font-semibold text-sm">Go to {isFreelancer ? 'Freelancer Hub' : 'Dashboard'}</span>
                </Link>
              )}
              <Link href={isSeller ? "/seller/settings" : "/buyer/settings"} onClick={() => setShowCmdPalette(false)} className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-secondary text-foreground transition-colors group">
                <div className="p-2 rounded-lg bg-background border border-border group-hover:border-primary/50 transition-colors"><Settings className="h-4 w-4 text-muted-foreground group-hover:text-primary" /></div>
                <span className="font-semibold text-sm">Settings</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TOAST (NEW) ==================== */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[400] rounded-full bg-foreground px-5 py-3 text-xs font-bold text-background shadow-2xl animate-in fade-in slide-in-from-bottom-4 whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* ==================== REPORT MODAL ==================== */}
      {showReportModal && session && (
        <ReportModal user={session.user} onClose={() => setShowReportModal(false)} />
      )}
    </>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-background/80 px-4 py-8 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</p>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2" aria-label="Footer navigation">
          <Link href="/help" className="transition-colors hover:text-foreground">Help & Support</Link>
          <Link href="/privacy" className="transition-colors hover:text-foreground">Privacy</Link>
          <Link href="/terms" className="transition-colors hover:text-foreground">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}