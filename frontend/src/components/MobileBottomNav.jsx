import React from 'react';
import { BarChart3, Home, MapPin, Mic, Scale } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function MobileBottomNav() {
  const { t, route, navigate } = useApp();

  const items = [
    { path: '/dashboard', label: t.nav.dashboard, icon: Home },
    { path: '/compare', label: t.nav.compare, icon: Scale },
    { path: '/assistant', label: t.nav.assistant, icon: Mic, primary: true },
    { path: '/centres', label: t.nav.centres, icon: MapPin },
    { path: '/market', label: t.nav.market, icon: BarChart3 },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-brand-green/15 bg-white/95 backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pb-2 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = route === item.path;
          if (item.primary) {
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className="flex flex-col items-center justify-center"
              >
                <span className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand-green text-white shadow-lg ring-4 ring-white transition active:scale-95">
                  <Icon className="h-7 w-7" />
                </span>
                <span className="mt-0.5 text-[11px] font-bold text-brand-green">
                  {item.label}
                </span>
              </button>
            );
          }
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center justify-center rounded-xl py-1 transition ${
                active ? 'text-brand-green' : 'text-gray-500 hover:text-brand-dark'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="mt-0.5 text-[11px] font-semibold">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
