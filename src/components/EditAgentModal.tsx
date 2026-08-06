import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import type { Agent, GeneratedAgent } from '../types';
import { toast } from 'react-hot-toast';

type EditAgentModalProps = {
  agent: Agent;
  onClose: () => void;
  onSave: (id: string, updates: Partial<GeneratedAgent>) => Promise<void>;
};

export function EditAgentModal({ agent, onClose, onSave }: EditAgentModalProps) {
  const [name, setName] = useState(agent.name);
  const [description, setDescription] = useState(agent.description);
  const [systemPrompt, setSystemPrompt] = useState(agent.system_prompt);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(agent.name);
    setDescription(agent.description);
    setSystemPrompt(agent.system_prompt);
  }, [agent]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(agent.id, { name, description, system_prompt: systemPrompt });
      toast.success('Агент сохранён');
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Неизвестная ошибка';
      toast.error('Не удалось сохранить: ' + message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      className="modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="modal-card"
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 20, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        <div className="modal-header">
          <h3 className="modal-title">Редактировать агента</h3>
          <button onClick={onClose} className="modal-close">
            ×
          </button>
        </div>
        <form onSubmit={handleSave} className="form">
          <label>
            Имя
            <input value={name} onChange={e => setName(e.target.value)} required />
          </label>
          <label>
            Описание
            <input value={description} onChange={e => setDescription(e.target.value)} />
          </label>
          <label>
            Системный промпт (роль и задача агента)
            <textarea
              value={systemPrompt}
              onChange={e => setSystemPrompt(e.target.value)}
              rows={8}
              required
            />
          </label>
          <div className="form-actions">
            <button type="button" className="ghost" onClick={onClose} disabled={saving}>
              Отмена
            </button>
            <button type="submit" disabled={saving}>
              {saving ? <span className="spinner" /> : 'Сохранить'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
