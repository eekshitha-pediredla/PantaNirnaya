import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import VoiceAssistantPage from './pages/VoiceAssistantPage';
import CompareOffersPage from './pages/CompareOffersPage';
import CalculatorPage from './pages/CalculatorPage';
import CentresPage from './pages/CentresPage';
import MarketPricesPage from './pages/MarketPricesPage';
import ProfilePage from './pages/ProfilePage';
import RecommendationPage from './pages/RecommendationPage';
import AdminPage from './pages/AdminPage';

function AppRouter() {
  const { route, lang } = useApp();

  const renderPage = () => {
    switch (route) {
      case '/register':
        return <RegisterPage />;
      case '/dashboard':
        return <DashboardPage />;
      case '/assistant':
        return <VoiceAssistantPage />;
      case '/compare':
        return <CompareOffersPage />;
      case '/calculator':
        return <CalculatorPage />;
      case '/centres':
        return <CentresPage />;
      case '/market':
        return <MarketPricesPage />;
      case '/profile':
        return <ProfilePage />;
      case '/recommendation':
        return <RecommendationPage />;
      case '/admin':
        return <AdminPage />;
      case '/':
      default:
        return <LandingPage />;
    }
  };

  return (
    <div className="min-h-screen bg-brand-cream">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pt-6">{renderPage()}</main>
      <footer className="hidden border-t border-brand-green/10 bg-white/60 py-6 text-center text-xs text-gray-500 lg:block">
        {lang === 'te'
          ? 'రైతు లాభం (RythuLabham) — ప్రతి రైతుకు సరైన పంట అమ్మకం నిర్ణయం. అంచనా నికర ఆదాయం నిర్ణయ సహాయం కోసం మాత్రమే.'
          : 'RythuLabham (రైతు లాభం) — Decision support platform for Andhra Pradesh paddy farmers. Values are estimates, not guaranteed financial outcomes.'}
      </footer>
      <MobileBottomNav />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
