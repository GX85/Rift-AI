import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Agent } from '../types';
import { Chat } from '../components/Chat';
import { Spinner } from '../components/ui/Spinner';
import { Button } from '../components/ui/Button';

export function ChatPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const navigate = useNavigate();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!agentId) {
      navigate('/');
      return;
    }

    async function fetchAgent() {
      setLoading(true);
      const { data, error } = await supabase
        .from('agents')
        .select('id, user_id, name, description, system_prompt, avatar_seed, model, created_at')
        .eq('id', agentId)
        .single();

      if (error || !data) {
        setError('Агент не найден или у вас нет к нему доступа.');
        console.error(error);
      } else {
        setAgent(data as Agent);
      }
      setLoading(false);
    }

    void fetchAgent();
  }, [agentId, navigate]);

  if (loading) {
    return (
      <div className="container center-loading">
        <Spinner size="lg" />
        <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Загрузка агента...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <div className="card empty">
          <h2>Ошибка</h2>
          <p>{error}</p>
          <Button onClick={() => navigate('/')} className="mt-4">
            Вернуться на главную
          </Button>
        </div>
      </div>
    );
  }

  if (agent) {
    return (
      <div className="container" style={{ maxWidth: 800, padding: '24px 20px' }}>
        <Chat agent={agent} onBack={() => navigate('/')} />
      </div>
    );
  }

  return null;
}
