import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Session } from '@supabase/supabase-js';
import { useProfile } from '../hooks/useProfile';

type Stats = {
  agents: number;
  messages: number;
};

// Формулы для расчёта XP, как в SQL-миграции
const xpForLevel = (level: number) => ((level * (level - 1)) / 2) * 100;
const xpForNextLevel = (level: number) => ((level * (level + 1)) / 2) * 100;

export function ProfilePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const { profile, loading: profileLoading } = useProfile(session?.user ?? null);

  useEffect(() => {
    async function fetchData() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
      const user = session?.user;

      if (user) {
        setStatsLoading(true);
        // Предполагаем, что у вас есть таблица 'agents'
        const { count: agentCount } = await supabase
          .from('agents')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id);

        // Предполагаем, что есть таблица 'messages'
        const { count: messageCount } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('role', 'user');

        setStats({
          agents: agentCount ?? 0,
          messages: messageCount ?? 0,
        });
        setStatsLoading(false);
      }
    }

    fetchData();
  }, []);

  const user = session?.user;
  if (profileLoading || statsLoading) {
    return (
      <div className="container center-loading">
        <div className="spinner-light"></div>
        Загрузка профиля...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container">
        <div className="card empty">
          <h2>Профиль не найден</h2>
          <p>Пожалуйста, войдите в систему, чтобы увидеть свой профиль.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <div className="profile-info">
          <div className="profile-avatar">{user.email?.charAt(0).toUpperCase()}</div>
          <div className="profile-details">
            <p>
              <strong>Email:</strong> {user.email}
            </p>
            <p>
              <strong>Дата регистрации:</strong>{' '}
              {new Date(user.created_at).toLocaleDateString('ru-RU')}
            </p>
          </div>
        </div>

        {profile && (
          <>
            <div className="section-label" style={{ marginTop: '32px' }}>
              <span>Прогресс</span>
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
                  style={{
                    width: `${((profile.xp - xpForLevel(profile.level)) / (xpForNextLevel(profile.level) - xpForLevel(profile.level))) * 100}%`,
                  }}
                ></div>
              </div>
            </div>
          </>
        )}

        <div className="section-label" style={{ marginTop: '32px' }}>
          <span>Статистика</span>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{stats?.agents ?? '...'}</div>
            <div className="stat-label">Создано агентов</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats?.messages ?? '...'}</div>
            <div className="stat-label">Отправлено сообщений</div>
          </div>
        </div>
      </div>
    </div>
  );
}
