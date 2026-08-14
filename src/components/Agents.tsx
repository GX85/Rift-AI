import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAgents } from '../hooks/useAgents';
import { AgentList } from './AgentList';
import { Modal, Button, ToastProvider } from './ui';
import { EditAgentModal } from './EditAgentModal';
import { CreateAgentForm } from './CreateAgentForm';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import type { Agent } from '../types';

export function Agents() {
  const navigate = useNavigate();
  const {
    agents,
    isLoading,
    createAgent,
    removeAgent,
    error,
    isCreating,
  } = useAgents();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);

  const handleCreate = async (wish: string) => {
    if (!wish.trim()) return;
    try {
      await createAgent({ wish });
      setIsFormOpen(false);
    } catch {
      // Error already handled by toast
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
    <ToastProvider>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-6"
      >
        <Button
          variant="primary"
          size="lg"
          onClick={() => setIsFormOpen(true)}
          disabled={isCreating}
          className="w-full md:w-auto"
        >
          + Создать агента
        </Button>
      </motion.div>

      {error && (
        <motion.p
          className="text-red-400 text-sm mb-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          role="alert"
        >
          {error}
        </motion.p>
      )}

      <AgentList
        agents={agents}
        loading={isLoading}
        isCreating={isCreating}
        onSelect={handleSelect}
        onEdit={handleEdit}
        onRemove={handleRemove}
      />

      {isFormOpen && (
        <AgentCreatorModal
          open={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          onCreate={handleCreate}
          loading={isCreating}
        />
      )}

      {editingAgent && (
        <EditAgentModal
          agent={editingAgent}
          onClose={() => setEditingAgent(null)}
        />
      )}
    </ToastProvider>
  );
}

type AgentCreatorModalProps = {
  open: boolean;
  onClose: () => void;
  onCreate: (wish: string) => Promise<void>;
  loading: boolean;
};

function AgentCreatorModal({ open, onClose, onCreate, loading }: AgentCreatorModalProps) {
  const [wish, setWish] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreate(wish);
    if (!loading) setWish('');
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Создать нового агента"
      description="Опиши в одном предложении, какого ИИ-помощника ты хочешь. RIFT сделает остальное."
      size="lg"
    >
      <CreateAgentForm
        wish={wish}
        onWishChange={setWish}
        loading={loading}
        onSubmit={handleSubmit}
      />
    </Modal>
  );
}