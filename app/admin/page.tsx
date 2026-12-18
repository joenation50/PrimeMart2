'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { 
  Loader2, CheckCircle2, XCircle, ExternalLink, AlertCircle, 
  RefreshCw, Check, X, CreditCard, Link2, ChevronRight,
} from 'lucide-react';
import Image from 'next/image';
import { approvePayment, rejectPayment } from './actions';
import { cn } from '@/lib/utils';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<'payments' | 'switches'>('payments');
  
  const [payments, setPayments] = useState<any[]>([]);
  const [switchRequests, setSwitchRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  async function fetchData() {
    setLoading(true);
    setErrorMsg('');
    const supabase = createBrowserSupabase();
    
    if (activeTab === 'payments') {
      const { data, error } = await supabase
        .from('payments')
        .select(`*, user:seller_id(name, email, seller_code)`)
        .eq('status', 'pending_review')
        .order('created_at', { ascending: true });

      if (error) setErrorMsg("Database Error: " + error.message);
      else setPayments(data || []);
    } 
    else if (activeTab === 'switches') {
      const { data, error } = await supabase
        .from('users')
        .select('id, name, email, account_mode, mode_switch_reason, created_at')
        .eq('mode_switch_status', 'pending');

      if (error) setErrorMsg("Database Error: " + error.message);
      else setSwitchRequests(data || []);
    }
    
    setLoading(false);
  }

  async function handleApprovePayment(paymentId: string, sellerId: string) {
    setActionLoading(paymentId);
    await approvePayment(paymentId, sellerId);
    setPayments(prev => prev.filter(p => p.id !== paymentId));
    setActionLoading(null);
  }

  async function handleRejectPayment(paymentId: string, sellerId: string) {
    setActionLoading(paymentId);
    await rejectPayment(paymentId, sellerId);
    setPayments(prev => prev.filter(p => p.id !== paymentId));
    setActionLoading(null);
  }

  async function handleApproveSwitch(userId: string, currentMode: string) {
    setActionLoading(userId);
    const supabase = createBrowserSupabase();
    const newMode = currentMode === 'store' ? 'freelancer' : 'store';
    
    await supabase.from('users').update({ 
      account_mode: newMode, 
      mode_switch_status: 'approved',
      mode_switch_reason: null 
    }).eq('id', userId);
    
    setSwitchRequests(prev => prev.filter(p => p.id !== userId));
    setActionLoading(null);
  }

  async function handleRejectSwitch(userId: string) {
    setActionLoading(userId);
    const supabase = createBrowserSupabase();
    await supabase.from('users').update({ mode_switch_status: 'none', mode_switch_reason: null }).eq('id', userId);
    setSwitchRequests(prev => prev.filter(p => p.id !== userId));
    setActionLoading(null);
  }

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
        <h1 className="text-2xl font-bold text-foreground">Admin Center</h1>
        
        <div className="flex bg-secondary p-1 rounded-xl w-fit">
          <button 
            onClick={() => setActiveTab('payments')}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all", activeTab === 'payments' ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
          >
            <CreditCard className="h-4 w-4" /> Payments
          </button>
          <button 
            onClick={() => setActiveTab('switches')}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all", activeTab === 'switches' ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
          >
            <RefreshCw className="h-4 w-4" /> Mode Switches
          </button>
        </div>
      </div>

      {/* QUICK ACTION: Password Reset Link */}
      <Link
        href="/admin/reset-link"
        className="mb-6 flex items-center justify-between rounded-2xl border border-border bg-card p-4 hover:border-primary/40 hover:bg-secondary/30 transition-all group"
      >
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Link2 className="h-5 w-5" />
          </div>
          <div>
            <p className="font-bold text-sm text-foreground">Generate Password Reset Link</p>
            <p className="text-xs text-muted-foreground">
              Send a one-time link the user opens to set a new password
            </p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
      </Link>
      
      {errorMsg && (
        <div className="mb-6 flex items-center gap-2 rounded-xl bg-red-500/10 p-4 text-red-500 border border-red-500/20">
          <AlertCircle className="h-5 w-5 shrink-0" /><p className="text-sm">{errorMsg}</p>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : activeTab === 'payments' ? (
        
        // --- PAYMENTS VIEW ---
        payments.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground">All caught up!</h2>
            <p className="text-muted-foreground mt-2">There are no pending payments to review.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {payments.map((payment) => (
              <div key={payment.id} className="glass-card rounded-2xl p-6 flex flex-col md:flex-row gap-6">
                <div className="relative h-48 w-full md:w-48 shrink-0 rounded-xl overflow-hidden bg-secondary border border-border">
                  <a href={payment.proof_url} target="_blank" rel="noreferrer" className="block w-full h-full relative group">
                    <Image src={payment.proof_url} alt="Proof" fill className="object-cover group-hover:scale-105 transition-transform" />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><ExternalLink className="h-6 w-6 text-white" /></div>
                  </a>
                </div>
                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-foreground">{payment.user?.name || 'Unknown User'}</h3>
                        <p className="text-sm text-muted-foreground">{payment.user?.email}</p>
                        <p className="text-xs font-mono text-muted-foreground mt-1">Code: {payment.user?.seller_code}</p>
                      </div>
                      <span className="rounded-full bg-amber-500/10 text-amber-500 px-3 py-1 text-xs font-bold uppercase">Pending</span>
                    </div>
                    <div className="mt-4 space-y-1 text-sm">
                      <p><span className="text-muted-foreground">Amount:</span> <span className="font-semibold text-primary">₦{payment.amount?.toLocaleString()}</span></p>
                      <p><span className="text-muted-foreground">Reference:</span> {payment.reference}</p>
                    </div>
                  </div>
                  <div className="mt-6 flex gap-3">
                    <button onClick={() => handleApprovePayment(payment.id, payment.seller_id)} disabled={actionLoading === payment.id} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                      {actionLoading === payment.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Approve
                    </button>
                    <button onClick={() => handleRejectPayment(payment.id, payment.seller_id)} disabled={actionLoading === payment.id} className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-red-500/20 text-red-500 hover:bg-red-500/10 py-2.5 text-sm font-semibold disabled:opacity-50">
                      {actionLoading === payment.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />} Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )

      ) : (
        
        // --- SWITCH REQUESTS VIEW ---
        switchRequests.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <RefreshCw className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h2 className="text-xl font-bold text-foreground">No pending requests</h2>
            <p className="text-muted-foreground mt-2">There are no mode switch requests from users.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {switchRequests.map((req) => (
              <div key={req.id} className="glass-card rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold">{req.name} ({req.email})</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Current Mode: <span className="uppercase font-bold">{req.account_mode}</span> | 
                    Requested Mode: <span className="text-primary font-bold uppercase">{req.account_mode === 'store' ? 'freelancer' : 'store'}</span>
                  </p>
                  {req.mode_switch_reason && (
                    <p className="text-xs text-muted-foreground mt-3 bg-secondary p-3 rounded-xl border border-border">" {req.mode_switch_reason} "</p>
                  )}
                </div>
                <div className="flex gap-2 shrink-0 w-full md:w-auto">
                  <button onClick={() => handleApproveSwitch(req.id, req.account_mode)} disabled={actionLoading === req.id} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-green-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-green-600 transition disabled:opacity-50">
                    {actionLoading === req.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Approve Switch
                  </button>
                  <button onClick={() => handleRejectSwitch(req.id)} disabled={actionLoading === req.id} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-red-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-red-600 transition disabled:opacity-50">
                    {actionLoading === req.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}