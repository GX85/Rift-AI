import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input } from './ui';
import { useAuth } from '../hooks/useAuth';
import { motion } from 'framer-motion';

export function Auth() {
  const navigate = useNavigate();
  const { signIn, signUp, isSigningIn, isSigningUp, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');

  const busy = isSigningIn || isSigningUp;

  useEffect(() => {
    if (error) {
      // Error is handled by toast in the hook or we could use our own toast here
    }
  }, [error]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (mode === 'signup') {
        await signUp({ email, password });
      } else {
        await signIn({ email, password });
      }
      if (mode === 'signin') {
        navigate('/');
      }
    } catch {
      // Errors handled via error state from useAuth
    }
  }

  return (
    <div className="auth-wrap">
      <motion.div
        className="card auth-card"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        <div className="auth-logo">
          <div
            className="auth-logo-icon"
            style={{ background: 'linear-gradient(135deg, var(--accent), #7c5cff)' }}
            aria-hidden="true"
          >
            <span style={{ fontSize: 32 }}>⚡</span>
          </div>
          <h1 className="auth-logo-title">
            Gen
            <span
              style={{
                background: 'linear-gradient(135deg, var(--accent), #7c5aff)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              .ai
            </span>
          </h1>
          <p className="auth-logo-sub">Твоя студия ИИ-агентов</p>
        </div>

        <form onSubmit={handleSubmit} className="form">
          <Input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            label="Email"
          />
          <Input
            type="password"
            placeholder="Пароль (6+ символов)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            required
            label="Пароль"
            error={error ? error : undefined}
          />
          <Button
            type="submit"
            disabled={busy || !email || !password}
            variant="primary"
            loading={busy}
            className="w-full"
          >
            {busy ? null : mode === 'signin' ? 'Войти' : 'Создать аккаунт'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full mt-3"
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            disabled={busy}
          >
            {mode === 'signin' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}