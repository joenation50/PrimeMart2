'use client';

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { useRouter } from 'next/navigation';
import {
  Flame, MessageSquare, Loader2, Plus, Send, Image as ImageIcon, X,
  CheckCircle2, Heart, Repeat2, Share2, Smile, Bookmark, BookmarkCheck,
  Sparkles, TrendingUp, Laugh, Zap, CornerDownRight, RefreshCw,
  MoreHorizontal, AtSign, Hash, Search, UserPlus,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const GRADIENTS = [
  'bg-gradient-to-r from-pink-500 via-red-500 to-yellow-500',
  'bg-gradient-to-r from-green-400 to-blue-500',
  'bg-gradient-to-r from-purple-500 to-pink-500',
  'bg-gradient-to-r from-yellow-400 to-orange-500',
];

const REACTIONS = [
  { type: 'like',  icon: Heart, color: 'text-red-500',    fill: 'fill-red-500' },
  { type: 'fire',  icon: Flame, color: 'text-orange-500', fill: 'fill-orange-500' },
  { type: 'laugh', icon: Laugh, color: 'text-yellow-500', fill: 'fill-yellow-500' },
  { type: 'wow',   icon: Zap,   color: 'text-blue-500',   fill: 'fill-blue-500' },
];

/* ---- Mention & hashtag helpers ---- */
function extractMentions(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/@([a-zA-Z0-9_-]+)/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

function extractHashtags(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/#([a-zA-Z0-9_]+)/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

const haptic = () => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10);
};

export default function BuzzPage() {
  const router = useRouter();

  const [userProfile, setUserProfile] = useState<any>(null);
  const [buzzPosts, setBuzzPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const [showPostModal, setShowPostModal] = useState(false);
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [activeReactionPostId, setActiveReactionPostId] = useState<string | null>(null);

  const [buzzContent, setBuzzContent] = useState('');
  const [buzzImage, setBuzzImage] = useState<File | null>(null);
  const [buzzPreview, setBuzzPreview] = useState<string | null>(null);
  const [selectedGradient, setSelectedGradient] = useState<string | null>(null);
  const [postingBuzz, setPostingBuzz] = useState(false);

  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentImage, setCommentImage] = useState<File | null>(null);
  const [commentPreview, setCommentPreview] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<any>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Mention autocomplete state
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const mentionSearchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [mentionAnchor, setMentionAnchor] = useState<{ start: number; end: number } | null>(null);
  const [mentionResults, setMentionResults] = useState<any[]>([]);
  const [searchingMentions, setSearchingMentions] = useState(false);

  // Map: handle (lowercase) → user object, used for rendering mentions as links
  const [mentionUsers, setMentionUsers] = useState<Record<string, any>>({});

  const fetchPosts = useCallback(
    async (pageNumber: number, isRefresh = false) => {
      if (pageNumber === 0) setLoading(true);
      else setLoadingMore(true);

      const supabase = createBrowserSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }

      if (pageNumber === 0 && isRefresh) {
        const { data: profile } = await supabase
          .from('users')
          .select('id, name, verification_level, avatar_url, seller_profiles(business_name, logo_url)')
          .eq('id', user.id)
          .single();
        if (profile) setUserProfile(profile);
      }

      const limit = 10;
      const from = pageNumber * limit;
      const to = from + limit - 1;

      const { data: postsData, error } = await supabase
        .from('buzz_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) { setLoading(false); setLoadingMore(false); return; }

      if (postsData) {
        if (postsData.length < limit) setHasMore(false);

        const postIds = postsData.map((p) => p.id);
        const repostIds = postsData.filter((p) => p.repost_of).map((p) => p.repost_of);
        let userIds = Array.from(new Set(postsData.map((p) => p.user_id)));

        let originalPosts: any[] = [];
        if (repostIds.length > 0) {
          const { data: origData } = await supabase.from('buzz_posts').select('*').in('id', repostIds);
          originalPosts = origData || [];
          const origUserIds = originalPosts.map((p) => p.user_id);
          userIds = Array.from(new Set([...userIds, ...origUserIds]));
        }

        const [authorsRes, likesRes, commentsRes, bookmarksRes] = await Promise.all([
          supabase.from('users').select('id, name, verification_level, avatar_url, seller_profiles(business_name, logo_url)').in('id', userIds),
          supabase.from('buzz_likes').select('*').in('post_id', postIds),
          supabase.from('buzz_comments').select('post_id').in('post_id', postIds),
          supabase.from('buzz_bookmarks').select('post_id').eq('user_id', user.id).in('post_id', postIds),
        ]);

        const newPosts = (postsData as any[]).map((post: any) => {
          const author = authorsRes.data?.find((u) => u.id === post.user_id);
          const likes = likesRes.data?.filter((l) => l.post_id === post.id) || [];
          const commentCount = commentsRes.data?.filter((c) => c.post_id === post.id).length || 0;
          const isBookmarked = bookmarksRes.data?.some((b) => b.post_id === post.id) || false;
          const myReaction = likes.find((l) => l.user_id === user.id);

          let original_post = null;
          if (post.repost_of) {
            const orig = originalPosts.find((p) => p.id === post.repost_of);
            if (orig) original_post = { ...orig, author: authorsRes.data?.find((u) => u.id === orig.user_id) };
          }

          return {
            ...post, author, likes, commentCount, isBookmarked, original_post,
            hasLiked: !!myReaction,
            reactionType: myReaction?.reaction || null,
          };
        });

        setBuzzPosts((prev) => (isRefresh ? newPosts : [...prev, ...newPosts]));

        // ==== Build mention map for all handles in this batch ====
        const allHandles = new Set<string>();
        newPosts.forEach((p) => {
          extractMentions(p.content || '').forEach((h) => allHandles.add(h));
        });
        if (allHandles.size > 0) {
          const handles = Array.from(allHandles);
          const orConditions = handles
            .map((h) => `store_slug.eq.${h},seller_code.eq.${h}`)
            .join(',');
          const { data: mentionUserData } = await supabase
            .from('users')
            .select('id, name, role, store_slug, seller_code, verification_level, seller_profiles(business_name, logo_url)')
            .or(orConditions);

          setMentionUsers((prev) => {
            const merged = { ...prev };
            (mentionUserData || []).forEach((u: any) => {
              if (u.store_slug) merged[u.store_slug.toLowerCase()] = u;
              if (u.seller_code) merged[u.seller_code.toLowerCase()] = u;
            });
            return merged;
          });
        }
      }

      setLoading(false);
      setLoadingMore(false);
    },
    [router]
  );

  useEffect(() => { fetchPosts(0, true); }, [fetchPosts]);

  const lastPostRef = useCallback(
    (node: HTMLDivElement) => {
      if (loading || loadingMore || !hasMore) return;
      if (observerRef.current) observerRef.current.disconnect();
      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          setPage((p) => p + 1);
          fetchPosts(page + 1);
        }
      });
      if (node) observerRef.current.observe(node);
    },
    [loading, loadingMore, hasMore, page, fetchPosts]
  );

  /* ---- Reactions ---- */
  async function handleReact(postId: string, reactionType: string) {
    haptic();
    const post = buzzPosts.find((p) => p.id === postId);
    const isRemoving = post?.reactionType === reactionType;
    setBuzzPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, hasLiked: !isRemoving, reactionType: isRemoving ? null : reactionType }
          : p
      )
    );
    const supabase = createBrowserSupabase();
    if (isRemoving) {
      await supabase.from('buzz_likes').delete().match({ post_id: postId, user_id: userProfile.id });
    } else {
      await supabase.from('buzz_likes').upsert({
        post_id: postId, user_id: userProfile.id, reaction: reactionType,
      });
    }
    setActiveReactionPostId(null);
  }

  /* ---- Bookmarks ---- */
  async function handleBookmark(postId: string, currentlySaved: boolean) {
    haptic();
    setBuzzPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, isBookmarked: !currentlySaved } : p))
    );
    const supabase = createBrowserSupabase();
    if (currentlySaved) {
      await supabase.from('buzz_bookmarks').delete().match({ post_id: postId, user_id: userProfile.id });
    } else {
      await supabase.from('buzz_bookmarks').insert({ post_id: postId, user_id: userProfile.id });
    }
  }

  /* ---- Repost ---- */
  async function handleRepost(postId: string) {
    haptic();
    const supabase = createBrowserSupabase();
    await supabase.from('buzz_posts').insert({ user_id: userProfile.id, repost_of: postId });
    fetchPosts(0, true);
  }

  /* ---- Composer: text change with mention detection ---- */
  function handleComposerChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    setBuzzContent(val);

    const cursor = e.target.selectionStart ?? val.length;
    const beforeCursor = val.slice(0, cursor);
    const atMatch = beforeCursor.match(/@([a-zA-Z0-9_-]*)$/);

    if (atMatch && atMatch[1].length >= 1) {
      setMentionAnchor({ start: cursor - atMatch[0].length, end: cursor });
      if (mentionSearchTimeout.current) clearTimeout(mentionSearchTimeout.current);
      mentionSearchTimeout.current = setTimeout(() => {
        searchMentionUsers(atMatch[1]);
      }, 220);
    } else {
      setMentionResults([]);
      setMentionAnchor(null);
      setSearchingMentions(false);
    }
  }

  async function searchMentionUsers(query: string) {
    setSearchingMentions(true);
    const supabase = createBrowserSupabase();
    const q = query.toLowerCase();
    const { data } = await supabase
      .from('users')
      .select('id, name, role, store_slug, seller_code, verification_level, seller_profiles(business_name, logo_url)')
      .or(`name.ilike.%${q}%,store_slug.ilike.%${q}%,seller_code.ilike.%${q}%`)
      .limit(6);

    // Only show users who have a usable handle
    const valid = (data || []).filter((u: any) => u.store_slug || u.seller_code);
    setMentionResults(valid);
    setSearchingMentions(false);
  }

  function insertMention(user: any) {
    haptic();
    const handle = user.store_slug || user.seller_code;
    if (!handle || !mentionAnchor) return;

    const before = buzzContent.slice(0, mentionAnchor.start);
    const after = buzzContent.slice(mentionAnchor.end);
    const trailing = after.startsWith(' ') ? after : ' ' + after;
    const newContent = `${before}@${handle}${trailing}`;

    setBuzzContent(newContent);
    setMentionResults([]);
    setMentionAnchor(null);

    // Reposition cursor right after the mention
    setTimeout(() => {
      if (composerRef.current) {
        const pos = mentionAnchor.start + handle.length + 2;
        composerRef.current.focus();
        composerRef.current.setSelectionRange(pos, pos);
      }
    }, 0);
  }

  /* ---- Post submit with mention notifications ---- */
  async function handlePostBuzz(e: React.FormEvent) {
    e.preventDefault();
    if ((!buzzContent.trim() && !buzzImage && !selectedGradient) || !userProfile) return;
    setPostingBuzz(true);
    const supabase = createBrowserSupabase();

    let uploadedImageUrl: string | null = null;
    if (buzzImage) {
      const formData = new FormData();
      formData.append('file', buzzImage);
      formData.append('upload_preset', 'primemart_preset');
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
      const data = await res.json();
      uploadedImageUrl = data.secure_url;
    }

    const { data: insertedPost } = await supabase
      .from('buzz_posts')
      .insert({
        user_id: userProfile.id,
        content: buzzContent.trim(),
        image_url: uploadedImageUrl,
        gradient_bg: selectedGradient,
      })
      .select('id')
      .single();

    // ==== Create mention notifications ====
    const mentionedHandles = extractMentions(buzzContent);
    if (mentionedHandles.length > 0 && insertedPost?.id) {
      const orConditions = mentionedHandles
        .map((h) => `store_slug.eq.${h},seller_code.eq.${h}`)
        .join(',');
      const { data: mentionedUsers } = await supabase
        .from('users')
        .select('id, store_slug, seller_code')
        .or(orConditions);

      // Filter out self-mentions
      const targets = (mentionedUsers || []).filter((u: any) => u.id !== userProfile.id);
      if (targets.length > 0) {
        const senderName = userProfile.seller_profiles?.business_name || userProfile.name || 'Someone';
        const bodyText = buzzContent.trim().slice(0, 120);
        const notifRows = targets.map((u: any) => ({
          user_id: u.id,
          type: 'mention',
          title: `${senderName} mentioned you`,
          body: bodyText,
          link: '/buzz',
        }));
        await supabase.from('notifications').insert(notifRows);
      }
    }

    setBuzzContent('');
    setBuzzImage(null);
    setBuzzPreview(null);
    setSelectedGradient(null);
    setMentionResults([]);
    setMentionAnchor(null);
    setShowPostModal(false);
    setPostingBuzz(false);
    fetchPosts(0, true);
  }

  /* ---- Comments ---- */
  async function openComments(postId: string) {
    setActivePostId(postId);
    const supabase = createBrowserSupabase();
    const { data } = await supabase
      .from('buzz_comments')
      .select('*, users(name, avatar_url, seller_profiles(business_name, logo_url))')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
    setComments(data || []);
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if ((!commentText.trim() && !commentImage) || !activePostId || submittingComment) return;
    setSubmittingComment(true);
    const supabase = createBrowserSupabase();

    let uploadedImageUrl: string | null = null;
    if (commentImage) {
      const formData = new FormData();
      formData.append('file', commentImage);
      formData.append('upload_preset', 'primemart_preset');
      const res = await fetch(`https://api.cloudinary.com/v1_1/za4q8nqh/image/upload`, { method: 'POST', body: formData });
      const data = await res.json();
      uploadedImageUrl = data.secure_url;
    }

    const newComment = {
      post_id: activePostId,
      user_id: userProfile.id,
      content: uploadedImageUrl || commentText.trim(),
      parent_id: replyTo?.id || null,
    };

    const { data, error } = await supabase
      .from('buzz_comments')
      .insert(newComment)
      .select('*, users(name, avatar_url, seller_profiles(business_name, logo_url))')
      .single();

    if (!error && data) {
      haptic();
      setComments([...comments, data]);
      setCommentText('');
      setCommentImage(null);
      setCommentPreview(null);
      setReplyTo(null);
      setBuzzPosts((prev) =>
        prev.map((p) => (p.id === activePostId ? { ...p, commentCount: p.commentCount + 1 } : p))
      );
    }
    setSubmittingComment(false);
  }

  /* ---- Render content with mentions and hashtags as links ---- */
  function renderContent(text: string) {
    if (!text) return null;
    const tokens = text.split(/(\s+)/);

    return tokens.map((part, i) => {
      // @mention
      if (part.startsWith('@')) {
        const rawHandle = part.slice(1);
        const cleanHandle = rawHandle.replace(/[^a-zA-Z0-9_-]/g, '');
        const handle = cleanHandle.toLowerCase();
        const u = mentionUsers[handle];

        let href = `/buzz/profile/${handle}`;
        if (u) {
          const isStore = u.role === 'seller' || u.role === 'admin';
          href = isStore
            ? `/store/${u.store_slug || u.seller_code}`
            : `/buzz/profile/${u.id}`;
        }

        // Preserve trailing punctuation
        const trailingPunct = rawHandle.slice(cleanHandle.length);

        return (
          <span key={i}>
            <Link
              href={href}
              className="text-primary font-bold hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              @{cleanHandle}
            </Link>
            {trailingPunct}
          </span>
        );
      }

      // #hashtag
      if (part.startsWith('#')) {
        const rawTag = part.slice(1);
        const cleanTag = rawTag.replace(/[^a-zA-Z0-9_]/g, '');
        const trailingPunct = rawTag.slice(cleanTag.length);

        if (cleanTag) {
          return (
            <span key={i}>
              <Link
                href={`/buzz/tag/${cleanTag.toLowerCase()}`}
                className="text-blue-500 font-bold hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                #{cleanTag}
              </Link>
              {trailingPunct}
            </span>
          );
        }
      }

      // URL
      if (part.startsWith('http://') || part.startsWith('https://')) {
        return (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noreferrer"
            className="text-blue-500 hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }

      return <span key={i}>{part}</span>;
    });
  }

  // Top 3 trending
  const trendingPosts = useMemo(
    () => [...buzzPosts].sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0)).slice(0, 3),
    [buzzPosts]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 max-w-xl mx-auto space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-card border border-border rounded-2xl p-4 animate-pulse">
            <div className="flex gap-3 mb-4">
              <div className="w-10 h-10 bg-secondary rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-24 bg-secondary rounded" />
                <div className="h-2 w-16 bg-secondary rounded" />
              </div>
            </div>
            <div className="h-20 bg-secondary rounded-lg mb-3" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="pt-6 pb-4 px-4 max-w-xl mx-auto sticky top-0 bg-background/90 backdrop-blur-xl z-40 border-b border-border/50 flex justify-between items-center">
        <h1 className="text-2xl font-black flex items-center gap-2">
          <Flame className="h-5 w-5 text-orange-500" /> Buzz
        </h1>
        <button
          onClick={() => fetchPosts(0, true)}
          className="p-2 rounded-full hover:bg-secondary transition-colors"
        >
          <RefreshCw className="h-5 w-5 text-muted-foreground" />
        </button>
      </div>

      <div className="px-4 max-w-xl mx-auto pb-10 space-y-4 mt-4">
        {/* Trending */}
        {trendingPosts.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3 px-1">
              <TrendingUp className="h-5 w-5 text-orange-500" />
              <h2 className="text-lg font-black text-foreground">Trending on PrimeMart</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {trendingPosts.map((post) => (
                <div
                  key={post.id}
                  onClick={() => openComments(post.id)}
                  className="w-[260px] shrink-0 bg-card border border-orange-500/20 rounded-2xl p-4 shadow-sm hover:border-orange-500/50 cursor-pointer transition-colors"
                >
                  <p className="text-xs font-bold text-orange-500 mb-2 flex items-center gap-1">
                    <Flame className="h-3 w-3" /> Hot Post
                  </p>
                  <p className="text-sm text-foreground line-clamp-3 leading-snug">
                    {post.content}
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-[10px] font-bold text-muted-foreground">
                    <span className="flex items-center gap-1 text-red-500">
                      <Heart className="h-3 w-3 fill-red-500" /> {post.likes?.length || 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" /> {post.commentCount || 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {buzzPosts.length === 0 && !loading && (
          <div className="text-center py-20 text-muted-foreground">
            <Flame className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p className="text-lg font-bold">No Buzz yet</p>
            <p className="text-sm">Be the first to post something!</p>
          </div>
        )}

        {buzzPosts.map((post, index) => {
          const isRepost = !!post.repost_of;
          const displayPost = isRepost ? post.original_post : post;
          if (!displayPost) return null;

          const author = displayPost.author;
          const profile = Array.isArray(author?.seller_profiles)
            ? author.seller_profiles[0]
            : author?.seller_profiles;
          const name = profile?.business_name || author?.name || 'User';
          const avatar = profile?.logo_url || author?.avatar_url;

          return (
            <div
              key={post.id}
              ref={index === buzzPosts.length - 1 ? lastPostRef : null}
              className="bg-card border border-border rounded-2xl p-4 shadow-sm hover:border-primary/20 transition-all animate-in fade-in"
            >
              {isRepost && (
                <div className="flex items-center gap-2 mb-3 text-[11px] font-bold text-muted-foreground">
                  <Repeat2 className="h-3.5 w-3.5 text-green-500" /> {post.author?.name} reposted
                </div>
              )}

              <div className="flex items-center justify-between mb-3">
                <Link href={`/buzz/profile/${displayPost.user_id}`} className="flex items-center gap-3">
                  <div className="relative h-10 w-10 rounded-full bg-secondary overflow-hidden border border-border">
                    {avatar ? (
                      <Image src={avatar} alt="User" fill className="object-cover" />
                    ) : (
                      <span className="font-bold flex items-center justify-center h-full">
                        {name.charAt(0)}
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground text-sm flex items-center gap-1">
                      {name}
                      {author?.verification_level === 'verified' && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                      )}
                    </h3>
                    <p className="text-[10px] text-muted-foreground">
                      {formatDate(displayPost.created_at)}
                    </p>
                  </div>
                </Link>
                <button className="p-1.5 text-muted-foreground">
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </div>

              <div
                className={cn(
                  'relative cursor-pointer overflow-hidden rounded-xl mb-3',
                  displayPost.gradient_bg && 'p-6 min-h-[150px] flex items-center justify-center text-center'
                )}
                onClick={() => handleReact(displayPost.id, 'like')}
              >
                {displayPost.gradient_bg && (
                  <div className={cn('absolute inset-0 opacity-90', displayPost.gradient_bg)} />
                )}
                <p
                  className={cn(
                    'relative z-10 whitespace-pre-wrap leading-relaxed',
                    displayPost.gradient_bg
                      ? 'text-white text-xl font-black'
                      : 'text-[15px] text-foreground'
                  )}
                >
                  {renderContent(displayPost.content)}
                </p>
                {displayPost.image_url && !displayPost.gradient_bg && (
                  <div className="relative w-full aspect-video rounded-lg overflow-hidden mt-2 border border-border">
                    <Image src={displayPost.image_url} alt="Buzz" fill className="object-cover" />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3 mt-1 relative">
                {activeReactionPostId === displayPost.id && (
                  <div className="absolute -top-12 left-0 bg-card border border-border shadow-xl rounded-full flex gap-1 p-1.5 animate-in zoom-in-95 z-50">
                    {REACTIONS.map((r) => (
                      <button
                        key={r.type}
                        onClick={() => handleReact(displayPost.id, r.type)}
                        className="p-2 hover:bg-secondary rounded-full transition-transform hover:scale-125"
                      >
                        <r.icon className={cn('h-5 w-5', r.color, r.fill)} />
                      </button>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => {
                    haptic();
                    setActiveReactionPostId(activeReactionPostId === displayPost.id ? null : displayPost.id);
                  }}
                  onDoubleClick={() => handleReact(displayPost.id, 'like')}
                  className={cn(
                    'flex items-center gap-1.5 text-[13px] font-bold transition-transform active:scale-90',
                    post.hasLiked ? 'text-red-500' : 'text-muted-foreground'
                  )}
                >
                  <Heart className={cn('h-5 w-5', post.hasLiked && 'fill-red-500')} />
                  {post.likes.length > 0 ? post.likes.length : ''}
                </button>

                <button
                  onClick={() => { haptic(); openComments(displayPost.id); }}
                  className="flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground active:scale-90 transition-transform"
                >
                  <MessageSquare className="h-5 w-5" />{' '}
                  {post.commentCount > 0 ? post.commentCount : ''}
                </button>

                <button
                  onClick={() => handleRepost(displayPost.id)}
                  className="flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground active:scale-90 transition-transform"
                >
                  <Repeat2 className="h-5 w-5" />
                </button>

                <button
                  onClick={() => handleBookmark(displayPost.id, post.isBookmarked)}
                  className="flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground active:scale-90 transition-transform"
                >
                  {post.isBookmarked ? (
                    <BookmarkCheck className="h-5 w-5 text-primary fill-primary/20" />
                  ) : (
                    <Bookmark className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}

        {loadingMore && (
          <div className="flex justify-center py-6">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
        {!hasMore && buzzPosts.length > 0 && (
          <p className="text-center text-xs text-muted-foreground py-6">
            You're all caught up! 🎉
          </p>
        )}
      </div>

      {/* FAB */}
      <button
        onClick={() => { haptic(); setShowPostModal(true); }}
        className="fixed bottom-28 right-5 w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all z-40 border-4 border-background"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* CREATE POST MODAL */}
      {showPostModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-card border border-border rounded-3xl p-5 shadow-2xl animate-in zoom-in-95">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-black">Create Buzz</h2>
              <button
                onClick={() => setShowPostModal(false)}
                className="p-1.5 rounded-full bg-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePostBuzz} className="flex flex-col gap-3">
              <div
                className={cn(
                  'relative rounded-xl transition-all',
                  selectedGradient && 'p-4 text-white font-bold relative'
                )}
              >
                {selectedGradient && (
                  <div className={cn('absolute inset-0 opacity-90 rounded-xl -z-10', selectedGradient)} />
                )}
                <textarea
                  ref={composerRef}
                  value={buzzContent}
                  onChange={handleComposerChange}
                  placeholder="What's happening? Type @ to mention, # to tag"
                  className={cn(
                    'w-full bg-transparent border-none resize-none outline-none min-h-[120px] text-lg placeholder:text-muted-foreground',
                    selectedGradient && 'placeholder:text-white/50 text-center font-bold'
                  )}
                  autoFocus
                />
              </div>

              {/* Mention autocomplete dropdown */}
              {mentionAnchor && (searchingMentions || mentionResults.length > 0) && (
                <div className="rounded-xl border border-border bg-background overflow-hidden shadow-lg">
                  {searchingMentions && mentionResults.length === 0 ? (
                    <div className="flex items-center gap-2 p-3 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…
                    </div>
                  ) : mentionResults.length === 0 ? (
                    <div className="p-3 text-xs text-muted-foreground">
                      No matching users
                    </div>
                  ) : (
                    mentionResults.map((u) => {
                      const prof = Array.isArray(u.seller_profiles)
                        ? u.seller_profiles[0]
                        : u.seller_profiles;
                      const displayName = prof?.business_name || u.name || 'User';
                      const logo = prof?.logo_url;
                      const handle = u.store_slug || u.seller_code || '';

                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => insertMention(u)}
                          className="flex w-full items-center gap-2 p-2.5 hover:bg-secondary transition-colors text-left"
                        >
                          <div className="relative h-8 w-8 rounded-full bg-secondary overflow-hidden border border-border shrink-0">
                            {logo ? (
                              <Image src={logo} alt={displayName} fill className="object-cover" />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-xs font-bold">
                                {displayName.charAt(0)}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-foreground truncate flex items-center gap-1">
                              {displayName}
                              {u.verification_level === 'verified' && (
                                <CheckCircle2 className="h-3 w-3 text-primary" />
                              )}
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              @{handle}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {buzzPreview && (
                <div className="relative w-full h-32 rounded-xl overflow-hidden border border-border">
                  <Image src={buzzPreview} alt="Preview" fill className="object-cover" />
                  <button
                    type="button"
                    onClick={() => { setBuzzImage(null); setBuzzPreview(null); }}
                    className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Gradient picker */}
              <div className="flex gap-2 overflow-x-auto py-2">
                <span className="text-xs font-bold text-muted-foreground self-center mr-1">
                  BG:
                </span>
                {GRADIENTS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGradient(selectedGradient === g ? null : g)}
                    className={cn(
                      'w-8 h-8 rounded-full shrink-0 border-2',
                      g,
                      selectedGradient === g
                        ? 'border-primary ring-2 ring-primary/30'
                        : 'border-transparent'
                    )}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border">
                <label className="cursor-pointer flex items-center gap-2 text-sm font-bold text-primary bg-primary/10 px-4 py-2 rounded-xl hover:bg-primary/20 transition-colors">
                  <ImageIcon className="h-4 w-4" /> Image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setBuzzImage(f);
                        setBuzzPreview(URL.createObjectURL(f));
                        setSelectedGradient(null);
                      }
                    }}
                  />
                </label>

                <button
                  type="submit"
                  disabled={
                    postingBuzz || (!buzzContent.trim() && !buzzImage && !selectedGradient)
                  }
                  className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50 active:scale-95 transition-transform"
                >
                  {postingBuzz ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}{' '}
                  Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COMMENTS MODAL */}
      {activePostId && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:p-4 animate-in fade-in"
          onClick={() => setActivePostId(null)}
        >
          <div
            className="w-full sm:max-w-md h-[80vh] bg-background sm:rounded-3xl rounded-t-3xl flex flex-col animate-in slide-in-from-bottom-full duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 p-4 border-b border-border flex justify-between items-center bg-card sm:rounded-t-3xl">
              <h3 className="font-bold text-lg">Comments</h3>
              <button
                onClick={() => setActivePostId(null)}
                className="p-2 rounded-full bg-secondary active:scale-90 transition-transform"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {comments.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-10">
                  No comments yet. Be the first!
                </p>
              ) : (
                comments.map((c) => {
                  const cProfile = Array.isArray(c.users?.seller_profiles)
                    ? c.users.seller_profiles[0]
                    : c.users?.seller_profiles;
                  const cName = cProfile?.business_name || c.users?.name;
                  const isImg = c.content?.startsWith('http');

                  return (
                    <div key={c.id} className="flex gap-3">
                      <div className="relative h-8 w-8 shrink-0 rounded-full bg-secondary overflow-hidden border border-border">
                        {cProfile?.logo_url ? (
                          <Image src={cProfile.logo_url} alt="User" fill className="object-cover" />
                        ) : (
                          <span className="text-xs font-bold flex items-center justify-center h-full">
                            {cName?.charAt(0)}
                          </span>
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="bg-secondary/50 rounded-2xl rounded-tl-sm px-3 py-2">
                          <p className="font-bold text-[13px] text-foreground mb-0.5">
                            {cName}
                          </p>
                          {isImg ? (
                            <div className="relative w-32 h-32 rounded-lg overflow-hidden mt-1">
                              <Image src={c.content} alt="Pic" fill className="object-cover" />
                            </div>
                          ) : (
                            <p className="text-sm text-foreground">{c.content}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-4 mt-1 ml-1 text-[10px] text-muted-foreground">
                          <span>{formatDate(c.created_at)}</span>
                          <button
                            onClick={() => setReplyTo(c)}
                            className="font-bold hover:text-foreground"
                          >
                            Reply
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="shrink-0 p-3 border-t border-border bg-card pb-safe">
              {replyTo && (
                <div className="flex justify-between items-center text-xs text-muted-foreground mb-2 px-2">
                  Replying to{' '}
                  <span className="font-bold text-foreground">
                    {replyTo.users?.name}
                  </span>
                  <button onClick={() => setReplyTo(null)}>
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
              {commentPreview && (
                <div className="relative w-16 h-16 rounded-lg overflow-hidden mb-2 border border-border">
                  <Image src={commentPreview} alt="Upload" fill className="object-cover" />
                  <button
                    onClick={() => { setCommentImage(null); setCommentPreview(null); }}
                    className="absolute top-0 right-0 bg-black/60 p-1 rounded-bl-lg text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
              <form onSubmit={submitComment} className="flex items-center gap-2">
                <label className="p-2.5 rounded-full text-muted-foreground hover:text-primary transition-colors cursor-pointer bg-secondary">
                  <ImageIcon className="h-5 w-5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setCommentImage(f);
                        setCommentPreview(URL.createObjectURL(f));
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add a comment..."
                  className="flex-1 bg-secondary border border-border rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50"
                />
                <button
                  type="submit"
                  disabled={(!commentText.trim() && !commentImage) || submittingComment}
                  className="p-2.5 rounded-full bg-primary text-primary-foreground disabled:opacity-50 active:scale-90 transition-transform"
                >
                  {submittingComment ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}