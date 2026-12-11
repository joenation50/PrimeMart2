'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { 
  Bell, User, LogOut, LayoutDashboard, Heart, Shield, 
  Sun, Moon, Search, MoreHorizontal, 
  ChevronRight, PlusCircle, BarChart, Settings, Star, 
  Mail, MessageCircle, Facebook, MessageSquare, Flame, Briefcase, X, FolderGit2
} from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { cn } from '@/lib/utils';
import { SITE_NAME } from '@/lib/constants';
import { ReportModal } from '@/components/report-modal';

export function Nav() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setMounted(true);
    const supabase = createBrowserSupabase();

    async function getSessionAndProfile() {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      if (session) {
        const { data } = await supabase.from('users').select('role, seller_status, account_mode, store_slug').eq('id', session.user.id).single();
        setProfile(data);
      }
      setLoading(false);
    }
    
    getSessionAndProfile();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      if (session) {
        const { data } = await supabase.from('users').select('role, seller_status, account_mode, store_slug').eq('id', session.user.id).single();
        setProfile(data);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [menuOpen]);

  useEffect(() => { setMenuOpen(false); }, [pathname]);

  useEffect(() => {
    if (!session?.user?.id) return;
    const updateActivity = async () => {
      const supabase = createBrowserSupabase();
      await supabase.from('users').update({ last_active_at: new Date().toISOString() }).eq('id', session.user.id);
    };
    updateActivity();
    const interval = setInterval(updateActivity, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [session]);

  useEffect(() => {
    if (!session?.user?.id) { setUnreadCount(0); return; }
    const supabase = createBrowserSupabase();

    async function fetchUnread() {
      const { data: convs } = await supabase.from('conversations').select('id').or(`buyer_id.eq.${session.user.id},seller_id.eq.${session.user.id}`);
      if (convs && convs.length > 0) {
        const convIds = convs.map((c: any) => c.id);
        const { count } = await supabase.from('messages').select('*', { count: 'exact', head: true }).in('conversation_id', convIds).eq('is_read', false).neq('sender_id', session.user.id);
        setUnreadCount(count || 0);
      } else {
        setUnreadCount(0);
      }
    }

    fetchUnread();
    const channel = supabase.channel('nav_unread').on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => { fetchUnread(); }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [session]);

  async function signOut() {
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    window.location.href = '/';
  }

  const isAdmin = profile?.role === 'admin';
  const isSeller = profile?.role === 'seller' || isAdmin;
  const isBuyer = profile?.role === 'buyer';
  const isFreelancer = profile?.account_mode === 'freelancer';
  const sellerIsUnpaid = isSeller && (profile?.seller_status === 'unpaid' || profile?.seller_status === 'pending');

  if (loading) return null;

  const portfolioHref = `/pro/${profile?.store_slug || ''}`;

  return (
    <>
      {/* DESKTOP NAV */}
      <header className="sticky top-0 z-50 w-full hidden md:block border-b border-border bg-background/80 backdrop-blur-xl transition-all duration-300">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center transition hover:opacity-80">
              <Image src="/logo-black.png" alt={SITE_NAME} width={140} height={35} priority className="h-8 w-auto object-contain block dark:hidden" />
              <Image src="/logo-white.png" alt={SITE_NAME} width={140} height={35} priority className="h-8 w-auto object-contain hidden dark:block" />
            </Link>
            
            <nav className="flex items-center gap-6">
              {/* DYNAMIC: SHOP OR PORTFOLIO */}
              {isFreelancer ? (
                <Link href={portfolioHref} className={cn('flex items-center gap-1.5 text-sm font-medium transition-colors', pathname.startsWith('/pro') ? 'text-purple-500' : 'text-muted-foreground hover:text-purple-500')}>
                  <FolderGit2 className="h-4 w-4" /> My Portfolio
                </Link>
              ) : (
                <Link href="/marketplace" className={cn('text-sm font-medium transition-colors', pathname === '/marketplace' ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}>Shop</Link>
              )}
              
              <Link href="/gigs" className={cn('flex items-center gap-1.5 text-sm font-medium transition-colors', pathname === '/gigs' ? 'text-teal-500' : 'text-muted-foreground hover:text-teal-500')}>
                <Briefcase className="h-4 w-4" /> Gigs
              </Link>
              
              <Link href="/buzz" className={cn('flex items-center gap-1.5 text-sm font-medium transition-colors', pathname === '/buzz' ? 'text-orange-500' : 'text-muted-foreground hover:text-orange-500')}>
                <Flame className="h-4 w-4" /> Buzz
              </Link>

              {isAdmin && (
                <Link href="/admin" className={cn('flex items-center gap-1.5 text-sm font-bold text-primary transition hover:text-primary/80', pathname.startsWith('/admin') && 'underline decoration-2 underline-offset-4')}>
                  <Shield className="h-4 w-4" /> Admin Panel
                </Link>
              )}

              {isSeller && !sellerIsUnpaid && (
                <>
                  <Link href="/seller" className={cn('flex items-center gap-1.5 text-sm font-medium transition-colors', pathname === '/seller' ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}>
                    <LayoutDashboard className="h-4 w-4" /> {isFreelancer ? 'Freelancer Hub' : 'Dashboard'}
                  </Link>
                  <Link href={isFreelancer ? "/seller/listings/new" : "/seller/listings/new"} className={cn('flex items-center gap-1.5 text-sm font-medium transition-colors text-muted-foreground hover:text-primary')}>
                    <PlusCircle className="h-4 w-4" /> {isFreelancer ? 'Add Gig' : 'Add Listing'}
                  </Link>
                </>
              )}
              {isSeller && sellerIsUnpaid && <Link href="/seller/paywall" className="text-sm font-bold text-primary hover:underline bg-primary/10 px-3 py-1.5 rounded-full">Activate Account</Link>}
              {isBuyer && <Link href="/buyer" className={cn('text-sm font-medium transition-colors', pathname.startsWith('/buyer') ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}>My Hub</Link>}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {mounted && (
              <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background/50 transition hover:bg-secondary">
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            )}

            {!session && (
              <>
                <Link href="/login" className="text-sm font-medium text-muted-foreground hover:text-foreground">Sign in</Link>
                <Link href="/signup" className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 shadow-sm">Get Started</Link>
              </>
            )}

            {session && (
              <>
                <Link href="/messages" className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                  <MessageSquare className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white border-2 border-background animate-in zoom-in">{unreadCount > 9 ? '9+' : unreadCount}</span>
                  )}
                </Link>
                <Link href={isSeller ? "/seller/notifications" : "/buyer/notifications"} className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                  <Bell className="h-4 w-4" />
                </Link>
                <Link href={isSeller ? "/seller/account" : "/buyer/account"} className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-sm font-bold hover:opacity-80 transition-opacity">
                  {session.user.email?.charAt(0).toUpperCase()}
                </Link>
                <button onClick={signOut} className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/20 transition-all">
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* MOBILE HEADER */}
      <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-border bg-background/88 px-4 backdrop-blur-xl md:hidden">
        <Link href="/" className="flex items-center">
          <Image src="/logo-black.png" alt={SITE_NAME} width={100} height={25} className="h-6 w-auto block dark:hidden" />
          <Image src="/logo-white.png" alt={SITE_NAME} width={100} height={25} className="h-6 w-auto hidden dark:block" />
        </Link>
        <div className="flex items-center gap-3">
          {!session ? (
            <Link href="/signup" className="rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow-sm">Get Started</Link>
          ) : (
            <>
              <Link href="/messages" className="relative flex h-8 w-8 items-center justify-center rounded-full hover:bg-secondary text-foreground">
                <MessageSquare className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white border border-background">{unreadCount > 9 ? '9+' : unreadCount}</span>
                )}
              </Link>
              <Link href={isSeller ? "/seller/notifications" : "/buyer/notifications"} className="relative flex h-8 w-8 items-center justify-center rounded-full hover:bg-secondary text-foreground">
                <Bell className="h-5 w-5" />
              </Link>
              <Link href={isSeller ? "/seller/account" : "/buyer/account"} className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs font-bold">
                {session.user.email?.charAt(0).toUpperCase()}
              </Link>
            </>
          )}
        </div>
      </header>

      {/* MOBILE DOCK */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-safe pt-3 md:hidden">
        <nav aria-label="Primary navigation" className="pointer-events-auto relative mx-auto flex min-h-[4.25rem] max-w-md items-center justify-between overflow-hidden rounded-[1.6rem] border border-border/70 bg-background/85 px-2 py-2 shadow-[0_-12px_40px_-18px_rgba(0,0,0,.55),0_10px_35px_-18px_rgba(0,0,0,.35)] backdrop-blur-2xl">
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary/10 via-transparent to-primary/10" />

          {/* DYNAMIC: SHOP OR PORTFOLIO */}
          {isFreelancer ? (
            <Link href={portfolioHref} className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname.startsWith('/pro') ? "text-purple-500" : "text-muted-foreground hover:text-foreground")}>
              <FolderGit2 className="h-6 w-6" />
              <span className="text-[10px] font-bold">Portfolio</span>
              {pathname.startsWith('/pro') && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-purple-500 animate-in zoom-in" />}
            </Link>
          ) : (
            <Link href="/marketplace" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === '/marketplace' ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
              <Search className="h-6 w-6" />
              <span className="text-[10px] font-bold">Shop</span>
              {pathname === '/marketplace' && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary animate-in zoom-in" />}
            </Link>
          )}

          <Link href="/gigs" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === '/gigs' ? "text-teal-500" : "text-muted-foreground hover:text-foreground")}>
            <Briefcase className="h-6 w-6" />
            <span className="text-[10px] font-bold">Gigs</span>
            {pathname === '/gigs' && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-teal-500 animate-in zoom-in" />}
          </Link>

          {session ? (
            <Link href="/messages" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname.includes('/messages') ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
              <div className="relative">
                <MessageSquare className="h-6 w-6" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white border border-background">{unreadCount > 9 ? '9+' : unreadCount}</span>
                )}
              </div>
              <span className="text-[10px] font-bold">Inbox</span>
              {pathname.includes('/messages') && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary animate-in zoom-in" />}
            </Link>
          ) : (
            <Link href="/login" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === '/login' ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
              <User className="h-6 w-6" />
              <span className="text-[10px] font-bold">Log in</span>
              {pathname === '/login' && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary animate-in zoom-in" />}
            </Link>
          )}

          <Link href="/buzz" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === '/buzz' ? "text-orange-500" : "text-muted-foreground hover:text-foreground")}>
            <Flame className="h-6 w-6" />
            <span className="text-[10px] font-bold">Buzz</span>
            {pathname === '/buzz' && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-orange-500 animate-in zoom-in" />}
          </Link>

          <button onClick={() => setMenuOpen(true)} className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", menuOpen ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
            <MoreHorizontal className="h-6 w-6" />
            <span className="text-[10px] font-bold">More</span>
            {menuOpen && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary animate-in zoom-in" />}
          </button>
        </nav>
      </div>

      {/* MORE MENU */}
      {menuOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setMenuOpen(false)}>
          <div className="w-full max-w-md h-[85vh] rounded-t-3xl bg-background border-t border-border flex flex-col animate-in slide-in-from-bottom-full duration-300 ease-out" onClick={(e) => e.stopPropagation()}>
            <div className="shrink-0 relative flex items-center justify-between p-6 border-b border-border/50 bg-background rounded-t-3xl z-10">
              <div className="absolute top-3 left-1/2 -translate-x-1/2 h-1.5 w-12 rounded-full bg-border" />
              <h2 className="font-black text-xl mt-2">{isFreelancer ? 'Freelancer Menu' : 'Menu'}</h2>
              <button onClick={() => setMenuOpen(false)} className="mt-2 p-2 rounded-full bg-secondary hover:bg-secondary/80 text-foreground transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-1 pb-safe">
              {session ? (
                <>
                  <div className="px-2 pb-4 pt-2">
                    <p className="text-sm font-bold text-foreground truncate">{session.user.email}</p>
                    <p className="text-xs font-semibold text-primary capitalize">{isAdmin ? 'Administrator' : isFreelancer ? 'Freelancer Account' : isSeller ? 'Store Account' : 'Buyer Account'}</p>
                  </div>

                  {isAdmin && (
                    <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 bg-primary/10 text-primary mb-2 border border-primary/20">
                      <div className="flex items-center gap-3"><Shield className="h-5 w-5" /><span className="font-bold">Admin Panel</span></div>
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  )}

                  <Link href={isSeller ? "/seller/account" : "/buyer/account"} onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                    <div className="flex items-center gap-3"><User className="h-5 w-5 text-muted-foreground" /><span className="font-medium">My Profile</span></div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Link>

                  {isSeller && !sellerIsUnpaid && isFreelancer && (
                    <>
                      <div className="my-2 h-px bg-border mx-2" />
                      <Link href="/seller" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><LayoutDashboard className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Freelancer Hub</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/seller/listings/new" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><PlusCircle className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Create New Gig</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href={portfolioHref} onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><FolderGit2 className="h-5 w-5 text-purple-500" /><span className="font-medium">My Public Portfolio</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/seller/settings" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><Settings className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Freelancer Settings</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </>
                  )}

                  {isSeller && !sellerIsUnpaid && !isFreelancer && (
                    <>
                      <div className="my-2 h-px bg-border mx-2" />
                      <Link href="/seller" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><LayoutDashboard className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Seller Dashboard</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/seller/listings/new" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><PlusCircle className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Add New Listing</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/seller/analytics" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><BarChart className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Store Analytics</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/seller/reviews" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><Star className="h-5 w-5 text-muted-foreground" /><span className="font-medium">My Reviews</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/seller/buzz" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><Flame className="h-5 w-5 text-orange-500" /><span className="font-medium">My Store Buzz</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/seller/settings" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><Settings className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Store Settings</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </>
                  )}
                  
                  {isBuyer && (
                    <>
                      <div className="my-2 h-px bg-border mx-2" />
                      <Link href="/buyer/favorites" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><Heart className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Saved Items</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/buyer/buzz" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                        <div className="flex items-center gap-3"><Flame className="h-5 w-5 text-orange-500" /><span className="font-medium">My Buzz Posts</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </>
                  )}

                  <div className="my-2 h-px bg-border mx-2" />

                  {mounted && (
                    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="flex w-full items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary transition-colors">
                      <div className="flex items-center gap-3">
                        {theme === 'dark' ? <Sun className="h-5 w-5 text-muted-foreground" /> : <Moon className="h-5 w-5 text-muted-foreground" />}
                        <span className="font-medium">Theme: {theme === 'dark' ? 'Dark' : 'Light'}</span>
                      </div>
                    </button>
                  )}

                  <button onClick={signOut} className="flex w-full items-center justify-between rounded-xl px-4 py-3 hover:bg-red-500/10 text-red-500 transition-colors mt-2">
                    <div className="flex items-center gap-3"><LogOut className="h-5 w-5" /><span className="font-bold">Sign Out</span></div>
                  </button>
                </>
              ) : (
                <div className="pt-4 space-y-3">
                  <Link href="/login" onClick={() => setMenuOpen(false)} className="flex w-full items-center justify-center rounded-xl border border-border py-3.5 font-bold hover:bg-secondary">Sign In</Link>
                  <Link href="/signup" onClick={() => setMenuOpen(false)} className="flex w-full items-center justify-center rounded-xl bg-primary py-3.5 font-bold text-primary-foreground">Create Account</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showReportModal && session && (
        <ReportModal user={session.user} onClose={() => setShowReportModal(false)} />
      )}
    </>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border bg-background pb-32 md:pb-12 mt-auto">
      <div className="mx-auto max-w-7xl px-4 py-12 md:py-16">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4 lg:gap-12">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center mb-4">
              <Image src="/logo-black.png" alt={SITE_NAME} width={120} height={30} className="h-8 w-auto opacity-90 block dark:hidden" />
              <Image src="/logo-white.png" alt={SITE_NAME} width={120} height={30} className="h-8 w-auto opacity-90 hidden dark:block" />
            </Link>
            <p className="text-sm text-muted-foreground mb-6 max-w-xs leading-relaxed">The safest and easiest way to buy and sell within your community. Find everything you need right around the corner.</p>
            <div className="flex items-center gap-4">
              <a href="https://www.facebook.com/profile.php?id=100091458324276" target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:bg-primary hover:text-primary-foreground transition-all" title="Facebook"><Facebook className="h-5 w-5" /></a>
              <a href="https://wa.me/2348075771583" target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:bg-[#25D366] hover:text-white transition-all" title="WhatsApp"><MessageCircle className="h-5 w-5" /></a>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Company</h3>
            <ul className="space-y-3 text-sm">
              <li><Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">About Us</Link></li>
              <li><Link href="/contact" className="text-muted-foreground hover:text-primary transition-colors">Contact Support</Link></li>
              <li><Link href="/verified-sellers" className="text-muted-foreground hover:text-primary transition-colors">Verified Sellers</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Legal</h3>
            <ul className="space-y-3 text-sm">
              <li><Link href="/terms" className="text-muted-foreground hover:text-primary transition-colors">Terms of Service</Link></li>
              <li><Link href="/privacy" className="text-muted-foreground hover:text-primary transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Contact Us</h3>
            <ul className="space-y-4 text-sm">
              <li><a href="mailto:joenation98@gmail.com" className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"><Mail className="h-4 w-4 shrink-0" /> joenation98@gmail.com</a></li>
              <li><a href="https://wa.me/2348075771583" target="_blank" rel="noreferrer" className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"><MessageCircle className="h-4 w-4 shrink-0" /> +234 807 577 1583</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 border-t border-border pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} {SITE_NAME}. All rights reserved. Built by PrimeWeb Designs.</p>
        </div>
      </div>
    </footer>
  );
}