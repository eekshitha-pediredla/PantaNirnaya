import React, { useState } from 'react';
import { Calculator, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import ProfitBreakdownCard from '../components/ProfitBreakdownCard';

const INITIAL_OPTIONS = [
  {
    option_id: 'opt-a',
    buyer_name: 'Buyer A (Distant High Price)',
    buyer_name_te: 'బయ్యర్ A (దూరం - ఎక్కువ ధర)',
    buyer_type: 'rice_mill',
    price_per_quintal: 2450,
    distance_km: 35,
    transport_cost_override: 1500,
    loading_cost_total: 400,
    loading_included_in_transport: false,
    other_deductions_total: 500,
    transport_confirmed: false,
    verification_status: 'unverified',
  },
  {
    option_id: 'opt-b',
    buyer_name: 'Buyer B (Nearby Low Cost)',
    buyer_name_te: 'బయ్యర్ B (దగ్గర - తక్కువ ఖర్చు)',
    buyer_type: 'rice_mill',
    price_per_quintal: 2400,
    distance_km: 8,
    transport_cost_override: 500,
    loading_cost_total: 300,
    loading_included_in_transport: false,
    other_deductions_total: 200,
    transport_confirmed: true,
    verification_status: 'verified',
  },
];

export default function CalculatorPage() {
  const { lang, t } = useApp();
  const [quantity, setQuantity] = useState(30);
  const [moisture, setMoisture] = useState(16.5);
  const [options, setOptions] = useState(INITIAL_OPTIONS);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const updateOpt = (idx, field, val) => {
    setOptions((prev) => prev.map((o, i) => (i === idx ? { ...o, [field]: val } : o)));
  };

  const addOption = () => {
    setOptions((prev) => [
      ...prev,
      {
        option_id: `opt-${Date.now()}`,
        buyer_name: `Buyer ${String.fromCharCode(65 + prev.length)}`,
        buyer_name_te: `బయ్యర్ ${String.fromCharCode(65 + prev.length)}`,
        buyer_type: 'private_trader',
        price_per_quintal: 2350,
        distance_km: 5,
        transport_cost_override: 400,
        loading_cost_total: 250,
        loading_included_in_transport: false,
        other_deductions_total: 100,
        transport_confirmed: false,
        verification_status: 'unverified',
      },
    ]);
  };

  const handleCalculate = async (e) => {
    e?.preventDefault?.();
    setLoading(true);
    setError('');
    try {
      const payload = {
        quantity_quintals: Number(quantity),
        moisture_pct: moisture === '' ? null : Number(moisture),
        options: options.map((o) => ({
          ...o,
          price_per_quintal: Number(o.price_per_quintal),
          distance_km: Number(o.distance_km || 0),
          transport_cost_override:
            o.transport_cost_override === '' || o.transport_cost_override === null
              ? null
              : Number(o.transport_cost_override),
          loading_cost_total: Number(o.loading_cost_total || 0),
          other_deductions_total: Number(o.other_deductions_total || 0),
        })),
      };
      const res = await api.calculate(payload);
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
            {lang === 'te' ? 'నికర లాభం కాలిక్యులేటర్' : 'Deterministic Net Profit Calculator'}
          </h1>
          <p className="text-sm text-gray-600">
            {lang === 'te'
              ? 'ఫార్ములా: నికర ఆదాయం = (ధర × పరిమాణం) − (రవాణా + లోడింగ్ + తగ్గింపులు)'
              : 'Powered by Python calculation engine (zero LLM math) with double-count protection'}
          </p>
        </div>
        <button
          onClick={addOption}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-brand-light px-4 py-2.5 text-sm font-bold text-brand-dark hover:bg-brand-green hover:text-white"
        >
          <Plus className="h-4 w-4" />
          {lang === 'te' ? 'మరో ఆఫర్ జోడించండి' : 'Add Buyer Option'}
        </button>
      </div>

      <form onSubmit={handleCalculate} className="space-y-5">
        <div className="grid gap-4 rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-bold text-brand-dark">
              {lang === 'te' ? 'ధాన్యం పరిమాణం (క్వింటాళ్లు)' : 'Harvest Quantity (Quintals)'}
            </label>
            <input
              type="number"
              min="1"
              step="0.5"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="tap-target w-full rounded-2xl border border-gray-200 bg-brand-cream px-4 py-2.5 text-lg font-extrabold"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-bold text-brand-dark">
              {lang === 'te' ? 'తేమ శాతం (%) — FAQ పరిమితి 17%' : 'Moisture (%) — FAQ limit 17%'}
            </label>
            <input
              type="number"
              min="10"
              max="35"
              step="0.5"
              value={moisture}
              onChange={(e) => setMoisture(e.target.value)}
              className="tap-target w-full rounded-2xl border border-gray-200 bg-brand-cream px-4 py-2.5 text-lg font-extrabold"
            />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {options.map((opt, idx) => (
            <div
              key={opt.option_id}
              className="space-y-3 rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={opt.buyer_name}
                  onChange={(e) => updateOpt(idx, 'buyer_name', e.target.value)}
                  className="w-full rounded-xl bg-brand-cream px-3 py-2 text-base font-extrabold text-brand-dark"
                />
                {options.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-xl p-2 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="font-bold text-gray-700">
                  {t.quotedPrice} (₹)
                  <input
                    type="number"
                    value={opt.price_per_quintal}
                    onChange={(e) => updateOpt(idx, 'price_per_quintal', e.target.value)}
                    className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-bold"
                  />
                </label>
                <label className="font-bold text-gray-700">
                  {t.distance} ({t.km})
                  <input
                    type="number"
                    value={opt.distance_km}
                    onChange={(e) => updateOpt(idx, 'distance_km', e.target.value)}
                    className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-bold"
                  />
                </label>
                <label className="font-bold text-gray-700">
                  {t.transportCost} (₹ — blank = auto)
                  <input
                    type="number"
                    value={opt.transport_cost_override}
                    onChange={(e) => updateOpt(idx, 'transport_cost_override', e.target.value)}
                    placeholder="Auto estimate"
                    className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-bold"
                  />
                </label>
                <label className="font-bold text-gray-700">
                  {t.loadingCost} (₹)
                  <input
                    type="number"
                    value={opt.loading_cost_total}
                    onChange={(e) => updateOpt(idx, 'loading_cost_total', e.target.value)}
                    className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-bold"
                  />
                </label>
                <label className="col-span-2 font-bold text-gray-700">
                  {t.otherDeductions} (₹)
                  <input
                    type="number"
                    value={opt.other_deductions_total}
                    onChange={(e) => updateOpt(idx, 'other_deductions_total', e.target.value)}
                    className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-bold"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-bold text-brand-dark">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={opt.loading_included_in_transport}
                    onChange={(e) =>
                      updateOpt(idx, 'loading_included_in_transport', e.target.checked)
                    }
                    className="accent-brand-green"
                  />
                  {lang === 'te' ? 'లోడింగ్ రవాణాలో కలిసి ఉంది' : 'Loading included in transport'}
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={opt.transport_confirmed}
                    onChange={(e) => updateOpt(idx, 'transport_confirmed', e.target.checked)}
                    className="accent-brand-green"
                  />
                  {lang === 'te' ? 'రవాణా ధర నిర్ధారించబడింది' : 'Transport confirmed'}
                </label>
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-green py-4 text-base font-extrabold text-white shadow-lg transition hover:bg-brand-dark"
        >
          <Calculator className="h-5 w-5" />
          {loading
            ? t.processing
            : lang === 'te'
            ? 'ఖచ్చితమైన నికర ఆదాయం లెక్కించండి'
            : 'Calculate Estimated Net Return'}
        </button>
      </form>

      {result && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-brand-dark">
              {lang === 'te' ? 'లెక్కింపు ఫలితాలు' : 'Calculated Breakdown'}
            </h2>
            <span className="rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand-green">
              Engine: {result.engine}
            </span>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            {result.ranked_options.map((item) => (
              <ProfitBreakdownCard
                key={item.option_id}
                result={item}
                isRecommended={item.option_id === result.recommended?.option_id}
                isHighestQuoted={item.option_id === result.highest_quoted?.option_id}
                isLowestTransport={item.option_id === result.lowest_transport?.option_id}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
