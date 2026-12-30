import React, { useEffect, useState } from 'react';
import { FileText, ShieldCheck, TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatINR } from '../i18n/translations';
import { DemoDataPill } from '../components/DemoBadge';

export default function MarketPricesPage() {
  const { lang, t, farmer } = useApp();
  const [district, setDistrict] = useState(farmer?.district || 'East Godavari');
  const [market, setMarket] = useState(null);
  const [rules, setRules] = useState([]);

  useEffect(() => {
    api.getMarketPrices(district).then(setMarket).catch(() => null);
    api.getRules('moisture faq eligibility').then((r) => setRules(r.rules || [])).catch(() => null);
  }, [district]);

  const mspVal = market?.msp_reference?.msp_per_quintal || 2320;
  const chartSeries = (market?.price_series || []).map((row) => ({
    date: row.date.slice(5),
    mandi: row.mandi_name,
    modal: row.modal_price,
    max: row.max_price,
    min: row.min_price,
  }));

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
            {lang === 'te' ? 'మార్కెట్ ధరలు & MSP సమాచారం' : 'Market Prices & MSP Reference'}
          </h1>
          <p className="text-sm text-gray-600">
            {market?.source_notice}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="rounded-xl border border-brand-green/25 bg-white px-3 py-2 text-sm font-bold text-brand-dark"
          >
            {t.districts.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
          <DemoDataPill />
        </div>
      </div>

      {/* MSP Reference Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(market?.all_msp || []).map((rec) => (
          <div
            key={rec.id}
            className="rounded-3xl border border-blue-200 bg-blue-50/70 p-5 shadow-card"
          >
            <div className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              {rec.grade} MSP Ref
            </div>
            <div className="mt-2 text-3xl font-extrabold text-blue-950">
              {formatINR(rec.msp_per_quintal)}
              <span className="text-xs font-semibold text-blue-800"> / qtl</span>
            </div>
            <div className="mt-1 text-xs font-medium text-blue-900/80">{rec.season}</div>
            <div className="mt-2 text-[11px] text-blue-800/70">
              Date: {rec.notification_date}
            </div>
          </div>
        ))}

        <div className="rounded-3xl border border-brand-green/20 bg-brand-light p-5 shadow-card">
          <div className="inline-flex items-center gap-1 text-xs font-bold text-brand-green">
            <TrendingUp className="h-4 w-4" />
            {lang === 'te' ? 'సగటు మార్కెట్ ధర' : 'Avg Mandi Modal'}
          </div>
          <div className="mt-2 text-3xl font-extrabold text-brand-dark">
            {formatINR(market?.modal_avg || 0)}
          </div>
          <div className="mt-1 text-xs font-bold text-brand-green">
            vs MSP: {(market?.spread_vs_msp || 0) >= 0 ? '+' : ''}
            {formatINR(market?.spread_vs_msp || 0)} / qtl
          </div>
        </div>

        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 shadow-card">
          <div className="text-xs font-bold text-amber-800">
            {lang === 'te' ? 'గరిష్ట మార్కెట్ ధర' : 'Max Observed Rate'}
          </div>
          <div className="mt-2 text-3xl font-extrabold text-amber-950">
            {formatINR(market?.max_observed || 0)}
          </div>
          <div className="mt-1 text-xs font-semibold text-amber-800">
            Trend: {(market?.trend || 'stable').toUpperCase()}
          </div>
        </div>
      </div>

      {/* Market Trend vs MSP Chart */}
      <div className="rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card">
        <h3 className="mb-4 text-base font-extrabold text-brand-dark">
          {lang === 'te'
            ? 'మండి ధరల ధోరణి vs MSP సూచన రేఖ'
            : 'Mandi Price Series vs MSP Reference Line'}
        </h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5EFE9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis domain={[2200, 2500]} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(val) => formatINR(val)} />
              <ReferenceLine
                y={mspVal}
                stroke="#1D4ED8"
                strokeDasharray="6 4"
                label={{ value: `MSP ₹${mspVal}`, position: 'insideTopRight', fill: '#1D4ED8', fontSize: 11 }}
              />
              <Line
                type="monotone"
                dataKey="max"
                name="Max Price"
                stroke="#D97706"
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="modal"
                name="Modal Price"
                stroke="#237A45"
                strokeWidth={3}
              />
              <Line
                type="monotone"
                dataKey="min"
                name="Min Price"
                stroke="#6B7280"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Official Quality & Procurement Rules (RAG Knowledge Base) */}
      <section className="rounded-3xl border border-brand-green/15 bg-white p-6 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <FileText className="h-5 w-5 text-brand-green" />
          <h2 className="text-lg font-extrabold text-brand-dark">
            {lang === 'te'
              ? 'నాణ్యత, తేమ & RBK అర్హత నియమాలు (RAG ఆధారం)'
              : 'Paddy Quality, Moisture & Eligibility Rules (RAG Knowledge Base)'}
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {rules.map((r) => (
            <div key={r.id} className="rounded-2xl bg-brand-cream p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-brand-dark">
                  {lang === 'te' ? r.title_te || r.title : r.title}
                </h4>
                {r.threshold_value && (
                  <span className="rounded-full bg-brand-light px-2.5 py-0.5 text-[11px] font-bold text-brand-green">
                    {r.threshold_value}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-gray-700">
                {lang === 'te' ? r.summary_te || r.summary : r.summary}
              </p>
              <div className="mt-2 text-[11px] text-gray-500">Source: {r.source}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
