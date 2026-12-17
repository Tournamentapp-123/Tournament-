import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import ArenaHomePage from './pages/ArenaHomePage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import LudoHubPage from './pages/LudoHubPage.jsx';
import LudoRoomsPage from './pages/LudoRoomsPage.jsx';
import LudoPlayPage from './pages/LudoPlayPage.jsx';
import LudoTournamentsPage from './pages/LudoTournamentsPage.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-[#080C17] text-slate-100">
          <Navbar />
          <main className="pb-12">
            <Routes>
              <Route path="/" element={<ArenaHomePage />} />
              <Route path="/login" element={<AuthPage />} />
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
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
