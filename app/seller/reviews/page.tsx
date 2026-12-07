'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import { 
  Loader2, ArrowLeft, Star, Trash2, 
  AlertCircle, MessageSquare 
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/format';

export default function SellerReviewsPage() {
  const router = useRouter();
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestingId, setRequestingId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchReviews() {
      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/login'); return; }

      const { data } = await supabase
        .from('reviews')
        .select(`*, reviewer:reviewer_id(name)`)
        .eq('store_id', user.id)
        .order('created_at', { ascending: false });

      setReviews(data || []);
      setLoading(false);
    }
    fetchReviews();
  }, [router]);

  async function handleRequestDelete(reviewId: string) {
    const reason = prompt("Please enter the reason for deleting this review. It will be sent to the Admin for approval:");
    if (!reason) return;

    setRequestingId(reviewId);
    const supabase = createBrowserSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from('reports').insert({
      reporter_id: user.id,
      target_type: 'review',
      target_id: reviewId,
      reason: reason,
      status: 'pending'
    });

    if (error) {
      alert("Failed to send request: " + error.message);
    } else {
      alert("Deletion request sent to Admin successfully. They will review it shortly.");
    }
    setRequestingId(null);
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-50 flex items-center justify-between bg-background/90 px-4 py-4 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center gap-3">
          <Link href="/seller" className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Link>
          <h1 className="text-xl font-bold text-foreground">My Store Reviews</h1>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 mt-8 space-y-4">
        {reviews.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center bg-card border border-border rounded-3xl shadow-sm">
            <MessageSquare className="h-12 w-12 text-muted-foreground mb-4 opacity-30" />
            <h2 className="text-xl font-bold text-foreground mb-2">No reviews yet</h2>
            <p className="text-sm text-muted-foreground max-w-xs">When buyers review your store, they will appear here.</p>
          </div>
        ) : (
          reviews.map((review) => (
            <div key={review.id} className="bg-card border border-border rounded-2xl p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4 mb-3">
                <div>
                  <h3 className="font-bold text-foreground text-lg">{review.reviewer?.name || 'Anonymous Buyer'}</h3>
                  <p className="text-xs text-muted-foreground mt-1">{formatDate(review.created_at)}</p>
                </div>
                <div className="flex items-center gap-1 bg-amber-500/10 px-3 py-1 rounded-full w-fit">
                  <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                  <span className="text-sm font-bold text-amber-600 dark:text-amber-400">{review.rating}.0</span>
                </div>
              </div>
              
              <p className="text-sm text-foreground whitespace-pre-wrap mb-6 bg-secondary/30 p-4 rounded-xl border border-border/50">
                {review.comment}
              </p>

              <div className="flex justify-end border-t border-border pt-4">
                <button 
                  onClick={() => handleRequestDelete(review.id)}
                  disabled={requestingId === review.id}
                  className="flex items-center gap-2 text-sm font-semibold text-red-500 hover:text-red-600 bg-red-500/10 hover:bg-red-500/20 px-4 py-2 rounded-xl transition-colors disabled:opacity-50"
                >
                  {requestingId === review.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Request Deletion
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}