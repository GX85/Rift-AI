import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import { Auth } from './components/Auth';
import { Agents } from './components/Agents';
import { ProfilePage } from './components/ProfilePage';
import { ChatPage } from './pages/ChatPage';
import { OnboardingModal } from './components/OnboardingModal';
import { useProfile } from './hooks/useProfile';
import { ErrorBoundary } from './components/ErrorBoundary';
import Spline from '@splinetool/react-spline';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const { profile } = useProfile(session?.user ?? null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s) {
        localStorage.removeItem(GUEST_KEY);
        setGuest(false);
        setPlatformPicked(true);
        if (localStorage.getItem(PLATFORM_PICKED_KEY) !== '1')
          rememberPlatform(readEntryPlatform());
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Показываем онбординг, если профиль загружен и флаг ещё false.
  // Важно: все хуки вызываются до любого раннего return (Rules of Hooks).
  useEffect(() => {
    if (profile && !profile.has_seen_onboarding) {
      setShowOnboarding(true);
    }
  }, [profile]);

  if (loading)
    return (
      <div className="center-loading" style={{ minHeight: '100vh' }}>
        <span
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
        <span style={{ color: 'var(--soft)', fontSize: 14 }}>Загрузка Seal…</span>
      </div>
    );

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <div className="app-shell">
          <Toaster
            position="bottom-center"
            toastOptions={{
              style: {
                background: 'var(--card-solid)',
                color: 'var(--ink)',
                border: '1px solid var(--line-strong)',
                borderRadius: '12px',
                fontSize: '14px',
              },
            }}
          />

          {session && (
            <header className="header">
              <Link to="/" className="brand">
                <div className="brand-logo">🚀</div>
                <span className="brand-name">RIFT</span>
                <span className="brand-tag">AI</span>
              </Link>
              <div className="header-right">
                <Link to="/profile" className="user-pill">
                  {profile && <span className="level-pill">Lvl {profile.level}</span>}
                  {session.user.email}
                </Link>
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
                  <Navigate to="/auth" />
                )
              }
            />
            <Route path="/auth" element={!session ? <Auth /> : <Navigate to="/" />} />
            <Route
              path="/chat/:agentId"
              element={session ? <ChatPage /> : <Navigate to="/auth" />}
            />
            <Route path="/profile" element={session ? <ProfilePage /> : <Navigate to="/auth" />} />
          </Routes>

          {showOnboarding && session && (
            <OnboardingModal user_id={session.user.id} onClose={() => setShowOnboarding(false)} />
          )}
        </div>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
