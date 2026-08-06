import type { Agent } from '../types';
import { AgentCard } from './AgentCard';
import { motion, AnimatePresence } from 'framer-motion';
import { AgentCardSkeleton } from './AgentCardSkeleton';

type AgentListProps = {
  agents: Agent[];
  loading: boolean;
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

export function AgentList({ agents, loading, onSelect, onEdit, onRemove }: AgentListProps) {
  return (
    <>
      <div className="section-label">
        <span>Мои агенты</span>
        {!loading && <span className="count-pill">{agents.length}</span>}
      </div>

      {loading && agents.length === 0 ? (
        <div className="grid">
          {[...Array(4)].map((_, i) => (
            <AgentCardSkeleton key={i} />
          ))}
        </div>
      ) : agents.length === 0 ? (
        <div className="empty">
          <div className="empty-icon">🤖</div>
          <h3>Пока нет агентов</h3>
          <p>Опишите идею в поле выше, и RIFT создаст для вас первого ИИ-помощника.</p>
        </div>
      ) : (
        <motion.div layout className="grid">
          <AnimatePresence initial={false}>
            {agents.map(agent => (
              <motion.div
                key={agent.id}
                layout
                variants={itemVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                {agent.name === 'Создание агента...' ? (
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
