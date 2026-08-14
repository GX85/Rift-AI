import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { Toaster } from 'react-hot-toast';
import { Auth } from './components/Auth';
import { Agents } from './components/Agents';
import { ProfilePage } from './components/ProfilePage';
import { ChatPage } from './pages/ChatPage';
import { OnboardingModal } from './components/OnboardingModal';
import { useAuth } from './hooks/useAuth';
import { ErrorBoundary } from './components/ErrorBoundary';
import Spline from '@splinetool/react-spline';

function AppContent() {
  const { session, isLoading: authLoading } = useAuth();
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Onboarding check
  useEffect(() => {
    // Check if user has seen onboarding from localStorage or profile
    if (session?.user && !localStorage.getItem(`onboarding-seen-${session.user.id}`)) {
      setShowOnboarding(true);
    }
  }, [session]);

  const handleOnboardingComplete = () => {
    if (session?.user) {
      localStorage.setItem(`onboarding-seen-${session.user.id}`, 'true');
      setShowOnboarding(false);
    }
  };

  if (authLoading) {
    return (
      <div className="center-loading" style={{ minHeight: '100vh' }}>
        <div
          className="spinner"
          style={{
            borderColor: 'rgba(0,212,255,0.2)',
            borderTopColor: 'var(--accent)',
            marginRight: 0,
            width: 32,
            height: 32,
            borderWidth: 3,
          }}
        />
        <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Загрузка Gen.ai…</span>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <div className="app-shell">
          <Toaster
            position="bottom-center"
            toastOptions={{
              style: {
                background: 'var(--card-solid)',
                color: 'var(--text-primary)',
                border: '1px solid var(--line-strong)',
                borderRadius: '12px',
                fontSize: '14px',
              },
            }}
          />

          {session && (
            <header className="header">
              <div className="brand" onClick={() => window.location.href = '/'}>
                <div
                  className="brand-logo"
                  style={{ background: 'linear-gradient(135deg, var(--accent), #7c5cff)' }}
                >
                  <span style={{ fontSize: 18 }}>⚡</span>
                </div>
                <span className="brand-name">Gen</span>
                <span className="brand-tag">.ai</span>
              </div>
              <div className="header-right">
                <a href="/profile" className="user-pill">
                  {session.user.email}
                </a>
                <button className="ghost" onClick={() => supabase.auth.signOut()}>
                  Выйти
                </button>
              </div>
            </header>
          )}

          <Routes>
            <Route
              path="/"
              element={
                session ? (
                  <div className="container">
                    <div className="spline-bg">
                      <Spline scene="https://prod.spline.design/fV9Tf16sV-s4rBv5/scene.splinecode" />
                    </div>
                    <Agents />
                  </div>
                ) : (
                  <Navigate to="/auth" replace />
                )
              }
            />
            <Route
              path="/auth"
              element={!session ? <Auth /> : <Navigate to="/" replace />}
            />
            <Route
              path="/chat/:agentId"
              element={session ? <ChatPage /> : <Navigate to="/auth" replace />}
            />
            <Route
              path="/profile"
              element={session ? <ProfilePage /> : <Navigate to="/auth" replace />}
            />
          </Routes>

          {showOnboarding && session && (
            <OnboardingModal
              user_id={session.user.id}
              onClose={handleOnboardingComplete}
            />
          )}
        </div>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

import { useState } from 'react';

export default function App() {
  return <AppContent />;
}