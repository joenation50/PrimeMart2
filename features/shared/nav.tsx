'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { 
  Bell, User, LogOut, LayoutDashboard, Heart, Shield, 
  Sun, Moon, Home, Search, MoreHorizontal, 
  ChevronRight, PlusCircle, Sparkles, BarChart, Settings, Star, Flag,
  Mail, Phone, MessageCircle, Facebook, MessageSquare, Flame, Briefcase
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
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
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
        const { data } = await supabase.from('users').select('role, seller_status').eq('id', session.user.id).single();
        setProfile(data);
      }
      setLoading(false);
    }
    
    getSessionAndProfile();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      if (session) {
        const { data } = await supabase.from('users').select('role, seller_status').eq('id', session.user.id).single();
        setProfile(data);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // --- HEARTBEAT TRACKER (For Online Status) ---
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

  // --- UNREAD MESSAGE BADGE TRACKER ---
  useEffect(() => {
    if (!session?.user?.id) {
      setUnreadCount(0);
      return;
    }
    const supabase = createBrowserSupabase();

    async function fetchUnread() {
      const { data: convs } = await supabase
        .from('conversations')
        .select('id')
        .or(`buyer_id.eq.${session.user.id},seller_id.eq.${session.user.id}`);

      if (convs && convs.length > 0) {
        const convIds = convs.map((c: any) => c.id);
        const { count } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .in('conversation_id', convIds)
          .eq('is_read', false)
          .neq('sender_id', session.user.id);
          
        setUnreadCount(count || 0);
      } else {
        setUnreadCount(0);
      }
    }

    fetchUnread();

    const channel = supabase.channel('nav_unread')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        fetchUnread();
      })
      .subscribe();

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

  const sellerIsUnpaid = isSeller && (profile?.seller_status === 'unpaid' || profile?.seller_status === 'pending');
  
  const homeHref = isSeller ? (sellerIsUnpaid ? '/seller/paywall' : '/seller') : '/buyer';

  function handleBrowseClick(e: React.MouseEvent) {
    if (!session) {
      e.preventDefault();
      setShowAuthPrompt(true);
    }
  }

  if (loading) return null;

  return (
    <>
      {/* DESKTOP NAV */}
      <header className="sticky top-0 z-50 w-full hidden md:block border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center">
              <Image src="/logo-black.png" alt={SITE_NAME} width={140} height={35} priority className="h-8 w-auto object-contain block dark:hidden" />
              <Image src="/logo-white.png" alt={SITE_NAME} width={140} height={35} priority className="h-8 w-auto object-contain hidden dark:block" />
            </Link>
            
            <nav className="flex items-center gap-6">
              <Link href="/marketplace" className={cn('text-sm font-medium transition', pathname === '/marketplace' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>Marketplace</Link>
              
              <Link href="/marketplace?tab=gigs" className={cn('flex items-center gap-1.5 text-sm font-medium transition text-muted-foreground hover:text-teal-500')}>
                <Briefcase className="h-4 w-4" /> Gigs
              </Link>
              
              <Link href="/marketplace?tab=buzz" className={cn('flex items-center gap-1.5 text-sm font-medium transition text-muted-foreground hover:text-orange-500')}>
                <Flame className="h-4 w-4" /> Buzz
              </Link>

              {isAdmin && (
                <Link href="/admin" className={cn('flex items-center gap-1.5 text-sm font-bold text-primary transition hover:text-primary/80', pathname.startsWith('/admin') && 'underline decoration-2 underline-offset-4')}>
                  <Shield className="h-4 w-4" /> Admin Panel
                </Link>
              )}

              {isSeller && !sellerIsUnpaid && <Link href="/seller" className={cn('text-sm font-medium transition', pathname.startsWith('/seller') ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>Seller Dashboard</Link>}
              {isSeller && sellerIsUnpaid && <Link href="/seller/paywall" className={cn('text-sm font-medium transition', pathname.startsWith('/seller/paywall') ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>Activate Account</Link>}
              {isBuyer && <Link href="/buyer" className={cn('text-sm font-medium transition', pathname.startsWith('/buyer') ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>My Hub</Link>}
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
                <Link href="/signup" className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">Get Started</Link>
              </>
            )}

            {session && (
              <>
                <button onClick={() => setShowReportModal(true)} className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors" title="Report an Issue">
                  <Flag className="h-4 w-4" />
                </button>

                <Link href="/messages" className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors" title="Messages">
                  <MessageSquare className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white border-2 border-background">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>

                <Link href={isSeller ? "/seller/notifications" : "/buyer/notifications"} className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-secondary">
                  <Bell className="h-4 w-4" />
                </Link>
                <Link href={isSeller ? "/seller/account" : "/buyer/account"} className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold hover:opacity-80">
                  {session.user.email?.charAt(0).toUpperCase()}
                </Link>
                <button onClick={signOut} className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-secondary hover:text-foreground">
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* MOBILE HEADER */}
      <header className="sticky top-0 z-40 w-full md:hidden flex h-16 items-center justify-between px-4 border-b border-border bg-background/80 backdrop-blur-xl">
        <Link href="/" className="flex items-center">
          <Image src="/logo-black.png" alt={SITE_NAME} width={100} height={25} className="h-6 w-auto block dark:hidden" />
          <Image src="/logo-white.png" alt={SITE_NAME} width={100} height={25} className="h-6 w-auto hidden dark:block" />
        </Link>
        <div className="flex items-center gap-3">
          {!session ? (
            <Link href="/signup" className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground">Get Started</Link>
          ) : (
            <>
              <Link href="/messages" className="relative flex h-8 w-8 items-center justify-center rounded-full hover:bg-secondary text-foreground">
                <MessageSquare className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white border border-background">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              
              <Link href={isSeller ? "/seller/notifications" : "/buyer/notifications"} className="relative flex h-8 w-8 items-center justify-center rounded-full hover:bg-secondary text-foreground">
                <Bell className="h-5 w-5" />
              </Link>

              <Link href={isSeller ? "/seller/account" : "/buyer/account"} className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
                {session.user.email?.charAt(0).toUpperCase()}
              </Link>
            </>
          )}
        </div>
      </header>

      {/* MOBILE DOCK */}
      <div className="fixed bottom-0 left-0 right-0 z-50 p-4 pb-safe transform-gpu md:hidden pointer-events-none">
        <nav className="pointer-events-auto relative mx-auto flex max-w-md items-center justify-between overflow-hidden rounded-full border border-border/50 bg-background/70 px-2 py-3 shadow-2xl backdrop-blur-xl transition-transform duration-300 hover:scale-[1.01]">
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary/10 via-transparent to-primary/10" />

          <Link href="/marketplace" onClick={handleBrowseClick} className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === '/marketplace' ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
            <Search className="h-6 w-6" />
            <span className="text-[10px] font-medium">Browse</span>
            {pathname === '/marketplace' && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />}
          </Link>

          <Link href={session ? homeHref : '/'} className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === homeHref ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
            {isSeller ? <LayoutDashboard className="h-6 w-6" /> : <Home className="h-6 w-6" />}
            <span className="text-[10px] font-medium">{isSeller ? (sellerIsUnpaid ? 'Pay' : 'Seller') : 'Buyer'}</span>
            {pathname === homeHref && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />}
          </Link>

          {session ? (
            <Link href="/messages" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname.includes('/messages') ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
              <div className="relative">
                <MessageSquare className="h-6 w-6" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white border border-background">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium">Inbox</span>
              {pathname.includes('/messages') && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />}
            </Link>
          ) : (
            <Link href="/login" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === '/login' ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
              <User className="h-6 w-6" />
              <span className="text-[10px] font-medium">Log in</span>
              {pathname === '/login' && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />}
            </Link>
          )}

          {isSeller && !sellerIsUnpaid ? (
            <Link href="/seller/listings/new" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === '/seller/listings/new' ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
              <PlusCircle className="h-6 w-6" />
              <span className="text-[10px] font-medium">Add</span>
              {pathname === '/seller/listings/new' && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />}
            </Link>
          ) : (
            <Link href="/buyer/favorites" className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", pathname === '/buyer/favorites' ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
              <Heart className="h-6 w-6" />
              <span className="text-[10px] font-medium">Saved</span>
              {pathname === '/buyer/favorites' && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />}
            </Link>
          )}

          <button onClick={() => setMenuOpen(true)} className={cn("relative flex flex-1 flex-col items-center justify-center gap-1 py-1 transition-colors", menuOpen ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
            <MoreHorizontal className="h-6 w-6" />
            <span className="text-[10px] font-medium">More</span>
            {menuOpen && <div className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />}
          </button>
        </nav>
      </div>

      {/* AUTH PROMPT */}
      {showAuthPrompt && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 md:hidden" onClick={() => setShowAuthPrompt(false)}>
          <div className="w-full max-w-sm rounded-3xl glass-card p-8 text-center animate-slide-up-menu" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/20">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Unlock the Marketplace</h2>
            <p className="text-sm text-muted-foreground mb-8">Sign up to browse all fantastic products at PrimeMart.</p>
            <Link href="/signup" className="flex w-full items-center justify-center rounded-xl bg-primary py-3.5 font-semibold text-primary-foreground shadow-lg shadow-primary/20 mb-3">
              Create Free Account
            </Link>
            <button onClick={() => setShowAuthPrompt(false)} className="w-full rounded-xl py-3 text-sm font-medium text-muted-foreground hover:bg-secondary">
              Maybe Later
            </button>
          </div>
        </div>
      )}

      {/* MORE MENU */}
      {menuOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setMenuOpen(false)}>
          <div 
            className="w-full max-w-md rounded-t-3xl bg-background border-t border-border p-6 pb-24 animate-slide-up-menu glass-card overflow-y-auto max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-6 h-1.5 w-12 rounded-full bg-border" />
            <div className="space-y-1">
              {session ? (
                <>
                  <div className="px-4 pb-2">
                    <p className="text-sm font-semibold text-foreground truncate">{session.user.email}</p>
                    <p className="text-xs text-muted-foreground capitalize">{isAdmin ? 'Admin' : isSeller ? 'Seller' : 'Buyer'}</p>
                  </div>

                  {isAdmin && (
                    <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 bg-primary/10 text-primary mb-2">
                      <div className="flex items-center gap-3"><Shield className="h-5 w-5" /><span className="font-bold">Admin Panel</span></div>
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  )}

                  <Link href={isSeller ? "/seller/account" : "/buyer/account"} onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary">
                    <div className="flex items-center gap-3"><User className="h-5 w-5 text-muted-foreground" /><span className="font-medium">My Profile</span></div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Link>

                  {isSeller && !sellerIsUnpaid && (
                    <>
                      <Link href="/seller/analytics" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary">
                        <div className="flex items-center gap-3"><BarChart className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Analytics</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      
                      <Link href="/seller/reviews" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary">
                        <div className="flex items-center gap-3"><Star className="h-5 w-5 text-muted-foreground" /><span className="font-medium">My Reviews</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>

                      <Link href="/seller/buzz" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary">
                        <div className="flex items-center gap-3"><Flame className="h-5 w-5 text-orange-500" /><span className="font-medium">My Store Buzz</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>

                      <Link href="/seller/settings" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary">
                        <div className="flex items-center gap-3"><Settings className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Store Settings</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </>
                  )}
                  
                  {isBuyer && (
                    <>
                      <Link href="/buyer/favorites" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary">
                        <div className="flex items-center gap-3"><Heart className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Saved Items</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                      <Link href="/buyer/buzz" onClick={() => setMenuOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary">
                        <div className="flex items-center gap-3"><Flame className="h-5 w-5 text-orange-500" /><span className="font-medium">My Buzz Posts</span></div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </>
                  )}

                  <button onClick={() => { setMenuOpen(false); setShowReportModal(true); }} className="flex w-full items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary text-foreground">
                    <div className="flex items-center gap-3"><Flag className="h-5 w-5 text-muted-foreground" /><span className="font-medium">Report an Issue</span></div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </button>

                  <div className="my-2 h-px bg-border" />

                  {mounted && (
                    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="flex w-full items-center justify-between rounded-xl px-4 py-3 hover:bg-secondary">
                      <div className="flex items-center gap-3">
                        {theme === 'dark' ? <Sun className="h-5 w-5 text-muted-foreground" /> : <Moon className="h-5 w-5 text-muted-foreground" />}
                        <span className="font-medium">Theme: {theme === 'dark' ? 'Dark' : 'Light'}</span>
                      </div>
                    </button>
                  )}

                  <button onClick={signOut} className="flex w-full items-center justify-between rounded-xl px-4 py-3 hover:bg-red-500/10 text-red-500">
                    <div className="flex items-center gap-3"><LogOut className="h-5 w-5" /><span className="font-medium">Sign Out</span></div>
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMenuOpen(false)} className="flex w-full items-center justify-center rounded-xl border border-border py-3 font-medium hover:bg-secondary">Sign In</Link>
                  <Link href="/signup" onClick={() => setMenuOpen(false)} className="mt-2 flex w-full items-center justify-center rounded-xl bg-primary py-3 font-medium text-primary-foreground">Create Account</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* RENDER REPORT MODAL */}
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
            <p className="text-sm text-muted-foreground mb-6 max-w-xs leading-relaxed">
              The safest and easiest way to buy and sell within your community. Find everything you need right around the corner.
            </p>
            <div className="flex items-center gap-4">
              <a href="https://www.facebook.com/profile.php?id=100091458324276" target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:bg-primary hover:text-primary-foreground transition-all" title="Facebook">
                <Facebook className="h-5 w-5" />
              </a>
              <a href="https://wa.me/2348075771583" target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:bg-[#25D366] hover:text-white transition-all" title="WhatsApp">
                <MessageCircle className="h-5 w-5" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Company</h3>
            <ul className="space-y-3 text-sm">
              <li><Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">About Us</Link></li>
              <li><Link href="/contact" className="text-muted-foreground hover:text-primary transition-colors">Contact Support</Link></li>
              <li><Link href="/verified-sellers" className="text-muted-foreground hover:text-primary transition-colors">Verified Sellers</Link></li>
              <li><Link href="/careers" className="text-muted-foreground hover:text-primary transition-colors">Careers</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Legal</h3>
            <ul className="space-y-3 text-sm">
              <li><Link href="/terms" className="text-muted-foreground hover:text-primary transition-colors">Terms of Service</Link></li>
              <li><Link href="/privacy" className="text-muted-foreground hover:text-primary transition-colors">Privacy Policy</Link></li>
              <li><Link href="/cookies" className="text-muted-foreground hover:text-primary transition-colors">Cookie Policy</Link></li>
              <li><Link href="/safety" className="text-muted-foreground hover:text-primary transition-colors">Safety Guidelines</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Contact Us</h3>
            <ul className="space-y-4 text-sm">
              <li>
                <a href="mailto:joenation98@gmail.com" className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors">
                  <Mail className="h-4 w-4 shrink-0" /> joenation98@gmail.com
                </a>
              </li>
              <li>
                <a href="https://wa.me/2348075771583" target="_blank" rel="noreferrer" className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors">
                  <MessageCircle className="h-4 w-4 shrink-0" /> +234 807 577 1583 (WhatsApp)
                </a>
              </li>
              <li>
                <a href="tel:+2348022670705" className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors">
                  <Phone className="h-4 w-4 shrink-0" /> +234 802 267 0705 (Calls)
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-border pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} {SITE_NAME}. All rights reserved. Built by PrimeWeb Designs.
          </p>
          <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
            <span>Secure Payments via:</span>
            <span className="font-bold text-foreground">Moniepoint</span>
            <span className="font-bold text-foreground">Bank Transfer</span>
          </div>
        </div>

      </div>
    </footer>
  );
}