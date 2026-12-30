import React, { useEffect, useState } from 'react';
import { History, Save, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatINR } from '../i18n/translations';

export default function ProfilePage() {
  const { lang, t, farmer, setFarmer } = useApp();
  const [form, setForm] = useState({
    name: farmer?.name || '',
    village: farmer?.village || '',
    district: farmer?.district || 'East Godavari',
    preferred_language: farmer?.preferred_language || 'te',
    crop_type: farmer?.crop_type || 'Paddy',
    variety: farmer?.variety || 'BPT-5204 (Sona Masoori)',
    quantity_quintals: farmer?.quantity_quintals || 30,
    mobile: farmer?.mobile || '',
  });
  const [savedMsg, setSavedMsg] = useState('');
  const [history, setHistory] = useState([]);

  useEffect(() => {
    api
      .getRecommendations()
      .then((recs) => setHistory(recs || []))
      .catch(() => null);
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSavedMsg('');
    const updatedLocal = { ...farmer, ...form, quantity_quintals: Number(form.quantity_quintals) };
    setFarmer(updatedLocal);
    try {
      if (farmer?.id) {
        const res = await api.updateFarmer(farmer.id, {
          ...form,
          quantity_quintals: Number(form.quantity_quintals),
        });
        setFarmer(res);
      }
      setSavedMsg(lang === 'te' ? 'ప్రొఫైల్ సేవ్ చేయబడింది!' : 'Profile updated!');
    } catch {
      setSavedMsg(lang === 'te' ? 'స్థానికంగా సేవ్ చేయబడింది.' : 'Saved locally.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-green text-white">
          <User className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">
            {lang === 'te' ? 'రైతు & పంట ప్రొఫైల్' : 'Crop & Farmer Profile'}
          </h1>
          <p className="text-sm text-gray-600">
            {lang === 'te' ? 'మీ పంట వివరాలు & గత సిఫార్సులు' : 'Manage crop details and past recommendations'}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="grid gap-4 rounded-3xl border border-brand-green/15 bg-white p-6 shadow-card sm:grid-cols-2"
      >
        <label className="text-xs font-bold text-gray-700">
          {lang === 'te' ? 'పేరు' : 'Name'}
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3.5 py-2.5 text-sm font-bold"
          />
        </label>
        <label className="text-xs font-bold text-gray-700">
          {lang === 'te' ? 'గ్రామం' : 'Village'}
          <input
            type="text"
            value={form.village}
            onChange={(e) => setForm((f) => ({ ...f, village: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3.5 py-2.5 text-sm font-bold"
          />
        </label>
        <label className="text-xs font-bold text-gray-700">
          {lang === 'te' ? 'జిల్లా' : 'District'}
          <select
            value={form.district}
            onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3.5 py-2.5 text-sm font-bold"
          >
            {t.districts.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold text-gray-700">
          {lang === 'te' ? 'ధాన్యం పరిమాణం (క్వింటాళ్లు)' : 'Harvest Quantity (Quintals)'}
          <input
            type="number"
            min="1"
            value={form.quantity_quintals}
            onChange={(e) => setForm((f) => ({ ...f, quantity_quintals: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3.5 py-2.5 text-sm font-bold"
          />
        </label>
        <label className="text-xs font-bold text-gray-700">
          {lang === 'te' ? 'వంగడం రకం' : 'Paddy Variety'}
          <input
            type="text"
            value={form.variety}
            onChange={(e) => setForm((f) => ({ ...f, variety: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3.5 py-2.5 text-sm font-bold"
          />
        </label>
        <label className="text-xs font-bold text-gray-700">
          {lang === 'te' ? 'మొబైల్' : 'Mobile'}
          <input
            type="tel"
            value={form.mobile}
            onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-gray-200 bg-brand-cream px-3.5 py-2.5 text-sm font-bold"
          />
        </label>

        <div className="flex items-center gap-3 pt-2 sm:col-span-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-2xl bg-brand-green px-6 py-3 text-sm font-extrabold text-white hover:bg-brand-dark"
          >
            <Save className="h-4 w-4" />
            {lang === 'te' ? 'మార్పులను సేవ్ చేయండి' : 'Save Changes'}
          </button>
          {savedMsg && <span className="text-sm font-bold text-brand-green">{savedMsg}</span>}
        </div>
      </form>

      {/* Saved Recommendations History */}
      <section className="rounded-3xl border border-brand-green/15 bg-white p-6 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <History className="h-5 w-5 text-brand-green" />
          <h2 className="text-lg font-extrabold text-brand-dark">
            {lang === 'te' ? 'ఇటీవలి సిఫార్సులు' : 'Recent Saved Recommendations'}
          </h2>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-gray-500">
            {lang === 'te'
              ? 'ఇంకా సిఫార్సులు లేవు. వాయిస్ AI పేజీలో ఒక ప్రశ్న అడగండి.'
              : 'No recommendations yet. Ask a question in the Voice AI Assistant.'}
          </p>
        ) : (
          <div className="space-y-3">
            {history.slice(0, 6).map((item) => (
              <div key={item.id} className="rounded-2xl bg-brand-cream p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-extrabold text-brand-dark">
                    {item.recommended_buyer_name || 'N/A'} ({item.quantity_quintals} qtl)
                  </div>
                  <div className="text-base font-extrabold text-brand-green">
                    {formatINR(item.estimated_net_return)}
                  </div>
                </div>
                <p className="mt-1 text-xs text-gray-600">
                  {lang === 'te' ? item.explanation_te : item.explanation_en}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
