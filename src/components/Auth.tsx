import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'react-hot-toast';
import { motion } from 'framer-motion';

// Вход и регистрация по email + паролю.
export function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function signInWithGoogle() {
    if (wish.trim()) localStorage.setItem('rift_wish', wish.trim());
    setBusy(true);
    try {
      const fn =
        mode === 'signup'
          ? supabase.auth.signUp({ email, password })
          : supabase.auth.signInWithPassword({ email, password });
      const { error } = await fn;
      if (error) toast.error(error.message);
      else if (mode === 'signup') toast.success('Готово! Проверь почту, если нужно подтверждение.');
    } catch {
      toast.error('Что-то пошло не так. Попробуй ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    if (onEnter) {
      const normalizedCode = accessCode
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
      if (!ACCESS_CODES.includes(normalizedCode)) {
        setMessage("Введи код доступа: It'sAmethyst, AmethystAI или AmethystPlus.");
        return;
      }
      if (wish.trim()) localStorage.setItem('rift_wish', wish.trim());
      onEnter();
      return;
    }
    await signInWithGoogle();
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    start();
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
          <div className="auth-logo-icon">🚀</div>
          <h1 className="auth-logo-title">RIFT</h1>
          <p className="auth-logo-sub">Твоя студия ИИ-агентов</p>
        </div>

        <form onSubmit={handleSubmit} className="form">
          <motion.input
            type="email"
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoComplete="email"
            whileFocus={{
              boxShadow: '0 0 0 2px var(--accent)',
            }}
          />
          <motion.input
            type="password"
            placeholder="Пароль (6+ символов)"
            value={password}
            onChange={e => setPassword(e.target.value)}
            minLength={6}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            required
            whileFocus={{
              boxShadow: '0 0 0 2px var(--accent)',
            }}
          />
          <motion.button
            type="submit"
            disabled={busy}
            whileHover={{ scale: 1.03, y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 17 }}
          >
            {busy ? <span className="spinner" /> : null}
            {busy ? 'Подождите…' : mode === 'signin' ? 'Войти' : 'Создать аккаунт'}
          </motion.button>
          <motion.button
            type="button"
            className="ghost"
            style={{ marginTop: 14, width: '100%' }}
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {mode === 'signin' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
}
