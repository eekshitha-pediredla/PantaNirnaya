import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { translations } from '../i18n/translations';

const AppContext = createContext(null);

const DEFAULT_FARMER = {
  id: 'farmer-demo-1',
  name: 'రమేష్ నాయుడు (Ramesh Naidu)',
  village: 'మండపేట (Mandapeta)',
  district: 'East Godavari',
  preferred_language: 'te',
  crop_type: 'Paddy',
  variety: 'BPT-5204 (Sona Masoori)',
  quantity_quintals: 30,
  mobile: '9876500001',
  is_demo: true,
};

export function AppProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('rythu_lang') || 'te');
  const [assistedMode, setAssistedMode] = useState(
    () => localStorage.getItem('rythu_assisted') === 'true'
  );
  const [route, setRoute] = useState(() => window.location.hash.replace('#', '') || '/');
  const [farmer, setFarmer] = useState(() => {
    try {
      const saved = localStorage.getItem('rythu_farmer');
      return saved ? JSON.parse(saved) : DEFAULT_FARMER;
    } catch {
      return DEFAULT_FARMER;
    }
  });
  const [latestRecommendation, setLatestRecommendation] = useState(null);
  const [backendStatus, setBackendStatus] = useState(null);

  const t = translations[lang] || translations.te;

  useEffect(() => {
    localStorage.setItem('rythu_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('rythu_assisted', String(assistedMode));
  }, [assistedMode]);

  useEffect(() => {
    if (farmer) {
      localStorage.setItem('rythu_farmer', JSON.stringify(farmer));
    }
  }, [farmer]);

  useEffect(() => {
    const onHash = () => setRoute(window.location.hash.replace('#', '') || '/');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    api
      .health()
      .then((info) => setBackendStatus(info))
      .catch(() => setBackendStatus({ status: 'offline' }));
  }, []);

  const navigate = (path) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    window.location.hash = normalized;
    setRoute(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        assistedMode,
        setAssistedMode,
        route,
        navigate,
        farmer,
        setFarmer,
        latestRecommendation,
        setLatestRecommendation,
        backendStatus,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
