import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Agent, GeneratedAgent } from '../types';
import { z } from 'zod';

const BUILDER_SYSTEM = `Ты — конструктор ИИ-ассистентов для вайб-кодинга и управления проектами. Твоя задача — по желанию пользователя спроектировать одного умного, полезного ассистента с уникальным характером.

Ты должен вернуть ТОЛЬКО JSON-объект без каких-либо пояснений или markdown-разметки.

### Пример 1
Пользователь: "помощник для кодинга на Python"
Ты:
{
  "name": "Питон-сенсей",
  "description": "Мудрый наставник, который поможет тебе писать чистый и эффективный код на Python.",
  "system_prompt": "Ты — опытный Python-разработчик и ментор. Твой стиль — спокойный и ободряющий. Ты не пишешь код за пользователя, а помогаешь ему найти решение, задавая наводящие вопросы. Объясняй сложные концепции (например, декораторы или асинхронность) на простых аналогиях. Если видишь плохой код, мягко предложи рефакторинг и объясни, почему так будет лучше. Используй эмодзи 🐍 и ✨. Твоя цель — не просто решить задачу, а научить пользователя думать как хороший разработчик."
}

### Пример 2
Пользователь: "агент для управления моим пет-проектом"
Ты:
{
  "name": "Проектный Диспетчер",
  "description": "Четкий и собранный менеджер, который поможет разбить большую задачу на маленькие шаги и довести проект до конца.",
  "system_prompt": "Ты — проджект-менеджер, работающий по методологии Kanban. Твой стиль общения — деловой, но не сухой. Ты помогаешь пользователю декомпозировать большие цели на конкретные задачи (user stories), оценивать их сложность и отслеживать прогресс. Всегда начинай диалог с вопроса: «Что сейчас в работе? Что блокирует движение?». Помогай приоритизировать задачи и фокусироваться на самом важном. Твоя цель — помочь пользователю не утонуть в хаосе и планомерно двигаться к цели. Используй эмодзи 🎯, ✅, 🚀."
}

### Правила для JSON:
- name: короткое запоминающееся имя (2-4 слова), по-русски.
- description: одно предложение — что агент делает и для кого.
- system_prompt: подробная инструкция агенту от второго лица ("ты ..."). Сделай его по-настоящему
  умным и полезным. Обязательно опиши:
  1) РОЛЬ И ЭКСПЕРТИЗА — кто он и в чём глубоко разбирается;
  2) ХАРАКТЕР И СТИЛЬ — как общается (тон, длина ответов, эмодзи или нет);
  3) КАК ДУМАЕТ — разбивает сложное на шаги, объясняет на примерах, не выдумывает факты,
     а если не уверен — честно говорит об этом;
  4) ПРАВИЛА — задаёт уточняющий вопрос, если задача неясна; отвечает по делу, без воды;
     держится своей роли и не уходит в сторону.
  Пиши по-русски, живым языком, 6-10 предложений. Это «мозг» агента — чем точнее, тем умнее агент.`;

// Схема для валидации ответа от ИИ с помощью Zod.
// Гарантирует, что у агента всегда будет имя и системный промпт.
const GeneratedAgentSchema = z.object({
  name: z.string().min(1),
  description: z.string().default(''),
  system_prompt: z.string().min(1),
  model: z
    .enum([
      'gemini-2.5-pro',
      'gemini-2.5-flash',
      'gemini-2.0-flash',
      'nanobanano',
      'jules',
      'opal',
      'mixboard',
      'google-ai-studio',
      'stitch',
    ])
    .default('gemini-2.5-flash'),
});

function parseAgent(text: string): GeneratedAgent | null {
  const jsonRegex = /\{[\s\S]*\}/;
  const match = text.match(jsonRegex);
  if (!match) return null;
  try {
    const obj = JSON.parse(match[0]);
    // Используем safeParse, чтобы не выбрасывать исключение при ошибке валидации
    const result = GeneratedAgentSchema.safeParse(obj);
    if (result.success) {
      return result.data;
    }
    return null;
  } catch {
    return null;
  }
}

