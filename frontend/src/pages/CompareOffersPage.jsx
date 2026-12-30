import React, { useEffect, useState } from 'react';
import { Filter } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatINR } from '../i18n/translations';
import ProfitBreakdownCard from '../components/ProfitBreakdownCard';
import { DemoDataPill } from '../components/DemoBadge';

export default function CompareOffersPage() {
  const { lang, t, farmer } = useApp();
  const [district, setDistrict] = useState(farmer?.district || 'East Godavari');
  const [quantity, setQuantity] = useState(farmer?.quantity_quintals || 30);
  const [moisture, setMoisture] = useState('16.5');
  const [includeExpired, setIncludeExpired] = useState(true);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getOffers({ district, quantity: Number(quantity) || 30, moisture, includeExpired })
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [district, quantity, moisture, includeExpired]);

  const offers = data?.offers || [];
  const recId = data?.recommended?.option_id;
  const highQuoteId = data?.highest_quoted?.option_id;
  const lowTransId = data?.lowest_transport?.option_id;

  const chartData = offers
    .filter((o) => !o.is_expired && o.calculation)
    .map((o) => ({
      name: (lang === 'te' ? o.buyer_name_te : o.buyer_name).split('(')[0].slice(0, 16),
      price: o.calculation.price_per_quintal,
      netPerQtl: o.calculation.net_per_quintal,
    }));

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
            {lang === 'te' ? 'బయ్యర్ ఆఫర్ల పోలిక' : 'Buyer Offer Comparison'}
          </h1>
          <p className="text-sm text-gray-600">
            {lang === 'te'
              ? 'రవాణా, లోడింగ్ మరియు తగ్గింపులు లెక్కించిన తర్వాత నిజమైన నికర ఆదాయం'
              : 'Compare real estimated net returns after transport, loading, and deductions'}
          </p>
        </div>
        <DemoDataPill />
      </div>

      {/* Controls */}
      <div className="grid gap-3 rounded-3xl border border-brand-green/15 bg-white p-4 shadow-card sm:grid-cols-4">
        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-bold text-gray-600">
            <Filter className="h-3.5 w-3.5" />
            {lang === 'te' ? 'జిల్లా' : 'District'}
          </label>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-bold"
          >
            {t.districts.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-600">
            {lang === 'te' ? 'పరిమాణం (క్వింటాళ్లు)' : 'Quantity (Quintals)'}
          </label>
          <input
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-bold"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-600">
            {lang === 'te' ? 'అంచనా తేమ %' : 'Estimated Moisture %'}
          </label>
          <input
            type="number"
            step="0.5"
            min="10"
            max="30"
            value={moisture}
            onChange={(e) => setMoisture(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-bold"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs font-bold text-brand-dark">
          <input
            type="checkbox"
            checked={includeExpired}
            onChange={(e) => setIncludeExpired(e.target.checked)}
            className="h-4 w-4 accent-brand-green"
          />
          {lang === 'te' ? 'గడువు ముగిసినవి కూడా చూపించు' : 'Show expired offers (flagged)'}
        </label>
      </div>

      {/* Quoted Price vs Net Price per Quintal Chart */}
      {chartData.length > 0 && (
        <div className="rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card">
          <h3 className="mb-3 text-base font-extrabold text-brand-dark">
            {lang === 'te'
              ? 'చెప్పిన ధర vs నికర ధర (క్వింటాల్‌కు ₹)'
              : 'Quoted Price vs Net Realised Price (₹ / quintal)'}
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EFE9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[2100, 2550]} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Legend />
                <Bar dataKey="price" name={t.quotedPrice} fill="#F4C95D" radius={[8, 8, 0, 0]} />
                <Bar
                  dataKey="netPerQtl"
                  name={lang === 'te' ? 'నికర ధర / క్వింటాల్' : 'Net / quintal'}
                  fill="#237A45"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white p-10 text-center text-sm font-bold text-brand-green shadow-card">
          {t.processing}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {offers
            .slice()
            .sort((a, b) => {
              if (a.is_expired !== b.is_expired) return a.is_expired ? 1 : -1;
              return (b.calculation?.estimated_net_return || 0) - (a.calculation?.estimated_net_return || 0);
            })
            .map((offer) => (
              <ProfitBreakdownCard
                key={offer.id}
                result={offer.calculation}
                isRecommended={offer.id === recId}
                isHighestQuoted={offer.id === highQuoteId}
                isLowestTransport={offer.id === lowTransId}
              />
            ))}
        </div>
      )}
    </div>
  );
}
