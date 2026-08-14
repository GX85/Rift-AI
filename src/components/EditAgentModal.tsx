import { useState, useEffect } from 'react';
import type { Agent, GeneratedAgent } from '../types';
import { Modal, Input, Button, ToastProvider, useToast } from './ui';
import { useAgents } from '../hooks/useAgents';

const MODEL_OPTIONS: Array<{ value: Agent['model']; label: string }> = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (быстрый)' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (мощный)' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
];

export function EditAgentModal({ agent, onClose }: { agent: Agent; onClose: () => void }) {
  const [name, setName] = useState(agent.name);
  const [description, setDescription] = useState(agent.description);
  const [systemPrompt, setSystemPrompt] = useState(agent.system_prompt);
  const [model, setModel] = useState<Agent['model']>(agent.model);
  const [saving, setSaving] = useState(false);
  const { success, error: showError } = useToast();

  useEffect(() => {
    setName(agent.name);
    setDescription(agent.description);
    setSystemPrompt(agent.system_prompt);
    setModel(agent.model);
  }, [agent]);

  const { updateAgent } = useAgents();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateAgent({ id: agent.id, updates: { name, description, system_prompt: systemPrompt, model } as Partial<GeneratedAgent> });
      success('Агент сохранён');
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Неизвестная ошибка';
      showError('Не удалось сохранить: ' + message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ToastProvider>
      <Modal
        isOpen={true}
        onClose={onClose}
        title="Редактировать агента"
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Имя"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Описание"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Краткое описание что делает агент"
          />
          <div>
            <label className="block text-sm font-medium text-white/80 mb-1.5">
              Модель
            </label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value as Agent['model'])}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              {MODEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#111827]">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-white/80 mb-1.5">
              Системный промпт (роль и задача агента)
            </label>
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              rows={8}
              required
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-white/40 font-mono text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={saving}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={saving}
              disabled={saving}
            >
              Сохранить
            </Button>
          </div>
        </form>
      </Modal>
    </ToastProvider>
  );
}