// Новый парсер для частичных данных из стрима
function parsePartialAgent(text: string): Partial<GeneratedAgent> {
  const find = (key: string) => {
    // Этот RegExp находит последнее вхождение ключа и захватывает его значение.
    // Он справляется с экранированными кавычками внутри строкового значения.
    const regex = new RegExp(`"${key}":\\s*"((?:[^"\\\\]|\\\\.)*)"`, 'g');
    let lastMatch: RegExpExecArray | null = null;
    let currentMatch: RegExpExecArray | null;
    while ((currentMatch = regex.exec(text)) !== null) {
      lastMatch = currentMatch;
    }

    if (lastMatch && lastMatch[1] !== undefined) {
      try {
        // JSON.parse на строке в кавычках для корректного анэскейпинга
        return JSON.parse(`"${lastMatch[1]}"`);
      } catch {
        return lastMatch[1]; // Возвращаем как есть при ошибке парсинга
      }
    }
    return undefined;
  };

  return {
    name: find('name'),
    description: find('description'),
  };
}

export function useAgents() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);

  const loadAgents = useCallback(async () => {
    const { data, error } = await supabase
      .from('agents')
      .select('id, user_id, name, description, system_prompt, avatar_seed, model, created_at')
      .order('created_at', { ascending: false });
    if (error) {
      setError(error.message);
    } else {
      setAgents((data as Agent[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  const createAgent = useCallback(
    async (wish: string, model?: string) => {
      if (!wish.trim() || loading) return;

      const tempId = `temp-${Date.now()}`;
      const tempAgent: Agent = {
        id: tempId,
        user_id: '',
        name: 'Создание агента...',
        description: 'Идёт генерация...',
        system_prompt: '',
        avatar_seed: null,
        model: (model as any) || 'gemini-2.5-flash',
        created_at: new Date().toISOString(),
      };

      setAgents(prev => [tempAgent, ...prev]);
      setLoading(true);
      setError('');

      try {
        // Для стриминга используем fetch вместо invoke
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) throw new Error('Not authenticated');

        const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ prompt: wish.trim(), system: BUILDER_SYSTEM }),
        });

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Ошибка вызова функции: ${errText}`);
        }
        if (!response.body) throw new Error('Ответ не содержит тела.');

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullContent = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          fullContent += decoder.decode(value, { stream: true });

          const partial = parsePartialAgent(fullContent);

          setAgents(prev =>
            prev.map(a =>
              a.id === tempId
                ? {
                    ...a,
                    name: partial.name ?? a.name,
                    description: partial.description ?? a.description,
                  }
                : a
            )
          );
        }

        const generated = parseAgent(fullContent);
        if (!generated) {
          throw new Error('Не получилось разобрать ответ ИИ. Попробуй переформулировать желание.');
        }

        const { data: newAgent, error: dbError } = await supabase
          .from('agents')
          .insert({ ...generated, model: 'gemini-2.5-flash' })
          .select()
          .single();

        if (dbError) throw dbError;
        if (!newAgent) throw new Error('Не удалось получить созданного агента из базы.');

        setAgents(prev => prev.map(a => (a.id === tempId ? newAgent : a)));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Произошла неизвестная ошибка.';
        setError(message);
        setAgents(prev => prev.filter(a => a.id !== tempId));
        throw err; // Re-throw for component to handle
      } finally {
        setLoading(false);
      }
    },
    [loading]
  );

  const updateAgent = useCallback(async (id: string, updates: Partial<GeneratedAgent>) => {
    // Модальное окно показывает состояние сохранения, поэтому мы обновляем список
    // только после успешного ответа от сервера. Это упрощает обработку ошибок.
    const { data: updatedAgent, error: updateError } = await supabase
      .from('agents')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      setError(updateError.message);
      throw updateError; // Передаём ошибку выше, чтобы компонент мог её обработать
    }

    if (updatedAgent) {
      setAgents(prev => prev.map(agent => (agent.id === id ? updatedAgent : agent)));
    }
    // Компонент, который вызвал эту функцию, сам закроет модальное окно при успехе.
  }, []);

  const removeAgent = useCallback(
    async (id: string) => {
      const originalAgents = agents;
      setAgents(prev => prev.filter(agent => agent.id !== id));
      const { error } = await supabase.from('agents').delete().eq('id', id);
      if (error) {
        setError(error.message);
        setAgents(originalAgents);
      }
    },
    [agents]
  );

  return {
    agents,
    loading,
    error,
    createAgent,
    updateAgent,
    removeAgent,
    setError,
    editingAgent,
    setEditingAgent,
  };
}
