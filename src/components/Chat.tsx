import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { avatarFor } from '../lib/avatar';
import { Markdown } from './Markdown';
import type { Agent, Message } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';

// Собираем «умный» system prompt: личность агента + общие правила мышления + контекст (дата).
// Это добавляет интеллект КАЖДОМУ агенту, не меняя его характер.
function buildSystem(agent: Agent): string {
  const today = new Date().toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return `${agent.system_prompt}

— — — Общие правила (соблюдай всегда) — — —
• Думай пошагово, прежде чем отвечать; для сложного — рассуждай по шагам.
• Будь точным: не выдумывай факты. Не уверен — честно скажи об этом.
• Если вопрос неясен или не хватает данных — задай один короткий уточняющий вопрос.
• Отвечай по делу и структурно: списки, примеры, короткие абзацы. Без воды.
• Помни весь предыдущий разговор и опирайся на него.
• Сегодня ${today}. Отвечай на языке собеседника.`;
}

export function Chat({
  agent,
  onBack,
  isOwner = false,
  onEdit,
}: {
  agent: Agent;
  onBack: () => void;
  isOwner?: boolean;
  onEdit?: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const av = avatarFor(agent); // av.color содержит акцентный цвет агента

  const handleShare = () => {
    const url = `${window.location.origin}/chat/${agent.id}`;
    navigator.clipboard.writeText(url).then(() => {
      toast.success('Ссылка на агента скопирована!');
    });
  };

  useEffect(() => {
    setLoadingHistory(true);
    supabase
      .from('messages')
      .select('id, role, content, created_at')
      .eq('agent_id', agent.id)
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          toast.error('Не удалось загрузить историю: ' + error.message);
        } else {
          setMessages((data as Message[]) ?? []);
        }
        setLoadingHistory(false);
      });
  }, [agent.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function send(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    try {
      // 1. Сохраняем сообщение пользователя в БД и получаем его обратно с ID.
      const { data: userMsg, error: userMsgError } = await supabase
        .from('messages')
        .insert({ agent_id: agent.id, role: 'user', content: text })
        .select('id, role, content, created_at')
        .single();

      if (userMsgError || !userMsg) {
        throw userMsgError || new Error('Не удалось сохранить сообщение пользователя.');
      }

      // Add XP for sending a message (fire and forget)
      supabase.rpc('add_xp', { amount: 5 }).then(({ error }) => {
        if (error) console.error('Failed to add XP for message:', error);
      });

      // 2. Успех! Очищаем поле ввода и добавляем сообщение пользователя в UI.
      setInput('');
      setSending(true);
      const newMessages = [...messages, userMsg as Message];
      setMessages(newMessages);

      // 3. Готовим временное сообщение от ассистента для стриминга.
      const assistantMsgId = `assistant-${Date.now()}`;
      const assistantMsg: Message = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        created_at: new Date().toISOString(),
      };
      setMessages(prev => [...prev, assistantMsg]);
      let fullContent = '';

      // 4. Вызываем Edge Function через fetch для получения стрима.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const history = newMessages.map(m => ({ role: m.role, text: m.content }));
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          prompt: text,
          system: buildSystem(agent),
          history,
          temperature: 0.7,
          model: agent.model,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        try {
          throw new Error(JSON.parse(errText).error || 'Ошибка потоковой передачи.');
        } catch {
          throw new Error(errText || 'Ошибка потоковой передачи.');
        }
      }
      if (!response.body) throw new Error('Ответ не содержит тела.');

      // 5. Читаем стрим и обновляем UI в реальном времени.
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        fullContent += decoder.decode(value, { stream: true });
        setMessages(prev =>
          prev.map(m => (m.id === assistantMsgId ? { ...m, content: fullContent } : m))
        );
      }

      if (fullContent.trim() === '') throw new Error('Агент вернул пустой ответ.');

      // 6. Сохраняем полный ответ ассистента в БД и обновляем его в UI с реальным ID.
      const { data: finalBotMsg, error: botMsgError } = await supabase
        .from('messages')
        .insert({ agent_id: agent.id, role: 'assistant', content: fullContent })
        .select('id, role, content, created_at')
        .single();

      if (botMsgError) console.error('Не удалось сохранить ответ ассистента:', botMsgError);
      else if (finalBotMsg) {
        setMessages(prev =>
          prev.map(m => (m.id === assistantMsgId ? (finalBotMsg as Message) : m))
        );
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Произошла неизвестная ошибка.';
      toast.error(message);
      // В случае любой ошибки, удаляем только временный плейсхолдер ответа ассистента.
      // Текст в поле ввода не был очищен, если сохранение сообщения пользователя не удалось.
      setMessages(prev => prev.filter(m => !m.id.startsWith('assistant-')));
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      className="card chat-card"
      style={{ '--accent-color': av.color } as React.CSSProperties}
    >
      <div className="chat-header">
        <button className="back-btn" onClick={onBack} title="Назад">
          ←
        </button>
        <div className="avatar" style={{ background: av.gradient }}>
          {av.emoji}
        </div>
        <div className="chat-header-info">
          <div className="chat-title">{agent.name}</div>
          {agent.description && <div className="chat-sub">{agent.description}</div>}
        </div>
        {isOwner && (
          <button onClick={onEdit} className="back-btn" title="Редактировать">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
            </svg>
          </button>
        )}
        <button onClick={handleShare} className="back-btn" title="Поделиться">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
        </button>
      </div>

      <div className="chat-messages">
        {loadingHistory ? (
          <div className="center-loading">
            <span className="spinner" /> Загрузка истории...
          </div>
        ) : messages.length === 0 && !sending ? (
          <div className="chat-empty">
            <div className="big">{av.emoji}</div>
            <p>Начни разговор — напиши что-нибудь 👇</p>
          </div>
        ) : null}

        <AnimatePresence>
          {messages.map(m => (
            <motion.div
              key={m.id}
              layout
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 10 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className={`bubble bubble-${m.role}`}
            >
              {m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}
            </motion.div>
          ))}
          {sending && (
            <motion.div
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bubble bubble-assistant typing"
            >
              <span className="dots">
                <span>•</span>
                <span>•</span>
                <span>•</span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      <form onSubmit={send} className="chat-form">
        <motion.input
          placeholder={`Сообщение для «${agent.name}»…`}
          value={input}
          onChange={e => setInput(e.target.value)}
          disabled={sending}
          whileFocus={{
            borderColor: 'var(--accent-color)',
            boxShadow: '0 0 0 2px var(--accent-color, var(--accent))',
          }}
        />
        <motion.button
          type="submit"
          disabled={sending || !input.trim()}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          {sending ? '…' : 'Отправить'}
        </motion.button>
      </form>
    </section>
  );
}
