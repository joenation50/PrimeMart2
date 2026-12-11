'use client';

import { useState } from 'react';
import Link from 'next/link';
import { 
  PlusCircle, AlertCircle, Lock, Eye, MessageCircle, 
  TrendingUp, BarChart, Settings, Clock, FolderGit2, Briefcase 
} from 'lucide-react';
import type { User, Listing } from '@/types';
import { ListingRow } from './ListingRow';

export function DashboardView({ 
  user, 
  initialListings, 
  hideHeader = false 
}: { 
  user: User; 
  initialListings: Listing[]; 
  hideHeader?: boolean;
}) {
  const [listings] = useState(initialListings);

  const totalViews = listings.reduce((sum, l) => sum + (l.view_count || 0), 0);
  const totalClicks = listings.reduce((sum, l) => sum + (l.click_count || 0), 0);
  
  const isAdmin = user.role === 'admin';
  const isFreelancer = user.account_mode === 'freelancer';
  const isUnpaid = user.seller_status === 'unpaid';
  const isPending = user.seller_status === 'pending';
  const isLapsed = user.seller_status === 'lapsed';
  
  const isRestricted = !isAdmin && (isUnpaid || isPending || isLapsed);

  // Dynamic Limit based on mode
  const maxLimit = isFreelancer ? 10 : 20;
  const activeListingsCount = listings.filter(l => l.status === 'active').length;
  const isAtLimit = activeListingsCount >= maxLimit;

  const isAddListingDisabled = isRestricted || isAtLimit;

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute top-0 left-1/4 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 h-[500px] w-[500px] translate-x-1/2 rounded-full bg-blue-500/10 blur-[120px] pointer-events-none" />

      <div className="container relative z-10 mx-auto max-w-6xl px-4 py-8 animate-fade-in pb-32">
        
        {/* Header */}
        {!hideHeader && (
          <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h1 className="text-3xl font-bold text-foreground">{isFreelancer ? 'Freelancer Hub' : 'Dashboard'}</h1>
              <p className="text-muted-foreground">Welcome back, {user.name} {isAdmin && '(Admin)'}</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              {isFreelancer && (
                <Link 
                  href={isRestricted ? '#' : '/seller/portfolio'} 
                  className={`flex items-center justify-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-5 py-2.5 text-sm font-bold text-purple-500 transition-all ${
                    isRestricted ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'hover:bg-purple-500/20'
                  }`}
                >
                  <FolderGit2 className="h-4 w-4" /> Manage Portfolio
                </Link>
              )}

              <Link 
                href={isRestricted ? '#' : '/seller/analytics'} 
                className={`flex items-center justify-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-medium transition-all ${
                  isRestricted ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'hover:bg-secondary'
                }`}
              >
                <BarChart className="h-4 w-4" /> Analytics
              </Link>
              
              <Link 
                href={isRestricted ? '#' : '/seller/settings'} 
                className={`flex items-center justify-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-medium transition-all ${
                  isRestricted ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'hover:bg-secondary'
                }`}
              >
                <Settings className="h-4 w-4" /> Settings
              </Link>

              <Link 
                href={isAddListingDisabled ? (isRestricted ? '/seller/paywall' : '#') : '/seller/listings/new'} 
                className={`flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold transition-all ${
                  isAddListingDisabled
                    ? 'bg-muted text-muted-foreground cursor-not-allowed pointer-events-none' 
                    : isFreelancer 
                      ? 'bg-teal-500 text-white shadow-lg shadow-teal-500/20 hover:scale-105'
                      : 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:scale-105'
                }`}
              >
                {isAddListingDisabled ? <Lock className="h-4 w-4" /> : <PlusCircle className="h-4 w-4" />}
                {isUnpaid ? 'Pay to Publish' : isPending ? 'Pending Approval' : isLapsed ? 'Renew to Publish' : isAtLimit ? 'Limit Reached' : (isFreelancer ? 'Create Gig' : 'Add Listing')}
              </Link>
            </div>
          </div>
        )}

        {/* LIMIT REACHED BANNER */}
        {isAtLimit && !isRestricted && (
          <div className="mb-8 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-6 text-orange-500 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-lg font-semibold">
              <AlertCircle className="h-6 w-6" /> {isFreelancer ? 'Gig' : 'Listing'} Limit Reached ({maxLimit}/{maxLimit})
            </div>
            <p className="mt-2 text-sm opacity-90">
              You have reached the maximum of {maxLimit} active {isFreelancer ? 'gigs' : 'listings'}. To add a new item, please delete or mark an existing one as "Sold" first.
            </p>
          </div>
        )}

        {/* PENDING BANNER */}
        {isPending && (
          <div className="mb-8 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-amber-500 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-lg font-semibold">
              <Clock className="h-6 w-6" /> Account Pending Approval
            </div>
            <p className="mt-2 text-sm opacity-90">
              Your payment is currently being reviewed by our team. You cannot add {isFreelancer ? 'gigs' : 'listings'} or view analytics until your account is activated.
            </p>
            <Link href="/seller/paywall" className="mt-4 inline-flex items-center justify-center rounded-full bg-amber-500 px-6 py-2.5 text-sm font-medium text-white hover:bg-amber-600">
              View Payment Status
            </Link>
          </div>
        )}

        {/* UNPAID / LAPSED BANNER */}
        {(isUnpaid || isLapsed) && (
          <div className="mb-8 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-6 text-blue-500 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-lg font-semibold">
              <AlertCircle className="h-6 w-6" /> Account Inactive
            </div>
            <p className="mt-2 text-sm opacity-90">
              You need an active subscription to publish {isFreelancer ? 'gigs' : 'listings'} on PrimeMart.
            </p>
            <Link href="/seller/paywall" className="mt-4 inline-flex items-center justify-center rounded-full bg-blue-500 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-600">
              Pay Subscription
            </Link>
          </div>
        )}

        {/* Stats Cards */}
        <div className={`grid grid-cols-1 gap-4 sm:grid-cols-3 mb-8 ${isRestricted ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="glass-card rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <p className="text-sm font-medium text-muted-foreground">Active {isFreelancer ? 'Gigs' : 'Listings'}</p>
            <p className="mt-2 text-4xl font-bold text-foreground">{activeListingsCount}</p>
          </div>
          
          <div className="glass-card rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <p className="text-sm font-medium text-muted-foreground">Total Views</p>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="text-4xl font-bold text-foreground">{totalViews}</p>
              <Eye className="h-5 w-5 text-muted-foreground" />
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <p className="text-sm font-medium text-muted-foreground">WhatsApp Clicks</p>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="text-4xl font-bold text-primary">{totalClicks}</p>
              <MessageCircle className="h-5 w-5 text-primary" />
            </div>
          </div>
        </div>

        {/* Listings List */}
        <div className={`glass-card rounded-2xl overflow-hidden ${isRestricted ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="border-b border-border px-6 py-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              {isFreelancer ? <Briefcase className="h-5 w-5 text-teal-500" /> : <TrendingUp className="h-5 w-5 text-primary" />} 
              Your {isFreelancer ? 'Gigs' : 'Listings'}
            </h2>
          </div>
          
          {listings.length === 0 ? (
            <div className="py-16 text-center animate-fade-in">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-secondary">
                <PlusCircle className="h-8 w-8 text-muted-foreground" />
              </div>
              <p className="text-lg font-medium text-foreground">No {isFreelancer ? 'gigs' : 'listings'} yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {isUnpaid ? 'Pay your subscription to unlock publishing.' : isPending ? 'Wait for admin approval to publish.' : isLapsed ? 'Renew your subscription to publish.' : `Add your first ${isFreelancer ? 'gig' : 'item'} to start earning.`}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {listings.map((listing, index) => (
                <div key={listing.id} className="animate-slide-up" style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'both' }}>
                  <ListingRow listing={listing} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}