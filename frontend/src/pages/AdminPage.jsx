import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatINR } from '../i18n/translations';
import { VerificationBadge } from '../components/DemoBadge';

export default function AdminPage() {
  const { lang, t } = useApp();
  const [overview, setOverview] = useState(null);
  const [offers, setOffers] = useState([]);
  const [msg, setMsg] = useState('');
  const [newOffer, setNewOffer] = useState({
    buyer_name: '',
    buyer_name_te: '',
    buyer_type: 'rice_mill',
    location: 'Mandapeta',
    district: 'East Godavari',
    price_per_quintal: 2420,
    distance_km: 10,
    transport_cost_total_override: 800,
    loading_cost_total: 300,
    other_deductions_total: 200,
    offer_valid_until: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    verification_status: 'unverified',
  });

  const refresh = () => {
    api.adminOverview().then(setOverview).catch(() => null);
    api.getOffers({ quantity: 30, includeExpired: true }).then((res) => setOffers(res.offers || [])).catch(() => null);
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleToggleVerify = async (offer) => {
    const next = offer.verification_status === 'verified' ? 'unverified' : 'verified';
    await api.updateOffer(offer.id, { verification_status: next });
    setMsg(`Updated ${offer.buyer_name} → ${next}`);
    refresh();
  };

  const handleDelete = async (offer) => {
    await api.deleteOffer(offer.id);
    setMsg(`Deleted ${offer.buyer_name}`);
    refresh();
  };

  const handleAddOffer = async (e) => {
    e.preventDefault();
    if (!newOffer.buyer_name.trim()) return;
    await api.createOffer({
      ...newOffer,
      buyer_name_te: newOffer.buyer_name_te || newOffer.buyer_name,
      price_per_quintal: Number(newOffer.price_per_quintal),
      distance_km: Number(newOffer.distance_km),
      transport_cost_total_override: Number(newOffer.transport_cost_total_override),
      loading_cost_total: Number(newOffer.loading_cost_total),
      other_deductions_total: Number(newOffer.other_deductions_total),
      source: 'Admin Dashboard Submission',
      source_type: 'user_submitted',
      is_demo: true,
    });
    setMsg('New buyer offer added.');
    setNewOffer((prev) => ({ ...prev, buyer_name: '', buyer_name_te: '' }));
    refresh();
  };

  const handleResetDemo = async () => {
    await api.resetDemoData();
    setMsg('All 10 collections reset to clean hackathon demo data.');
    refresh();
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
            {lang === 'te' ? 'అడ్మిన్ డ్యాష్‌బోర్డ్' : 'Admin & Data Verification Console'}
          </h1>
          <p className="text-sm text-gray-600">
            Manage buyer offers, verification status, expired offers, and Firestore/local demo collections.
          </p>
        </div>

        <button
          onClick={handleResetDemo}
          className="inline-flex items-center gap-2 rounded-2xl bg-brand-yellow px-4 py-2.5 text-sm font-extrabold text-brand-dark hover:bg-amber-300"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Demo Data
        </button>
      </div>

      {msg && (
        <div className="rounded-2xl bg-brand-light px-4 py-3 text-sm font-bold text-brand-dark">
          {msg}
        </div>
      )}

      {/* KPIs */}
      {overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-brand-green/15 bg-white p-4 shadow-card">
            <div className="text-xs font-bold text-gray-500">Database Mode</div>
            <div className="mt-1 flex items-center gap-2 text-lg font-extrabold text-brand-dark">
              <Database className="h-5 w-5 text-brand-green" />
              {overview.db_stats?.database_mode}
            </div>
          </div>
          <div className="rounded-2xl border border-brand-green/15 bg-white p-4 shadow-card">
            <div className="text-xs font-bold text-gray-500">Buyer Offers</div>
            <div className="mt-1 text-2xl font-extrabold text-brand-dark">
              {overview.total_offers}{' '}
              <span className="text-xs font-bold text-red-600">({overview.expired_offers} expired)</span>
            </div>
          </div>
          <div className="rounded-2xl border border-brand-green/15 bg-white p-4 shadow-card">
            <div className="text-xs font-bold text-gray-500">Unverified Offers</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-700">
              {overview.unverified_offers}
            </div>
          </div>
          <div className="rounded-2xl border border-brand-green/15 bg-white p-4 shadow-card">
            <div className="text-xs font-bold text-gray-500">Live Integrations</div>
            <div className="mt-1 text-xs font-bold text-gray-700">
              Gemini: {overview.gemini_enabled ? 'ON' : 'Demo Template'} • Bhashini:{' '}
              {overview.bhashini_enabled ? 'ON' : 'Browser Fallback'}
            </div>
          </div>
        </div>
      )}

      {/* Add Buyer Offer Form */}
      <form
        onSubmit={handleAddOffer}
        className="space-y-4 rounded-3xl border border-brand-green/15 bg-white p-6 shadow-card"
      >
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-dark">
          <Plus className="h-5 w-5 text-brand-green" />
          Submit / Add Buyer Offer
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            required
            placeholder="Buyer Name (English)"
            value={newOffer.buyer_name}
            onChange={(e) => setNewOffer((f) => ({ ...f, buyer_name: e.target.value }))}
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          />
          <input
            placeholder="Buyer Name (Telugu)"
            value={newOffer.buyer_name_te}
            onChange={(e) => setNewOffer((f) => ({ ...f, buyer_name_te: e.target.value }))}
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          />
          <select
            value={newOffer.district}
            onChange={(e) => setNewOffer((f) => ({ ...f, district: e.target.value }))}
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          >
            {t.districts.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Price / qtl"
            value={newOffer.price_per_quintal}
            onChange={(e) => setNewOffer((f) => ({ ...f, price_per_quintal: e.target.value }))}
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          />
          <input
            type="number"
            placeholder="Distance (km)"
            value={newOffer.distance_km}
            onChange={(e) => setNewOffer((f) => ({ ...f, distance_km: e.target.value }))}
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          />
          <input
            type="number"
            placeholder="Transport total (₹)"
            value={newOffer.transport_cost_total_override}
            onChange={(e) =>
              setNewOffer((f) => ({ ...f, transport_cost_total_override: e.target.value }))
            }
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          />
          <input
            type="number"
            placeholder="Loading total (₹)"
            value={newOffer.loading_cost_total}
            onChange={(e) => setNewOffer((f) => ({ ...f, loading_cost_total: e.target.value }))}
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          />
          <input
            type="number"
            placeholder="Other deductions (₹)"
            value={newOffer.other_deductions_total}
            onChange={(e) =>
              setNewOffer((f) => ({ ...f, other_deductions_total: e.target.value }))
            }
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          />
          <input
            type="date"
            value={newOffer.offer_valid_until}
            onChange={(e) => setNewOffer((f) => ({ ...f, offer_valid_until: e.target.value }))}
            className="rounded-xl border border-gray-200 bg-brand-cream px-3 py-2 text-sm font-semibold"
          />
        </div>
        <button
          type="submit"
          className="rounded-2xl bg-brand-green px-5 py-2.5 text-sm font-extrabold text-white hover:bg-brand-dark"
        >
          Add Offer
        </button>
      </form>

      {/* Offers Verification Table */}
      <div className="overflow-x-auto rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card">
        <h2 className="mb-3 text-lg font-extrabold text-brand-dark">Manage Buyer Offers</h2>
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
              <th className="py-2">Buyer</th>
              <th className="py-2">District</th>
              <th className="py-2">Price / qtl</th>
              <th className="py-2">Valid Until</th>
              <th className="py-2">Status</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {offers.map((o) => (
              <tr key={o.id} className="border-b border-gray-100">
                <td className="py-3 font-bold text-brand-dark">{o.buyer_name}</td>
                <td className="py-3 text-xs text-gray-600">{o.district}</td>
                <td className="py-3 font-extrabold">{formatINR(o.price_per_quintal)}</td>
                <td className="py-3 text-xs">{o.offer_valid_until}</td>
                <td className="py-3">
                  <VerificationBadge status={o.verification_status} isExpired={o.is_expired} />
                </td>
                <td className="py-3 text-right">
                  <div className="inline-flex gap-2">
                    <button
                      onClick={() => handleToggleVerify(o)}
                      className="inline-flex items-center gap-1 rounded-xl bg-brand-light px-2.5 py-1.5 text-xs font-bold text-brand-dark hover:bg-brand-green hover:text-white"
                    >
                      {o.verification_status === 'verified' ? (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {o.verification_status === 'verified' ? 'Unverify' : 'Verify'}
                    </button>
                    <button
                      onClick={() => handleDelete(o)}
                      className="rounded-xl bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
