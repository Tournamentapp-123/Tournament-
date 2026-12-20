import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import BottomNav from './components/BottomNav.jsx';
import Footer from './components/Footer.jsx';
import IntroSplash from './components/IntroSplash.jsx';
import ArenaHomePage from './pages/ArenaHomePage.jsx';
import AuthPage from './pages/AuthPage.jsx';

const FreeFirePage = lazy(() => import('./pages/FreeFirePage.jsx'));
const BgmiPage = lazy(() => import('./pages/BgmiPage.jsx'));
const PromotionsPage = lazy(() => import('./pages/PromotionsPage.jsx'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage.jsx'));
const RewardsPage = lazy(() => import('./pages/RewardsPage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const LudoHubPage = lazy(() => import('./pages/LudoHubPage.jsx'));
const LudoRoomsPage = lazy(() => import('./pages/LudoRoomsPage.jsx'));
const LudoPlayPage = lazy(() => import('./pages/LudoPlayPage.jsx'));
const LudoTournamentsPage = lazy(() => import('./pages/LudoTournamentsPage.jsx'));
const LudoHistoryPage = lazy(() => import('./pages/LudoHistoryPage.jsx'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.jsx'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage.jsx'));
const TermsPage = lazy(() => import('./pages/TermsPage.jsx'));
const ContactSupportPage = lazy(() => import('./pages/ContactSupportPage.jsx'));

function PageSpinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
    </div>
  );
}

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

  // Silently preload popular game & tab chunks right after initial render for 0ms navigation
  useEffect(() => {
    const timer = setTimeout(() => {
      import('./pages/FreeFirePage.jsx').catch(() => {});
      import('./pages/BgmiPage.jsx').catch(() => {});
      import('./pages/LudoHubPage.jsx').catch(() => {});
      import('./pages/LeaderboardPage.jsx').catch(() => {});
      import('./pages/PromotionsPage.jsx').catch(() => {});
      import('./pages/RewardsPage.jsx').catch(() => {});
      import('./pages/ProfilePage.jsx').catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative min-h-screen overflow-x-hidden text-slate-900">
      {/* Frozen GPU Bitmap Backdrop for 120fps Mobile Scrolling */}
      {!isLudoGameScreen && (
        <div
          style={{ contain: 'strict' }}
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#eaf2ff] transform-gpu"
        >
          <img
            src={themeBackdrop.image}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="h-full w-full scale-105 transform-gpu object-cover object-center opacity-40 blur-md"
          />
          <div className={`absolute inset-0 bg-gradient-to-b ${themeBackdrop.veil}`} />
        </div>
      )}
      {!isLudoGameScreen && <Navbar />}
      <main className={isLudoGameScreen ? '' : 'pb-24'}>
        <Suspense fallback={<PageSpinner />}>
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
        </Suspense>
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
