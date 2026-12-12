'use client';

import { COUNTRIES } from '@/lib/constants';
import type { SignupData } from './SignupFlow';
import { cn } from '@/lib/utils';
import { ShoppingBag, Store, Briefcase } from 'lucide-react';

export function Step1Country({
  data,
  updateData,
  onNext,
}: {
  data: SignupData;
  updateData: (d: Partial<SignupData>) => void;
  onNext: () => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Where are you located?</h2>
        <p className="text-sm text-muted-foreground">This helps us set your currency and delivery options.</p>
        <select
          value={data.country}
          onChange={(e) => updateData({ country: e.target.value })}
          className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-foreground"
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <h2 className="text-xl font-bold">What brings you to PrimeMart?</h2>
        <div className="mt-3 grid grid-cols-1 gap-3">
          <button
            onClick={() => updateData({ intent: 'browse' })}
            className={cn(
              'flex items-center gap-4 rounded-xl border p-4 transition hover:border-primary text-left',
              data.intent === 'browse' ? 'border-primary bg-primary/5' : 'border-border'
            )}
          >
            <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
              <ShoppingBag className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <span className="font-bold block text-foreground">I want to buy</span>
              <span className="text-xs text-muted-foreground">Browse products and services</span>
            </div>
          </button>
          
          <button
            onClick={() => updateData({ intent: 'sell', account_mode: 'store' })}
            className={cn(
              'flex items-center gap-4 rounded-xl border p-4 transition hover:border-primary text-left',
              data.intent === 'sell' && data.account_mode === 'store' ? 'border-primary bg-primary/5' : 'border-border'
            )}
          >
            <div className="h-10 w-10 rounded-full bg-orange-500/10 flex items-center justify-center shrink-0">
              <Store className="h-5 w-5 text-orange-500" />
            </div>
            <div>
              <span className="font-bold block text-foreground">I want to sell products</span>
              <span className="text-xs text-muted-foreground">Create a storefront for physical goods</span>
            </div>
          </button>

          <button
            onClick={() => updateData({ intent: 'sell', account_mode: 'freelancer' })}
            className={cn(
              'flex items-center gap-4 rounded-xl border p-4 transition hover:border-primary text-left',
              data.intent === 'sell' && data.account_mode === 'freelancer' ? 'border-primary bg-primary/5' : 'border-border'
            )}
          >
            <div className="h-10 w-10 rounded-full bg-teal-500/10 flex items-center justify-center shrink-0">
              <Briefcase className="h-5 w-5 text-teal-500" />
            </div>
            <div>
              <span className="font-bold block text-foreground">I want to offer services</span>
              <span className="text-xs text-muted-foreground">Build a portfolio and post gigs</span>
            </div>
          </button>
        </div>
      </div>

      <button
        onClick={onNext}
        disabled={!data.intent}
        className="w-full rounded-lg bg-primary py-3 font-bold text-primary-foreground disabled:opacity-50 transition-colors shadow-lg"
      >
        Continue
      </button>
    </div>
  );
}