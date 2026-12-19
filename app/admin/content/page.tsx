'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import {
  Tag, Loader2, Plus, Edit2, Trash2, Save, X, CheckCircle2,
  XCircle, AlertCircle, ArrowUp, ArrowDown, RefreshCw, Sparkles,
} from 'lucide-react';

const DEFAULT_CATEGORIES = [
  'Fashion', 'Electronics', 'Gadgets', 'Home', 'Services', 'Gigs',
  'Vehicles', 'Transport', 'Food', 'Beauty', 'Health', 'Tutorials', 'Others',
];

function slugify(name: string) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function AdminContentPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('');

  useEffect(() => { fetchCategories(); }, []);

  async function fetchCategories() {
    setLoading(true);
    setError(null);
    const supabase = createBrowserSupabase();
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) {
      setError(`Could not load categories: ${error.message}`);
      setCategories([]);
    } else {
      setCategories((data || []) as any[]);
    }
    setLoading(false);
  }

  async function seedDefaults() {
    if (!confirm(`Load ${DEFAULT_CATEGORIES.length} default PrimeMart categories? Existing ones are untouched.`)) return;
    setSeeding(true);
    setError(null);
    const supabase = createBrowserSupabase();

    const { data: existing } = await supabase.from('categories').select('slug');
    const existingSlugs = new Set((existing || []).map((c: any) => c.slug));

    const toInsert = DEFAULT_CATEGORIES
      .map((name, i) => ({ name, slug: slugify(name), icon: null, active: true, sort_order: i }))
      .filter((c) => !existingSlugs.has(c.slug));

    if (toInsert.length === 0) {
      alert('All default categories already exist.');
      setSeeding(false);
      return;
    }

    const { error } = await supabase.from('categories').insert(toInsert);
    if (error) {
      setError(`Seed failed: ${error.message}`);
    } else {
      await fetchCategories();
    }
    setSeeding(false);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    setError(null);
    const supabase = createBrowserSupabase();

    const name = newName.trim();
    const nextOrder = categories.length > 0
      ? Math.max(...categories.map((c: any) => c.sort_order || 0)) + 1
      : 0;

    const { data, error } = await supabase
      .from('categories')
      .insert({ name, slug: slugify(name), icon: newIcon.trim() || null, active: true, sort_order: nextOrder })
      .select()
      .single();

    if (error) {
      setError(`Could not add category: ${error.message}`);
    } else if (data) {
      setCategories([...categories, data]);
      setNewName(''); setNewIcon('');
    }
    setAdding(false);
  }

  function startEdit(c: any) {
    setEditingId(c.id);
    setEditName(c.name || '');
    setEditIcon(c.icon || '');
  }
  function cancelEdit() { setEditingId(null); setEditName(''); setEditIcon(''); }

  async function saveEdit(id: string) {
    if (!editName.trim()) return;
    setActionId(id); setError(null);
    const supabase = createBrowserSupabase();
    const { error } = await supabase
      .from('categories')
      .update({ name: editName.trim(), slug: slugify(editName.trim()), icon: editIcon.trim() || null })
      .eq('id', id);
    if (error) {
      setError(`Save failed: ${error.message}`);
    } else {
      setCategories((prev) => prev.map((c) => c.id === id
        ? { ...c, name: editName.trim(), slug: slugify(editName.trim()), icon: editIcon.trim() || null }
        : c));
      cancelEdit();
    }
    setActionId(null);
  }

  async function toggleActive(id: string, current: boolean) {
    setActionId(id); setError(null);
    const supabase = createBrowserSupabase();
    const { error } = await supabase.from('categories').update({ active: !current }).eq('id', id);
    if (error) {
      setError(`Toggle failed: ${error.message}`);
    } else {
      setCategories((prev) => prev.map((c) => c.id === id ? { ...c, active: !current } : c));
    }
    setActionId(null);
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete category "${name}"? Existing listings using this category will keep their current label.`)) return;
    setActionId(id); setError(null);
    const supabase = createBrowserSupabase();
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) {
      setError(`Delete failed: ${error.message}`);
    } else {
      setCategories((prev) => prev.filter((c) => c.id !== id));
    }
    setActionId(null);
  }

  async function reorder(c: any, direction: 'up' | 'down') {
    const idx = categories.findIndex((x) => x.id === c.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= categories.length) return;

    const neighbor = categories[swapIdx];
    const aOrder = c.sort_order || 0;
    const bOrder = neighbor.sort_order || 0;

    setActionId(c.id);
    const supabase = createBrowserSupabase();
    await Promise.all([
      supabase.from('categories').update({ sort_order: bOrder }).eq('id', c.id),
      supabase.from('categories').update({ sort_order: aOrder }).eq('id', neighbor.id),
    ]);

    setCategories((prev) => {
      const copy = [...prev];
      copy[idx] = { ...neighbor, sort_order: aOrder };
      copy[swapIdx] = { ...c, sort_order: bOrder };
      return copy.sort((x, y) => (x.sort_order || 0) - (y.sort_order || 0));
    });
    setActionId(null);
  }

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Tag className="h-6 w-6 text-primary" /> Content & Categories
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage the categories that sellers and freelancers pick when listing.
          </p>
        </div>
        <button
          onClick={fetchCategories}
          className="flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-bold text-foreground hover:bg-secondary transition-colors w-fit"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-500/10 p-4 text-red-500 border border-red-500/20">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-bold">Something went wrong</p>
            <p className="text-xs font-mono mt-1 whitespace-pre-wrap break-words">{error}</p>
          </div>
        </div>
      )}

      {/* Add */}
      <div className="glass-card rounded-2xl p-6">
        <h2 className="text-lg font-bold text-foreground mb-4">Add New Category</h2>
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Category name (e.g. Sports)"
            className="flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary"
            disabled={adding}
          />
          <input
            type="text"
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            placeholder="Emoji / icon (optional)"
            className="sm:w-40 rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:border-primary"
            disabled={adding}
          />
          <button
            type="submit"
            disabled={adding || !newName.trim()}
            className="flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add
          </button>
        </form>
      </div>

      {/* List */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4 border-b border-border pb-3">
          <h2 className="text-lg font-bold text-foreground">All Categories</h2>
          <span className="text-xs font-medium bg-primary/10 text-primary px-3 py-1 rounded-full">
            {categories.length} total · {categories.filter((c) => c.active).length} active
          </span>
        </div>

        {categories.length === 0 ? (
          <div className="text-center py-12">
            <Tag className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-base font-bold text-foreground mb-1">No categories yet</p>
            <p className="text-sm text-muted-foreground mb-5">
              Add categories above, or load PrimeMart&apos;s starter set.
            </p>
            <button
              onClick={seedDefaults}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Load Default Categories ({DEFAULT_CATEGORIES.length})
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {categories.map((c, idx) => {
              const isEditing = editingId === c.id;
              const isBusy = actionId === c.id;

              return (
                <div
                  key={c.id}
                  className={`flex items-center gap-2 rounded-xl border p-3 transition-colors ${
                    c.active ? 'border-border bg-background' : 'border-border/50 bg-secondary/30 opacity-70'
                  }`}
                >
                  {/* Reorder */}
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      onClick={() => reorder(c, 'up')}
                      disabled={idx === 0 || isBusy}
                      className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-20 transition-colors"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => reorder(c, 'down')}
                      disabled={idx === categories.length - 1 || isBusy}
                      className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-20 transition-colors"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm">
                    {c.icon || (
                      <CheckCircle2 className={`h-4 w-4 ${c.active ? 'text-green-500' : 'text-muted-foreground'}`} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 rounded-lg border border-primary bg-background px-3 py-1.5 text-sm focus:outline-none"
                          autoFocus
                        />
                        <input
                          type="text"
                          value={editIcon}
                          onChange={(e) => setEditIcon(e.target.value)}
                          placeholder="Icon"
                          className="sm:w-24 rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                        />
                      </div>
                    ) : (
                      <>
                        <p className="font-semibold text-foreground text-sm truncate">{c.name}</p>
                        <p className="text-xs text-muted-foreground font-mono truncate">
                          {c.slug || c.id} · {c.active ? 'active' : 'hidden'}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isEditing ? (
                      <>
                        <button
                          onClick={() => saveEdit(c.id)}
                          disabled={isBusy || !editName.trim()}
                          className="rounded-lg bg-primary p-2 text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                          aria-label="Save"
                        >
                          {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-secondary transition-colors"
                          aria-label="Cancel"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => toggleActive(c.id, c.active)}
                          disabled={isBusy}
                          className={`rounded-lg p-2 transition-colors disabled:opacity-50 ${
                            c.active ? 'text-green-600 hover:bg-green-500/10' : 'text-muted-foreground hover:bg-secondary'
                          }`}
                          title={c.active ? 'Hide category' : 'Show category'}
                        >
                          {c.active ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={() => startEdit(c)}
                          disabled={isBusy}
                          className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors disabled:opacity-50"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c.id, c.name)}
                          disabled={isBusy}
                          className="rounded-lg p-2 text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                          title="Delete"
                        >
                          {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}