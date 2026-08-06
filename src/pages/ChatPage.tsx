import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Agent } from '../types';
import { Chat } from '../components/Chat';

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
      const { data, error } = await supabase.from('agents').select('*').eq('id', agentId).single();

      if (error || !data) {
        setError('Агент не найден или у вас нет к нему доступа.');
        console.error(error);
      } else {
        setAgent(data);
      }
      setLoading(false);
    }

    fetchAgent();
  }, [agentId, navigate]);

  if (loading) {
    return (
      <div className="container center-loading">
        <div className="spinner-light"></div>
        Загрузка агента...
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <div className="card empty">
          <h2>Ошибка</h2>
          <p>{error}</p>
          <button onClick={() => navigate('/')} style={{ marginTop: 20 }}>
            Вернуться на главную
          </button>
        </div>
      </div>
    );
  }

  // The Chat component is a self-contained card. We wrap it in a container to center it.
  if (agent) {
    return (
      <div className="container" style={{ maxWidth: 800, padding: '24px 20px' }}>
        <Chat agent={agent} onBack={() => navigate('/')} />
      </div>
    );
  }

  return null;
}
