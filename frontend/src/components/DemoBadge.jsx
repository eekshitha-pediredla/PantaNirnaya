import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function VerificationBadge({ status, isExpired = false }) {
  const { t } = useApp();

  if (isExpired) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
        <AlertTriangle className="h-3.5 w-3.5" />
        {t.expiredBadge}
      </span>
    );
  }
  if (status === 'official') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
        <ShieldCheck className="h-3.5 w-3.5" />
        {t.officialBadge}
      </span>
    );
  }
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-bold text-brand-green">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {t.verifiedBadge}
      </span>
    );
  }
  if (status === 'demo') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
        {t.demoBadge}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
      <AlertTriangle className="h-3.5 w-3.5" />
      {t.unverifiedBadge}
    </span>
  );
}

export function DemoDataPill({ label }) {
  const { t } = useApp();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-brand-amber/40 bg-brand-yellow/25 px-2.5 py-0.5 text-[11px] font-bold text-brand-dark">
      {label || t.demoBadge}
    </span>
  );
}
