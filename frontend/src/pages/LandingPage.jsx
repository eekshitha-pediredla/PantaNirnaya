import React from 'react';
import {
  ArrowRight,
  Bot,
  Calculator,
  MapPin,
  Mic,
  Scale,
  ShieldCheck,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import AudioPlayButton from '../components/AudioPlayButton';
import { formatINR } from '../i18n/translations';

export default function LandingPage() {
  const { lang, t, navigate, setLatestRecommendation } = useApp();

  const introAudio =
    lang === 'te'
      ? 'నమస్కారం! రైతు లాభంకు స్వాగతం. మీ ధాన్యం ఎక్కడ అమ్మితే రవాణా మరియు తగ్గింపులు పోనూ ఎక్కువ నికర లాభం వస్తుందో నేను తెలుగులో చెప్తాను. మాట్లాడటానికి మైక్ బటన్ నొక్కండి.'
      : 'Welcome to RythuLabham! Tell me how many quintals of paddy you have, and I will compare buyer offers, transport, and deductions to show your best estimated net return.';

  return (
    <div className="space-y-12 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-dark via-brand-green to-[#2E8B57] p-6 text-white shadow-soft sm:p-10 lg:p-14">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold text-brand-yellow backdrop-blur">
              <Sprout className="h-4 w-4" />
              {lang === 'te'
                ? 'ఆంధ్రప్రదేశ్ వరి రైతుల కోసం AI నిర్ణయ సహాయ వేదిక'
                : 'AI Decision Support for Andhra Pradesh Paddy Farmers'}
            </span>

            <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">
              {t.brand}{' '}
              <span className="block text-xl font-semibold text-brand-yellow sm:text-2xl">
                {t.tagline}
              </span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-brand-light/95 sm:text-lg">
              {t.heroDesc}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => navigate('/assistant')}
                className="tap-target inline-flex items-center gap-2.5 rounded-2xl bg-brand-yellow px-6 py-3.5 text-base font-extrabold text-brand-dark shadow-lg transition hover:bg-amber-300 active:scale-95"
              >
                <Mic className="h-5 w-5" />
                {t.askNow}
              </button>

              <button
                onClick={() => navigate('/register')}
                className="tap-target inline-flex items-center gap-2 rounded-2xl bg-white/15 px-6 py-3.5 text-base font-bold text-white ring-1 ring-white/30 transition hover:bg-white/25"
              >
                {t.startFarmer}
                <ArrowRight className="h-4 w-4" />
              </button>

              <AudioPlayButton text={introAudio} size="lg" className="!bg-white !text-brand-dark" />
            </div>
          </div>

          {/* Visual Proof Card: Highest Price != Highest Profit */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-brand-cream p-5 text-brand-dark shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wide text-brand-green">
                  {lang === 'te' ? '30 క్వింటాళ్ల ఉదాహరణ' : '30 Quintals Live Example'}
                </span>
                <span className="rounded-full bg-brand-yellow/40 px-2.5 py-0.5 text-[11px] font-bold">
                  {t.demoBadge}
                </span>
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-800">
                    <span>{lang === 'te' ? 'దూరపు రైస్ మిల్ (46 కి.మీ)' : 'Distant Mill (46 km)'}</span>
                    <span>₹2,460/qtl</span>
                  </div>
                  <div className="mt-1 flex items-end justify-between">
                    <span className="text-xs text-gray-600">
                      {lang === 'te' ? 'ఖర్చులు: −₹5,250' : 'Expenses: −₹5,250'}
                    </span>
                    <span className="text-xl font-extrabold text-amber-900">
                      {formatINR(68550)}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-brand-green bg-brand-light p-3.5">
                  <div className="flex items-center justify-between text-xs font-bold text-brand-green">
                    <span>{lang === 'te' ? 'స్థానిక కో-ఆప్ మిల్ (6.5 కి.మీ) ✓' : 'Local Co-op Mill (6.5 km) ✓'}</span>
                    <span>₹2,410/qtl</span>
                  </div>
                  <div className="mt-1 flex items-end justify-between">
                    <span className="text-xs text-brand-dark/80">
                      {lang === 'te' ? 'ఖర్చులు: −₹1,300' : 'Expenses: −₹1,300'}
                    </span>
                    <span className="text-2xl font-extrabold text-brand-green">
                      {formatINR(71000)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-brand-dark px-3.5 py-2.5 text-center text-xs font-bold text-brand-yellow">
                {lang === 'te'
                  ? 'తక్కువ ధర ఉన్నా స్థానిక మిల్‌లో సుమారు ₹2,450 అదనపు నికర ఆదాయం!'
                  : 'Lower quoted price earns ~₹2,450 MORE net profit in hand!'}
              </div>

              <button
                onClick={() => {
                  setLatestRecommendation(null);
                  navigate('/assistant');
                }}
                className="mt-3 w-full rounded-xl bg-brand-green py-2.5 text-sm font-bold text-white transition hover:bg-brand-dark"
              >
                {t.tryDemo} →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Why RythuLabham / Core Pillars */}
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Mic,
            title: lang === 'te' ? 'తెలుగు వాయిస్-ఫస్ట్' : 'Telugu Voice-First',
            desc:
              lang === 'te'
                ? 'చదవడం రాని రైతులు కూడా మైక్ నొక్కి సులభంగా మాట్లాడి సమాధానం వినవచ్చు.'
                : 'Designed for farmers who prefer speaking and listening in simple Telugu.',
            path: '/assistant',
          },
          {
            icon: Bot,
            title: lang === 'te' ? '5 ప్రత్యేక AI ఏజెంట్లు' : '5 Specialized AI Agents',
            desc:
              lang === 'te'
                ? 'మార్కెట్/MSP, బయ్యర్లు, RBK కేంద్రాలు, నాణ్యత (RAG) మరియు సమన్వయకర్త.'
                : 'Market/MSP, Buyer Offers, Centres, Quality RAG, and Coordinator working together.',
            path: '/assistant',
          },
          {
            icon: Calculator,
            title: lang === 'te' ? 'ఖచ్చితమైన పైథాన్ లెక్కింపు' : 'Deterministic Profit Math',
            desc:
              lang === 'te'
                ? 'ఆర్థిక లెక్కింపులు LLM ద్వారా కాదు, ఖచ్చితమైన పైథాన్ ఇంజిన్ ద్వారా జరుగుతాయి.'
                : 'Zero LLM math — pure validated Python calculation with transparent breakdown.',
            path: '/calculator',
          },
          {
            icon: MapPin,
            title: lang === 'te' ? 'సమీప RBK కేంద్రాలు' : 'Nearby Procurement Centres',
            desc:
              lang === 'te'
                ? 'ఆంధ్రప్రదేశ్ మ్యాప్‌పై సమీప ప్రభుత్వ కేంద్రాలు మరియు మిల్లులను చూడండి.'
                : 'Interactive map with distance, hours, contact info, and status flags.',
            path: '/centres',
          },
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <button
              key={i}
              onClick={() => navigate(card.path)}
              className="rounded-3xl border border-brand-green/15 bg-white p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-brand-green/40"
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand-green">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-brand-dark">{card.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{card.desc}</p>
            </button>
          );
        })}
      </section>

      {/* Quick Navigation Strip */}
      <section className="rounded-3xl border border-brand-green/15 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-brand-green" />
            <div>
              <h2 className="text-lg font-extrabold text-brand-dark">
                {lang === 'te' ? 'నమ్మకమైన నిర్ణయ సహాయం' : 'Trustworthy & Transparent Support'}
              </h2>
              <p className="text-sm text-gray-600">
                {lang === 'te'
                  ? 'ధృవీకరించని ఆఫర్లు, గడువు ముగిసిన ధరలు మరియు డెమో డేటా స్పష్టంగా గుర్తించబడతాయి.'
                  : 'Unverified offers, expired quotes, and demonstration data are always clearly labelled.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate('/compare')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-light px-4 py-2.5 text-sm font-bold text-brand-dark hover:bg-brand-green hover:text-white"
            >
              <Scale className="h-4 w-4" />
              {t.nav.compare}
            </button>
            <button
              onClick={() => navigate('/market')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-light px-4 py-2.5 text-sm font-bold text-brand-dark hover:bg-brand-green hover:text-white"
            >
              <TrendingUp className="h-4 w-4" />
              {t.nav.market}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
