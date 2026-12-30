import React from 'react';
import { AlertTriangle, Award, Truck } from 'lucide-react';
import { formatINR } from '../i18n/translations';
import { useApp } from '../context/AppContext';
import { VerificationBadge } from './DemoBadge';

export default function ProfitBreakdownCard({
  result,
  isRecommended = false,
  isHighestQuoted = false,
  isLowestTransport = false,
  onSelect,
}) {
  const { lang, t } = useApp();
  if (!result) return null;

  const certaintyLabel = (c) => {
    if (c === 'confirmed') return t.confirmedTag;
    if (c === 'missing') return t.missingTag;
    return t.estimatedTag;
  };

  return (
    <div
      onClick={() => onSelect?.(result)}
      className={`rounded-3xl border p-5 transition ${
        result.is_expired
          ? 'border-red-200 bg-red-50/40 opacity-85'
          : isRecommended
          ? 'border-2 border-brand-green bg-white shadow-soft ring-4 ring-brand-light'
          : 'border-brand-green/15 bg-white shadow-card hover:border-brand-green/40'
      } ${onSelect ? 'cursor-pointer' : ''}`}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {isRecommended && !result.is_expired && (
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-green px-3 py-1 text-xs font-extrabold text-white">
            <Award className="h-3.5 w-3.5" />
            {t.recommendedBadge}
          </span>
        )}
        {isHighestQuoted && !isRecommended && (
          <span className="rounded-full bg-brand-yellow/60 px-3 py-1 text-xs font-bold text-brand-dark">
            {t.highestQuotedBadge}
          </span>
        )}
        {isLowestTransport && !isRecommended && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">
            <Truck className="h-3.5 w-3.5" />
            {t.lowestTransportBadge}
          </span>
        )}
        <VerificationBadge status={result.verification_status} isExpired={result.is_expired} />
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-extrabold text-brand-dark">
            {lang === 'te' ? result.buyer_name_te || result.buyer_name : result.buyer_name}
          </h4>
          <p className="text-xs font-medium text-gray-600">
            {result.location} • {result.distance_km} {t.km}
          </p>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-bold uppercase text-gray-500">{t.netReturn}</div>
          <div
            className={`text-2xl font-extrabold ${
              isRecommended ? 'text-brand-green' : 'text-brand-dark'
            }`}
          >
            {formatINR(result.estimated_net_return)}
          </div>
          <div className="text-xs font-semibold text-gray-500">
            {formatINR(result.net_per_quintal)} / qtl net
          </div>
        </div>
      </div>

      {/* Transparent Calculation Breakdown */}
      <div className="mt-4 rounded-2xl bg-brand-cream p-3.5 text-sm">
        <div className="flex justify-between font-semibold text-brand-dark">
          <span>
            {t.grossValue} ({result.quantity_quintals} × {formatINR(result.price_per_quintal)})
          </span>
          <span>{formatINR(result.gross_selling_value)}</span>
        </div>

        <div className="mt-2 space-y-1.5 border-t border-brand-green/10 pt-2">
          {result.expense_breakdown?.map((item, i) => (
            <div key={i} className="flex items-center justify-between gap-2 text-xs text-gray-700">
              <div className="flex flex-wrap items-center gap-1.5">
                <span>− {lang === 'te' ? item.label_te : item.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    item.certainty === 'confirmed'
                      ? 'bg-brand-light text-brand-green'
                      : item.certainty === 'missing'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {certaintyLabel(item.certainty)}
                </span>
              </div>
              <span className="font-semibold text-red-700">{formatINR(item.amount)}</span>
            </div>
          ))}
        </div>

        <div className="mt-2 flex justify-between border-t border-brand-green/20 pt-2 text-sm font-extrabold text-brand-dark">
          <span>{t.totalExpenses}</span>
          <span className="text-red-700">− {formatINR(result.total_selling_expenses)}</span>
        </div>
      </div>

      {(lang === 'te' ? result.warnings_te : result.warnings)?.length > 0 && (
        <div className="mt-3 space-y-1">
          {(lang === 'te' ? result.warnings_te : result.warnings).map((w, idx) => (
            <div
              key={idx}
              className="flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {result.payment_terms && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <span>
            💳 {lang === 'te' ? result.payment_terms_te || result.payment_terms : result.payment_terms}
          </span>
          <span className="text-[11px] text-gray-400">{result.source}</span>
        </div>
      )}
    </div>
  );
}
