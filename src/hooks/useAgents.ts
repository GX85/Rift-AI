import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Agent } from '../types';
import { z } from 'zod';

export const AGENTS_QUERY_KEY = ['agents'] as const;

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

export type GeneratedAgent = z.infer<typeof GeneratedAgentSchema>;

function parseAgent(text: string): GeneratedAgent | null {
  const jsonRegex = /\{[\s\S]*\}/;
  const match = text.match(jsonRegex);
  if (!match) return null;
  try {
    const obj = JSON.parse(match[0]);
    const result = GeneratedAgentSchema.safeParse(obj);
    if (result.success) return result.data;
    return null;
  } catch {
    return null;
  }
}

async function fetchAgents(): Promise<Agent[]> {
  const { data, error } = await supabase
    .from('agents')
    .select('id, user_id, name, description, system_prompt, avatar_seed, model, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Agent[]) ?? [];
}

async function createAgentApi(wish: string, model?: string): Promise<Agent> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error('Not authenticated');

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        prompt: wish.trim(),
        system: BUILDER_SYSTEM,
        model: model || 'gemini-2.5-flash',
      }),
    }
  );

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
  }

  const generated = parseAgent(fullContent);
  if (!generated) {
    throw new Error(
      'Не получилось разобрать ответ ИИ. Попробуй переформулировать желание.'
    );
  }

  const { data: newAgent, error: dbError } = await supabase
    .from('agents')
    .insert({ ...generated, model: 'gemini-2.5-flash' })
    .select()
    .single();

  if (dbError) throw dbError;
  if (!newAgent) throw new Error('Не удалось получить созданного агента из базы.');

  return newAgent as Agent;
}

async function updateAgentApi(id: string, updates: Partial<GeneratedAgent>): Promise<Agent> {
  const { data: updatedAgent, error } = await supabase
    .from('agents')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  if (!updatedAgent) throw new Error('Не удалось обновить агента');
  return updatedAgent as Agent;
}

async function removeAgentApi(id: string): Promise<void> {
  const { error } = await supabase.from('agents').delete().eq('id', id);
  if (error) throw error;
}

export function useAgents() {
  const queryClient = useQueryClient();

  const {
    data: agents = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: AGENTS_QUERY_KEY,
    queryFn: fetchAgents,
  });

  const createMutation = useMutation({
    mutationFn: ({ wish, model }: { wish: string; model?: string }) =>
      createAgentApi(wish, model),
    onMutate: async (_variables) => {
      await queryClient.cancelQueries({ queryKey: AGENTS_QUERY_KEY });
      const previousAgents = queryClient.getQueryData<Agent[]>(AGENTS_QUERY_KEY);
      const tempId = `temp-${Date.now()}`;
      const tempAgent: Agent = {
        id: tempId,
        user_id: '',
        name: 'Создание агента...',
        description: 'Идёт генерация...',
        system_prompt: '',
        avatar_seed: null,
        model: 'gemini-2.5-flash' as const,
        created_at: new Date().toISOString(),
      };
      queryClient.setQueryData<Agent[]>(AGENTS_QUERY_KEY, (old) => [
        tempAgent,
        ...(old ?? []),
      ]);
      return { previousAgents, tempId };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousAgents) {
        queryClient.setQueryData(AGENTS_QUERY_KEY, context.previousAgents);
      }
    },
    onSuccess: (newAgent, _variables, context) => {
      queryClient.setQueryData<Agent[]>(AGENTS_QUERY_KEY, (old) =>
        old?.map((a) => (a.id === context?.tempId ? newAgent : a)) ?? []
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: AGENTS_QUERY_KEY });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<GeneratedAgent> }) =>
      updateAgentApi(id, updates),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey: AGENTS_QUERY_KEY });
      const previousAgents = queryClient.getQueryData<Agent[]>(AGENTS_QUERY_KEY);
      queryClient.setQueryData<Agent[]>(AGENTS_QUERY_KEY, (old) =>
        old?.map((a) => (a.id === id ? { ...a, ...updates } : a)) ?? []
      );
      return { previousAgents };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousAgents) {
        queryClient.setQueryData(AGENTS_QUERY_KEY, context.previousAgents);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: AGENTS_QUERY_KEY });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => removeAgentApi(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: AGENTS_QUERY_KEY });
      const previousAgents = queryClient.getQueryData<Agent[]>(AGENTS_QUERY_KEY);
      queryClient.setQueryData<Agent[]>(AGENTS_QUERY_KEY, (old) =>
        old?.filter((a) => a.id !== id)
      );
      return { previousAgents };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousAgents) {
        queryClient.setQueryData(AGENTS_QUERY_KEY, context.previousAgents);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: AGENTS_QUERY_KEY });
    },
  });

  return {
    agents,
    isLoading,
    error: error?.message ?? '',
    createAgent: createMutation.mutateAsync,
    updateAgent: updateMutation.mutateAsync,
    removeAgent: removeMutation.mutateAsync,
    refetch,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isRemoving: removeMutation.isPending,
  };
}