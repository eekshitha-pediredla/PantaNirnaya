import React, { useEffect, useState } from 'react';
import { Clock, ExternalLink, MapPin, Phone, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import ProcurementMap from '../components/ProcurementMap';
import { DemoDataPill, VerificationBadge } from '../components/DemoBadge';

export default function CentresPage() {
  const { lang, t, farmer } = useApp();
  const [district, setDistrict] = useState(farmer?.district || 'East Godavari');
  const [centres, setCentres] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getCentres(district),
      api.getOffers({ district, quantity: farmer?.quantity_quintals || 30 }),
    ])
      .then(([cRes, oRes]) => {
        setCentres(cRes.centres || []);
        setOffers(oRes.offers || []);
      })
      .finally(() => setLoading(false));
  }, [district, farmer?.quantity_quintals]);

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
            {lang === 'te' ? 'సమీప కొనుగోలు కేంద్రాలు (RBK)' : 'Nearby Procurement Centres'}
          </h1>
          <p className="text-sm text-gray-600">
            {lang === 'te'
              ? 'రైతు భరోసా కేంద్రాలు మరియు ధాన్యం మిల్లుల మ్యాప్ & ఫోన్ నంబర్లు'
              : 'Map of RBKs, PACS centres, and rice mills — always call ahead to confirm slot & gunny bags'}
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

      {/* Interactive Leaflet Map */}
      <ProcurementMap centres={centres} offers={offers} height="380px" />

      {loading ? (
        <div className="rounded-3xl bg-white p-8 text-center text-sm font-bold text-brand-green shadow-card">
          {t.processing}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {centres.map((c) => {
            const statusColor =
              c.operating_status === 'open'
                ? 'bg-brand-light text-brand-green'
                : c.operating_status === 'limited'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-gray-100 text-gray-700';

            return (
              <div
                key={c.id}
                className="rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-0.5 text-xs font-extrabold uppercase ${statusColor}`}>
                    {c.operating_status}
                  </span>
                  <VerificationBadge status={c.verification_status} />
                </div>

                <h3 className="text-lg font-extrabold text-brand-dark">
                  {lang === 'te' ? c.name_te || c.name : c.name}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-600">
                  <MapPin className="h-3.5 w-3.5 text-brand-green" />
                  {c.address || `${c.village}, ${c.district}`}
                </p>

                <div className="mt-3 space-y-1.5 rounded-2xl bg-brand-cream p-3 text-xs text-gray-700">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-brand-green" />
                    <span>{c.operating_hours}</span>
                  </div>
                  <div>
                    <strong>{lang === 'te' ? 'సంచుల స్థితి: ' : 'Gunny Bags: '}</strong>
                    {c.gunny_bags_status}
                  </div>
                  <div>
                    <strong>{lang === 'te' ? 'తేమ మీటర్: ' : 'Moisture Meter: '}</strong>
                    {c.moisture_meter_available ? 'Yes' : 'Verify locally'}
                  </div>
                  {c.operating_status === 'unverified' && (
                    <div className="flex items-center gap-1 font-bold text-amber-800">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {lang === 'te'
                        ? 'బయలుదేరే ముందు ఫోన్‌లో నిర్ధారించుకోండి'
                        : 'Verify availability by phone before loading'}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {c.contact_phone ? (
                    <a
                      href={`tel:${c.contact_phone}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-light px-3.5 py-2 text-xs font-extrabold text-brand-green hover:bg-brand-green hover:text-white"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {c.contact_phone}
                    </a>
                  ) : (
                    <span className="text-xs text-gray-400">No phone listed</span>
                  )}

                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={`https://www.google.com/maps/search/?api=1&query=${c.latitude},${c.longitude}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-dark px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-green"
                  >
                    {lang === 'te' ? 'దారి చూడండి' : 'Directions'}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
