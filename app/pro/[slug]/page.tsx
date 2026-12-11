'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, MapPin, CheckCircle2, Star, Briefcase, ExternalLink, MessageCircle, ArrowLeft, FolderGit2, Sparkles, Clock, ShieldCheck, X } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export default function FreelancerProfilePage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [pro, setPro] = useState<any>(null);
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [gigs, setGigs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showBriefModal, setShowBriefModal] = useState(false);
  const [briefBudget, setBriefBudget] = useState('');
  const [briefDeadline, setBriefDeadline] = useState('');
  const [briefDetails, setBriefDetails] = useState('');
  const [sendingBrief, setSendingBrief] = useState(false);

  useEffect(() => {
    async function fetchProfile() {
      const supabase = createBrowserSupabase();
      const { data: userData } = await supabase.from('users').select(`*, seller_profiles(*)`).or(`store_slug.eq.${slug},seller_code.eq.${slug},id.eq.${slug}`).single();

      if (!userData || userData.account_mode !== 'freelancer') { router.replace('/gigs'); return; }
      setPro(userData);

      const [portRes, gigsRes] = await Promise.all([
        supabase.from('portfolio_items').select('*').eq('user_id', userData.id).order('created_at', { ascending: false }),
        supabase.from('listings').select('*').eq('seller_id', userData.id).eq('status', 'active').order('created_at', { ascending: false })
      ]);

      if (portRes.data) setPortfolio(portRes.data);
      if (gigsRes.data) setGigs(gigsRes.data);
      setLoading(false);
    }
    fetchProfile();
  }, [slug, router]);

  async function handleSendBrief(e: React.FormEvent) {
    e.preventDefault();
    if (!pro) return;
    setSendingBrief(true);
    const supabase = createBrowserSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/login'); return; }

    let { data: conv } = await supabase.from('conversations').select('id').match({ buyer_id: user.id, seller_id: pro.id }).single();
    if (!conv) {
      const { data: newConv } = await supabase.from('conversations').insert({ buyer_id: user.id, seller_id: pro.id }).select('id').single();
      conv = newConv;
    }

    if (conv) {
      const briefMessage = `💼 **PROJECT BRIEF**\n\n💰 **Budget:** ${briefBudget}\n⏰ **Deadline:** ${briefDeadline}\n\n📝 **Details:**\n${briefDetails}`;
      await supabase.from('messages').insert({ conversation_id: conv.id, sender_id: user.id, content: briefMessage });
      router.push(`/messages/${conv.id}`);
    }
    setSendingBrief(false);
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (!pro) return null;

  const profile = pro.seller_profiles;
  const name = profile?.business_name || pro.name;
  const avatar = profile?.logo_url;

  return (
    <div className="min-h-screen bg-background pb-32">
      <div className="relative h-72 w-full bg-gradient-to-br from-primary via-primary/80 to-black overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay" />
        <button onClick={() => router.back()} className="absolute top-6 left-6 p-2.5 rounded-full bg-black/30 backdrop-blur-md text-white hover:bg-black/50 transition-colors z-20 border border-white/10"><ArrowLeft className="h-5 w-5" /></button>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="relative -mt-24 mb-10 flex flex-col md:flex-row items-center md:items-end gap-6">
          <div className="relative h-40 w-40 rounded-full border-[6px] border-background bg-secondary overflow-hidden shadow-2xl z-10 shrink-0">
            {avatar ? <Image src={avatar} alt={name} fill className="object-cover" /> : <span className="flex items-center justify-center h-full text-6xl font-black text-muted-foreground">{name.charAt(0)}</span>}
          </div>
          
          <div className="flex-1 text-center md:text-left pb-3 z-10">
            <h1 className="text-3xl md:text-4xl font-black flex flex-col md:flex-row items-center justify-center md:justify-start gap-2">
              {name} {pro.verification_level === 'verified' && <CheckCircle2 className="h-7 w-7 text-primary" />}
            </h1>
            <p className="text-lg font-semibold text-muted-foreground mt-1">Independent Professional</p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mt-3 text-sm font-bold">
              <span className="flex items-center gap-1 text-muted-foreground"><MapPin className="h-4 w-4" /> {profile?.based_city || 'Nigeria'}</span>
              <span className="flex items-center gap-1 text-yellow-500 bg-yellow-500/10 px-2 py-1 rounded-lg"><Star className="h-4 w-4 fill-yellow-500" /> {pro.rating_avg || 'New'} ({pro.rating_count || 0} reviews)</span>
              {profile?.hourly_rate && <span className="flex items-center gap-1 text-teal-500 bg-teal-500/10 px-2 py-1 rounded-lg">₦{Number(profile.hourly_rate).toLocaleString()} / hr</span>}
            </div>
          </div>

          <div className="shrink-0 pb-3 w-full md:w-auto z-10">
            <button onClick={() => setShowBriefModal(true)} className="w-full md:w-auto flex items-center justify-center gap-2 bg-primary text-primary-foreground px-8 py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all"><MessageCircle className="h-5 w-5" /> Hire Me</button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-1 space-y-6">
            <div className="bg-card border border-border rounded-3xl p-6 shadow-sm">
              <h3 className="font-black text-lg mb-3 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> About Me</h3>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{profile?.bio || 'This freelancer has not added a bio yet.'}</p>
            </div>
            {profile?.skills && profile.skills.length > 0 && (
              <div className="bg-card border border-border rounded-3xl p-6 shadow-sm">
                <h3 className="font-black text-lg mb-4">Top Skills</h3>
                <div className="flex flex-wrap gap-2">{profile.skills.map((skill: string) => <span key={skill} className="px-3 py-1.5 rounded-xl bg-secondary text-xs font-bold text-foreground border border-border">{skill}</span>)}</div>
              </div>
            )}
          </div>

          <div className="md:col-span-2 space-y-10">
            <div>
              <div className="flex items-center gap-2 mb-5"><FolderGit2 className="h-6 w-6 text-primary" /><h2 className="text-2xl font-black">Past Work</h2></div>
              {portfolio.length === 0 ? <div className="text-center py-12 bg-card border border-border rounded-3xl"><FolderGit2 className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" /><p className="text-sm font-bold text-muted-foreground">No portfolio items uploaded yet.</p></div> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {portfolio.map(item => (
                    <div key={item.id} className="group bg-card border border-border rounded-3xl overflow-hidden shadow-sm hover:border-primary/40 transition-all hover:-translate-y-1">
                      <div className="relative aspect-[4/3] w-full bg-secondary">{item.image_url ? <Image src={item.image_url} alt={item.title} fill className="object-cover group-hover:scale-105 transition-transform duration-500" /> : <div className="absolute inset-0 flex items-center justify-center"><FolderGit2 className="h-10 w-10 text-muted-foreground/20" /></div>}</div>
                      <div className="p-5">
                        <h4 className="font-bold text-base mb-1">{item.title}</h4>
                        <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                        <div className="flex flex-wrap gap-1 mt-3">{item.tags?.slice(0, 3).map((tag: string) => <span key={tag} className="text-[10px] font-bold px-2 py-0.5 bg-secondary rounded-md text-muted-foreground">{tag}</span>)}</div>
                        {item.project_url && <a href={item.project_url} target="_blank" rel="noreferrer" className="mt-4 flex items-center justify-center gap-1.5 w-full bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold py-2 rounded-xl transition-colors">View Live Project <ExternalLink className="h-3.5 w-3.5" /></a>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-5"><Sparkles className="h-6 w-6 text-primary" /><h2 className="text-2xl font-black">Services Offered</h2></div>
              {gigs.length === 0 ? <div className="text-center py-12 bg-card border border-border rounded-3xl"><p className="text-sm font-bold text-muted-foreground">No active gigs right now.</p></div> : (
                <div className="space-y-3">
                  {gigs.map(gig => (
                    <Link key={gig.id} href={`/listing/${gig.id}`} className="flex items-center justify-between p-4 bg-card border border-border rounded-2xl hover:border-primary/40 transition-all shadow-sm">
                      <div className="flex items-center gap-3"><div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center"><Briefcase className="h-5 w-5 text-primary" /></div><div><h4 className="font-bold text-sm text-foreground">{gig.title}</h4><p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{gig.category}</p></div></div>
                      <div className="text-right shrink-0"><p className="font-black text-primary text-sm">₦{Number(gig.price).toLocaleString()}</p></div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showBriefModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-card border border-border rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 relative">
            <button onClick={() => setShowBriefModal(false)} className="absolute top-4 right-4 p-2 bg-secondary rounded-full hover:bg-secondary/80"><X className="h-5 w-5" /></button>
            <h2 className="text-xl font-black mb-1">Send Project Brief</h2>
            <p className="text-xs text-muted-foreground mb-6">Tell {name} about your project.</p>
            <form onSubmit={handleSendBrief} className="space-y-4">
              <div><label className="block text-xs font-bold mb-1">Budget (₦)</label><input type="text" required value={briefBudget} onChange={e => setBriefBudget(e.target.value)} placeholder="e.g. 50,000" className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary" /></div>
              <div><label className="block text-xs font-bold mb-1">Deadline</label><input type="text" required value={briefDeadline} onChange={e => setBriefDeadline(e.target.value)} placeholder="e.g. 2 weeks" className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary" /></div>
              <div><label className="block text-xs font-bold mb-1">Project Details</label><textarea required rows={4} value={briefDetails} onChange={e => setBriefDetails(e.target.value)} placeholder="Describe what you need..." className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary resize-none" /></div>
              <button type="submit" disabled={sendingBrief} className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground py-3.5 rounded-xl font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50">
                {sendingBrief ? <Loader2 className="h-5 w-5 animate-spin" /> : <MessageCircle className="h-5 w-5" />} Start Chat
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}