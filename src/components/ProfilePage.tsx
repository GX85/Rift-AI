import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useProfile } from '../hooks/useProfile';
import { useAuth } from '../hooks/useAuth';
import { Card, CardHeader, CardTitle, CardContent } from './ui';
import { Spinner } from './ui/Spinner';
import { Button } from './ui/Button';

type Stats = {
  agents: number;
  messages: number;
};

const xpForLevel = (level: number) => ((level * (level - 1)) / 2) * 100;
const xpForNextLevel = (level: number) => ((level * (level + 1)) / 2) * 100;

export function ProfilePage() {
  const { session } = useAuth();
  const { profile, isLoading: profileLoading } = useProfile();
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    if (session?.user) {
      setStatsLoading(true);
      supabase
        .from('agents')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', session.user.id)
        .then(({ count: agentCount }) => {
          supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', session.user.id)
            .eq('role', 'user')
            .then(({ count: messageCount }) => {
              setStats({
                agents: agentCount ?? 0,
                messages: messageCount ?? 0,
              });
              setStatsLoading(false);
            });
        });
    }
  }, [session?.user]);

  const user = session?.user;
  if (profileLoading || statsLoading) {
    return (
      <div className="container center-loading">
        <Spinner size="lg" />
        <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Загрузка профиля...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container">
        <Card variant="elevated" padding="lg" className="max-w-md mx-auto text-center">
          <CardHeader>
            <CardTitle>Профиль не найден</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-white/60">Пожалуйста, войдите в систему, чтобы увидеть свой профиль.</p>
            <Button onClick={() => window.location.href = '/auth'}>Войти</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentXp = profile?.xp ?? 0;
  const currentLevel = profile?.level ?? 1;
  const progress = ((currentXp - xpForLevel(currentLevel)) / (xpForNextLevel(currentLevel) - xpForLevel(currentLevel))) * 100;

  return (
    <div className="container">
      <Card variant="elevated" padding="lg" className="max-w-2xl mx-auto">
        <div className="flex items-start gap-6">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[#7c5cff] flex items-center justify-center text-3xl font-bold flex-shrink-0">
            {user.email?.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-bold text-white truncate">{user.email}</h2>
            <p className="text-white/60 mt-1">
              Зарегистрирован: {new Date(user.created_at).toLocaleDateString('ru-RU')}
            </p>
          </div>
        </div>

        {profile && (
          <>
            <div className="section-label" style={{ marginTop: '32px' }}>
              <span>Прогресс</span>
              <span className="count-pill">Lvl {profile.level}</span>
            </div>
            <div className="level-card">
              <div className="level-info">
                <span className="level-number">Уровень {profile.level}</span>
                <span className="xp-text">
                  {profile.xp} / {xpForNextLevel(profile.level)} XP
                </span>
              </div>
              <div className="xp-bar-container">
                <div
                  className="xp-bar-fill"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>
          </>
        )}

        <div className="section-label" style={{ marginTop: '32px' }}>
          <span>Статистика</span>
        </div>

        <div className="stats-grid grid grid-cols-2 gap-4">
          <Card variant="outlined" padding="md" className="text-center">
            <div className="text-3xl font-bold text-white">{stats?.agents ?? '0'}</div>
            <div className="text-white/60 text-sm">Создано агентов</div>
          </Card>
          <Card variant="outlined" padding="md" className="text-center">
            <div className="text-3xl font-bold text-white">{stats?.messages ?? '0'}</div>
            <div className="text-white/60 text-sm">Отправлено сообщений</div>
          </Card>
        </div>
      </Card>
    </div>
  );
}