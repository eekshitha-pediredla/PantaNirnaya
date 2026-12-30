import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  Calculator,
  MapPin,
  Mic,
  Scale,
  Sprout,
  Truck,
  User,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatINR } from '../i18n/translations';
import AudioPlayButton from '../components/AudioPlayButton';
import { DemoDataPill } from '../components/DemoBadge';

export default function DashboardPage() {
  const { lang, t, farmer, navigate, assistedMode } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .getOffers({
        district: farmer?.district || 'East Godavari',
        quantity: farmer?.quantity_quintals || 30,
      })
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [farmer?.district, farmer?.quantity_quintals]);

  const rec = data?.recommended;
  const highestQuoted = data?.highest_quoted;
  const lowestTransport = data?.lowest_transport;

  const chartData = (data?.offers || [])
    .filter((o) => !o.is_expired && o.calculation)
    .map((o) => ({
      name: (lang === 'te' ? o.buyer_name_te : o.buyer_name).split('(')[0].slice(0, 18),
      gross: o.calculation.gross_selling_value,
      net: o.calculation.estimated_net_return,
      expenses: o.calculation.total_selling_expenses,
    }));

  const summaryAudio = rec
    ? lang === 'te'
      ? `నమస్కారం ${farmer?.name || ''}. మీ ${farmer?.quantity_quintals || 30} క్వింటాళ్ల ధాన్యానికి ${rec.buyer_name_te} ఉత్తమ ఎంపిక. రవాణా మరియు ఇతర ఖర్చులు పోనూ సుమారు ${Math.round(rec.estimated_net_return)} రూపాయల నికర ఆదాయం రావచ్చు.`
      : `Welcome ${farmer?.name || ''}. For ${farmer?.quantity_quintals || 30} quintals of paddy, ${rec.buyer_name} offers the best estimated net return of ${Math.round(rec.estimated_net_return)} rupees after all expenses.`
    : t.welcome;

  const actions = [
    {
      icon: Mic,
      title: lang === 'te' ? 'నా పంట ఎక్కడ అమ్మాలి?' : 'Where should I sell my crop?',
      sub: lang === 'te' ? 'తెలుగు వాయిస్ AI ని అడగండి' : 'Ask the Telugu Voice AI',
      path: '/assistant',
      primary: true,
    },
    {
      icon: Scale,
      title: lang === 'te' ? 'బయ్యర్ ధరలను పోల్చండి' : 'Compare buyer prices',
      sub: lang === 'te' ? 'ఖర్చులతో నికర ఆదాయం పోలిక' : 'Net profit after all deductions',
      path: '/compare',
    },
    {
      icon: MapPin,
      title: lang === 'te' ? 'సమీప కొనుగోలు కేంద్రాలు' : 'Find nearby procurement centres',
      sub: lang === 'te' ? 'RBK & మిల్లుల మ్యాప్' : 'RBK & mill locations on map',
      path: '/centres',
    },
    {
      icon: BarChart3,
      title: lang === 'te' ? 'ఈరోజు మార్కెట్ ధరలు' : "Check today's market prices",
      sub: lang === 'te' ? 'MSP vs మార్కెట్ ధరల ధోరణి' : 'MSP vs market price trends',
      path: '/market',
    },
    {
      icon: Calculator,
      title: lang === 'te' ? 'నికర లాభం కాలిక్యులేటర్' : 'Net Profit Calculator',
      sub: lang === 'te' ? 'సొంత ఆఫర్లను లెక్కించండి' : 'Enter custom buyer quotes',
      path: '/calculator',
    },
  ];

  return (
    <div className={`space-y-6 pb-20 ${assistedMode ? 'text-lg' : ''}`}>
      {/* Welcome Card */}
      <section className="rounded-3xl bg-gradient-to-br from-brand-dark to-brand-green p-6 text-white shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-brand-yellow">{t.welcome}</p>
            <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
              {farmer?.name || (lang === 'te' ? 'రైతు మిత్రమా' : 'Farmer Friend')}
            </h1>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1">
                <Sprout className="h-3.5 w-3.5 text-brand-yellow" />
                {farmer?.crop_type || 'Paddy'} • {farmer?.quantity_quintals || 30} {t.quintals}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1">
                <MapPin className="h-3.5 w-3.5 text-brand-yellow" />
                {farmer?.village ? `${farmer.village}, ` : ''}
                {farmer?.district || 'East Godavari'}
              </span>
              <button
                onClick={() => navigate('/profile')}
                className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 hover:bg-white/30"
              >
                <User className="h-3.5 w-3.5" />
                {t.nav.profile}
              </button>
            </div>
          </div>

          <AudioPlayButton text={summaryAudio} size="lg" />
        </div>
      </section>

      {/* Main Action Cards */}
      <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {actions.map((a, idx) => {
          const Icon = a.icon;
          return (
            <button
              key={idx}
              onClick={() => navigate(a.path)}
              className={`tap-target flex flex-col justify-between rounded-3xl p-4 text-left transition active:scale-95 ${
                a.primary
                  ? 'bg-brand-yellow text-brand-dark shadow-soft ring-2 ring-brand-amber/40 hover:bg-amber-300'
                  : 'border border-brand-green/15 bg-white text-brand-dark shadow-card hover:border-brand-green/40'
              }`}
            >
              <div
                className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl ${
                  a.primary ? 'bg-brand-dark text-white' : 'bg-brand-light text-brand-green'
                }`}
              >
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <div className="text-sm font-extrabold leading-snug">{a.title}</div>
                <div className="mt-1 text-xs opacity-75">{a.sub}</div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Error / Loading */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          Backend connection error: {error}
        </div>
      )}

      {loading && (
        <div className="rounded-3xl bg-white p-8 text-center text-sm font-bold text-brand-green shadow-card">
          {t.processing}
        </div>
      )}

      {/* Winning Recommendation Banner */}
      {!loading && rec && (
        <section className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-3xl border-2 border-brand-green bg-white p-6 shadow-soft lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-green px-3.5 py-1 text-xs font-extrabold text-white">
                <Award className="h-4 w-4" />
                {t.recommendedBadge}
              </span>
              <DemoDataPill />
            </div>

            <h2 className="text-xl font-extrabold text-brand-dark sm:text-2xl">
              {lang === 'te' ? rec.buyer_name_te || rec.buyer_name : rec.buyer_name}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {rec.location} • {rec.distance_km} {t.km}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-brand-cream p-3">
                <div className="text-[11px] font-bold text-gray-500">{t.quotedPrice}</div>
                <div className="text-lg font-extrabold text-brand-dark">
                  {formatINR(rec.price_per_quintal)}
                </div>
              </div>
              <div className="rounded-2xl bg-brand-cream p-3">
                <div className="text-[11px] font-bold text-gray-500">{t.transportCost}</div>
                <div className="text-lg font-extrabold text-amber-800">
                  {formatINR(rec.transport_cost)}
                </div>
              </div>
              <div className="rounded-2xl bg-brand-cream p-3">
                <div className="text-[11px] font-bold text-gray-500">{t.otherDeductions}</div>
                <div className="text-lg font-extrabold text-red-700">
                  {formatINR(rec.total_selling_expenses - rec.transport_cost)}
                </div>
              </div>
              <div className="rounded-2xl bg-brand-light p-3 ring-1 ring-brand-green/30">
                <div className="text-[11px] font-bold text-brand-green">{t.netReturn}</div>
                <div className="text-xl font-extrabold text-brand-green">
                  {formatINR(rec.estimated_net_return)}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/compare')}
                className="inline-flex items-center gap-2 rounded-2xl bg-brand-green px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark"
              >
                {lang === 'te' ? 'పూర్తి పోలిక చూడండి' : 'View Full Comparison'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <AudioPlayButton text={summaryAudio} size="md" />
            </div>
          </div>

          {/* 3-Card Contrast Strip */}
          <div className="grid gap-3 lg:col-span-5">
            {highestQuoted && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-xs font-extrabold uppercase text-amber-800">
                  {t.highestQuotedBadge}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-brand-dark">
                      {lang === 'te' ? highestQuoted.buyer_name_te : highestQuoted.buyer_name}
                    </div>
                    <div className="text-xs text-gray-600">
                      {formatINR(highestQuoted.price_per_quintal)}/qtl • {highestQuoted.distance_km} {t.km}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold text-gray-500">NET</div>
                    <div className="text-lg font-extrabold text-amber-900">
                      {formatINR(highestQuoted.estimated_net_return)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {lowestTransport && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-sky-800">
                  <Truck className="h-3.5 w-3.5" />
                  {t.lowestTransportBadge}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-brand-dark">
                      {lang === 'te' ? lowestTransport.buyer_name_te : lowestTransport.buyer_name}
                    </div>
                    <div className="text-xs text-gray-600">
                      {t.transportCost}: {formatINR(lowestTransport.transport_cost)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold text-gray-500">NET</div>
                    <div className="text-lg font-extrabold text-sky-900">
                      {formatINR(lowestTransport.estimated_net_return)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-2xl border-2 border-brand-green/40 bg-brand-light p-4">
              <div className="text-xs font-extrabold uppercase text-brand-green">
                {t.recommendedBadge}
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold text-brand-dark">
                    {lang === 'te' ? rec.buyer_name_te : rec.buyer_name}
                  </div>
                  <div className="text-xs text-gray-700">
                    {formatINR(rec.price_per_quintal)}/qtl • {rec.distance_km} {t.km}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-brand-green">NET</div>
                  <div className="text-xl font-extrabold text-brand-green">
                    {formatINR(rec.estimated_net_return)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Visual Comparison Chart */}
      {!loading && chartData.length > 0 && (
        <section className="rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card">
          <h3 className="mb-4 text-base font-extrabold text-brand-dark">
            {lang === 'te'
              ? 'మొత్తం విలువ vs అంచనా నికర ఆదాయం (₹)'
              : 'Gross Selling Value vs Estimated Net Return (₹)'}
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EFE9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-10} textAnchor="end" />
                <YAxis tick={{ fontSize: 11 }} domain={['dataMin - 4000', 'dataMax + 2000']} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Bar
                  dataKey="gross"
                  name={t.grossValue}
                  fill="#F4C95D"
                  radius={[8, 8, 0, 0]}
                />
                <Bar
                  dataKey="net"
                  name={t.netReturn}
                  fill="#237A45"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
}
