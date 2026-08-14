import type { Agent } from '../types';
import { AgentCard } from './AgentCard';
import { AgentCardSkeleton } from './AgentCardSkeleton';
import { motion, AnimatePresence } from 'framer-motion';

type AgentListProps = {
  agents: Agent[];
  loading: boolean;
  isCreating: boolean;
  onSelect: (agent: Agent) => void;
  onEdit: (agent: Agent, e: React.MouseEvent) => void;
  onRemove: (id: string, e: React.MouseEvent) => void;
};

const itemVariants = {
  hidden: { y: 10, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
  },
  exit: {
    y: -10,
    opacity: 0,
  },
};

export function AgentList({
  agents,
  loading,
  isCreating,
  onSelect,
  onEdit,
  onRemove,
}: AgentListProps) {
  const visibleAgents = agents.filter((a) => a.id !== 'temp-creation-placeholder');

  return (
    <>
      <div className="section-label">
        <span>Мои агенты</span>
        {!loading && <span className="count-pill">{visibleAgents.length}</span>}
      </div>

      {loading && visibleAgents.length === 0 ? (
        <div className="grid">
          {[...Array(4)].map((_, i) => (
            <AgentCardSkeleton key={`skeleton-${i}`} />
          ))}
        </div>
      ) : visibleAgents.length === 0 && !isCreating ? (
        <div className="empty">
          <div className="empty-icon">🤖</div>
          <h3>Пока нет агентов</h3>
          <p>Опишите идею в поле выше, и RIFT создаст для вас первого ИИ-помощника.</p>
        </div>
      ) : (
        <motion.div layout className="grid">
          <AnimatePresence initial={false}>
            {agents.map((agent) => (
              <motion.div
                key={agent.id}
                layout
                variants={itemVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              >
                {agent.name === 'Создание агента...' || agent.id === 'temp-creation-placeholder' ? (
                  <AgentCardSkeleton />
                ) : (
                  <AgentCard
                    agent={agent}
                    onSelect={onSelect}
                    onEdit={onEdit}
                    onRemove={onRemove}
                  />
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </>
  );
}
