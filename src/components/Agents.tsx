import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAgents } from '../hooks/useAgents';
import { AgentList } from './AgentList';
import { toast } from 'react-hot-toast';
import type { Agent } from '../types';
import { motion } from 'framer-motion';
import { EditAgentModal } from './EditAgentModal'; // Assuming this exists

function AgentCreator({
  onCreate,
  loading,
}: {
  onCreate: (wish: string) => void;
  loading: boolean;
}) {
  const [wish, setWish] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(wish);
    setWish('');
  };

  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ fontSize: 24 }}>💡</span> Создать нового агента
      </h2>
      <p className="subtitle">
        Опиши в одном предложении, какого ИИ-помощника ты хочешь. RIFT сделает остальное.
      </p>
      <form onSubmit={handleSubmit} className="form-row">
        <input
          placeholder="Например: Помощник для написания сценариев к видео"
          value={wish}
          onChange={e => setWish(e.target.value)}
          disabled={loading}
        />
        <motion.button
          type="submit"
          disabled={loading || !wish.trim()}
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.97 }}
        >
          {loading ? <span className="spinner" /> : 'Создать'}
        </motion.button>
      </form>
    </div>
  );
}

export function Agents() {
  const navigate = useNavigate();
  const {
    agents,
    loading,
    createAgent,
    updateAgent,
    removeAgent,
    error,
    editingAgent,
    setEditingAgent,
  } = useAgents();
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async (wish: string) => {
    if (!wish.trim()) return;
    setIsCreating(true);
    try {
      await createAgent(wish);
    } catch {
      // Error is already handled and toasted in the hook
    } finally {
      setIsCreating(false);
    }
  };

  const handleSelect = (agent: Agent) => {
    navigate(`/chat/${agent.id}`);
  };

  const handleEdit = (agent: Agent, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingAgent(agent);
  };

  const handleRemove = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Вы уверены, что хотите удалить этого агента?')) {
      removeAgent(id).then(() => toast.success('Агент удалён'));
    }
  };

  return (
    <>
      <AgentCreator onCreate={handleCreate} loading={isCreating} />
      {error && <p className="message">{error}</p>}
      <AgentList
        agents={agents}
        loading={loading && agents.length === 0}
        onSelect={handleSelect}
        onEdit={handleEdit}
        onRemove={handleRemove}
      />
      {editingAgent && (
        <EditAgentModal
          agent={editingAgent}
          onClose={() => setEditingAgent(null)}
          onSave={updateAgent}
        />
      )}
    </>
  );
}
