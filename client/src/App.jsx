import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import BottomNav from './components/BottomNav.jsx';
import Footer from './components/Footer.jsx';
import IntroSplash from './components/IntroSplash.jsx';
import ArenaHomePage from './pages/ArenaHomePage.jsx';
import FreeFirePage from './pages/FreeFirePage.jsx';
import BgmiPage from './pages/BgmiPage.jsx';
import PromotionsPage from './pages/PromotionsPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import RewardsPage from './pages/RewardsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import LudoHubPage from './pages/LudoHubPage.jsx';
import LudoRoomsPage from './pages/LudoRoomsPage.jsx';
import LudoPlayPage from './pages/LudoPlayPage.jsx';
import LudoTournamentsPage from './pages/LudoTournamentsPage.jsx';
import LudoHistoryPage from './pages/LudoHistoryPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage.jsx';
import TermsPage from './pages/TermsPage.jsx';
import ContactSupportPage from './pages/ContactSupportPage.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return children;
}

function getGameThemeBackdrop(pathname) {
  if (pathname.startsWith('/games/free-fire')) {
    return {
      image: '/images/free-fire-hero.jpg',
      orb1: 'from-orange-400/55 via-rose-400/40 to-amber-300/35',
      orb2: 'from-red-400/45 via-amber-400/35 to-orange-300/30',
      veil: 'from-orange-50/70 via-slate-50/78 to-amber-50/80',
    };
  }
  if (pathname.startsWith('/games/bgmi')) {
    return {
      image: '/images/bgmi-hero.jpg',
      orb1: 'from-amber-400/55 via-yellow-400/40 to-emerald-400/30',
      orb2: 'from-sky-400/40 via-amber-300/35 to-slate-400/30',
      veil: 'from-amber-50/70 via-slate-50/78 to-sky-50/80',
    };
  }
  if (pathname.startsWith('/games/ludo')) {
    return {
      image: '/images/ludo-hero.jpg',
      orb1: 'from-cyan-400/55 via-blue-500/40 to-indigo-400/35',
      orb2: 'from-amber-300/45 via-emerald-400/35 to-purple-400/35',
      veil: 'from-sky-50/70 via-slate-50/78 to-indigo-50/80',
    };
  }
  return {
    image: '/images/esports-arena-logo.jpg',
    orb1: 'from-cyan-400/50 via-blue-500/40 to-indigo-500/35',
    orb2: 'from-purple-400/45 via-fuchsia-400/30 to-amber-300/35',
    veil: 'from-[#eef5ff]/72 via-[#f5f7ff]/78 to-[#e8efff]/82',
  };
}

function AppShell() {
  const location = useLocation();
  const isLudoGameScreen = location.pathname.startsWith('/games/ludo/play/');
  const themeBackdrop = getGameThemeBackdrop(location.pathname);

  return (
    <div className="relative min-h-screen overflow-x-hidden text-slate-900">
      {/* Game-Themed Blurred Artwork Backdrop + Frosted Liquid Glass Veil */}
      {!isLudoGameScreen && (
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <img
            src={themeBackdrop.image}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-110 object-cover object-center opacity-75 blur-2xl saturate-150 transition-all duration-700"
          />
          <div
            className={`absolute inset-0 bg-gradient-to-b ${themeBackdrop.veil} backdrop-blur-xl`}
          />
          <div
            className={`liquid-blob absolute -left-24 -top-24 h-96 w-96 bg-gradient-to-br ${themeBackdrop.orb1} blur-3xl`}
          />
          <div
            className={`liquid-blob-slow absolute right-[-80px] top-1/4 h-[26rem] w-[26rem] bg-gradient-to-br ${themeBackdrop.orb2} blur-3xl`}
          />
          <div className="liquid-blob absolute bottom-[-90px] left-1/3 h-80 w-80 bg-gradient-to-tr from-blue-300/35 via-purple-300/30 to-amber-200/35 blur-3xl" />
        </div>
      )}
      {!isLudoGameScreen && <Navbar />}
      <main className={isLudoGameScreen ? '' : 'pb-24'}>
        <Routes>
          <Route path="/" element={<ArenaHomePage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/games/free-fire" element={<FreeFirePage />} />
          <Route path="/games/bgmi" element={<BgmiPage />} />
          <Route path="/promotions" element={<PromotionsPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/contact" element={<ContactSupportPage />} />
          <Route path="/support" element={<ContactSupportPage />} />
          <Route
            path="/rewards"
            element={
              <ProtectedRoute>
                <RewardsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboardPage />
              </AdminRoute>
            }
          />
          <Route
            path="/games/ludo"
            element={
              <ProtectedRoute>
                <LudoHubPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/games/ludo/rooms"
            element={
              <ProtectedRoute>
                <LudoRoomsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/games/ludo/play/:matchId"
            element={
              <ProtectedRoute>
                <LudoPlayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/games/ludo/tournaments"
            element={
              <ProtectedRoute>
                <LudoTournamentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/games/ludo/history"
            element={
              <ProtectedRoute>
                <LudoHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        {!isLudoGameScreen && <Footer />}
      </main>
      {!isLudoGameScreen && <BottomNav />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <IntroSplash />
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}
