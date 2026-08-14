import { motion } from 'framer-motion';
import { avatarFor } from '../lib/avatar';
import type { Agent } from '../types';

type AgentCardProps = {
  agent: Agent;
  onSelect: (agent: Agent) => void;
  onEdit: (agent: Agent, e: React.MouseEvent) => void;
  onRemove: (id: string, e: React.MouseEvent) => void;
};

export function AgentCard({ agent, onSelect, onEdit, onRemove }: AgentCardProps) {
  const av = avatarFor(agent);

  return (
    <motion.div
      className="agent-card"
      onClick={() => onSelect(agent)}
      whileHover={{ y: -5, boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)' }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
    >
      <div className="agent-card-top">
        <div className="avatar" style={{ background: av.gradient }}>
          {av.emoji}
        </div>
        <div className="agent-name">{agent.name}</div>
      </div>
      {agent.description && <div className="agent-desc">{agent.description}</div>}
      <div className="agent-actions">
        <button className="outline small grow" onClick={() => onSelect(agent)}>
          Открыть чат
        </button>
        <button className="icon-btn" title="Редактировать" onClick={(e) => onEdit(agent, e)}>
          ✏️
        </button>
        <button className="icon-btn" title="Удалить" onClick={(e) => onRemove(agent.id, e)}>
          🗑
        </button>
      </div>
    </motion.div>
  );
}