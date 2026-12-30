import React from 'react';
import {
  Accessibility,
  Globe,
  Info,
  Sprout,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Navbar() {
  const { lang, setLang, t, assistedMode, setAssistedMode, route, navigate } = useApp();

  const links = [
    { path: '/dashboard', label: t.nav.dashboard },
    { path: '/assistant', label: t.nav.assistant },
    { path: '/compare', label: t.nav.compare },
    { path: '/calculator', label: t.nav.calculator },
    { path: '/centres', label: t.nav.centres },
    { path: '/market', label: t.nav.market },
    { path: '/admin', label: t.nav.admin },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-brand-green/15 bg-brand-cream/95 backdrop-blur">
      {/* Subtle honest demo banner */}
      <div className="bg-brand-dark px-3 py-1.5 text-center text-xs text-brand-light">
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 text-brand-yellow" />
          <span>{t.demoBanner}</span>
        </span>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2.5 text-left transition hover:opacity-90"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-green text-white shadow-sm">
            <Sprout className="h-6 w-6" />
          </div>
          <div>
            <div className="text-lg font-extrabold leading-tight text-brand-dark">
              {t.brand}
            </div>
            <div className="text-[11px] font-medium text-brand-green/80">
              {t.brandSub}
            </div>
          </div>
        </button>

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((item) => {
            const active = route === item.path;
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  active
                    ? 'bg-brand-green text-white shadow-sm'
                    : 'text-brand-dark/80 hover:bg-brand-light hover:text-brand-dark'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAssistedMode((v) => !v)}
            title={t.assistedDesc}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              assistedMode
                ? 'border-brand-amber bg-brand-yellow/40 text-brand-dark'
                : 'border-brand-green/20 bg-white text-brand-dark hover:bg-brand-light'
            }`}
          >
            <Accessibility className="h-4 w-4" />
            <span className="hidden sm:inline">{t.assistedMode}</span>
          </button>

          <button
            onClick={() => setLang(lang === 'te' ? 'en' : 'te')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-green/25 bg-white px-3 py-2 text-xs font-bold text-brand-dark transition hover:bg-brand-light"
          >
            <Globe className="h-4 w-4 text-brand-green" />
            {lang === 'te' ? 'EN' : 'తెలుగు'}
          </button>
        </div>
      </div>
    </header>
  );
}
