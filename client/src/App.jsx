import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import BottomNav from './components/BottomNav.jsx';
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

function AppShell() {
  const location = useLocation();
  const isLudoGameScreen = location.pathname.startsWith('/games/ludo/play/');

  return (
    <div className="relative min-h-screen overflow-x-hidden text-slate-900">
      {/* Liquid Ambient Background Orbs (hidden on immersive dark Ludo table) */}
      {!isLudoGameScreen && (
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="liquid-blob absolute -left-24 -top-24 h-96 w-96 bg-gradient-to-br from-cyan-300/45 via-blue-400/35 to-indigo-400/30 blur-3xl" />
          <div className="liquid-blob-slow absolute right-[-80px] top-1/4 h-[26rem] w-[26rem] bg-gradient-to-br from-violet-300/40 via-fuchsia-300/25 to-blue-300/35 blur-3xl" />
          <div className="liquid-blob absolute bottom-[-90px] left-1/3 h-80 w-80 bg-gradient-to-tr from-emerald-300/30 via-sky-300/35 to-amber-200/30 blur-3xl" />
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
