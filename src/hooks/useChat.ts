import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Message } from '../types';

async function fetchMessages(agentId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('id, role, content, created_at')
    .eq('agent_id', agentId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data as Message[]) ?? [];
}

interface SendMessageParams {
  agentId: string;
  content: string;
  system: string;
  history: Array<{ role: string; text: string }>;
  model: string;
}

async function sendMessageApi({
  agentId,
  content,
  system,
  history,
  model,
}: SendMessageParams): Promise<{ userMsg: Message; assistantMsg: Message }> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error('Not authenticated');

  // 1. Save user message
  const { data: userMsg, error: userMsgError } = await supabase
    .from('messages')
    .insert({ agent_id: agentId, role: 'user', content })
    .select('id, role, content, created_at')
    .single();

  if (userMsgError || !userMsg) {
    throw userMsgError || new Error('Не удалось сохранить сообщение пользователя.');
  }

  // 2. Call Edge Function for streaming
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        prompt: content,
        system,
        history,
        temperature: 0.7,
        model,
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText || 'Ошибка потоковой передачи.');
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

  if (fullContent.trim() === '') throw new Error('Агент вернул пустой ответ.');

  // 3. Save assistant message
  const { data: finalBotMsg, error: botMsgError } = await supabase
    .from('messages')
    .insert({ agent_id: agentId, role: 'assistant', content: fullContent })
    .select('id, role, content, created_at')
    .single();

  if (botMsgError) throw botMsgError;
  if (!finalBotMsg) throw new Error('Не удалось сохранить ответ ассистента.');

  // 4. XP for message (fire and forget)
  supabase.rpc('add_xp', { amount: 5 }).then(({ error }) => {
    if (error) console.error('Failed to add XP for message:', error);
  });

  return {
    userMsg: userMsg as Message,
    assistantMsg: finalBotMsg as Message,
  };
}

export function useChat(agentId: string) {
  const queryClient = useQueryClient();

  const {
    data: messages = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['messages', agentId],
    queryFn: () => fetchMessages(agentId),
    enabled: !!agentId,
  });

  const sendMutation = useMutation({
    mutationFn: (params: Omit<SendMessageParams, 'agentId'>) =>
      sendMessageApi({ agentId, ...params }),
    onMutate: async ({ content }) => {
      await queryClient.cancelQueries({ queryKey: ['messages', agentId] });
      const previousMessages = queryClient.getQueryData<Message[]>([
        'messages',
        agentId,
      ]);

      const tempUserMsg: Message = {
        id: `temp-user-${Date.now()}`,
        role: 'user',
        content,
        created_at: new Date().toISOString(),
      };
      const tempAssistantMsg: Message = {
        id: `temp-assistant-${Date.now()}`,
        role: 'assistant',
        content: '',
        created_at: new Date().toISOString(),
      };

      queryClient.setQueryData<Message[]>(['messages', agentId], (old) => [
        ...(old ?? []),
        tempUserMsg,
        tempAssistantMsg,
      ]);

      return {
        previousMessages,
        tempAssistantId: tempAssistantMsg.id,
      };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousMessages) {
        queryClient.setQueryData(['messages', agentId], context.previousMessages);
      }
    },
    onSuccess: (data) => {
      // Replace temp messages with real ones
      queryClient.setQueryData<Message[]>(['messages', agentId], (old) => {
        if (!old) return [data.userMsg, data.assistantMsg];
        return old.map((m) => {
          if (m.id.startsWith('temp-')) return data.userMsg;
          return m;
        }).concat([data.assistantMsg]);
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', agentId] });
    },
  });

  return {
    messages,
    isLoading,
    error: error?.message ?? '',
    sendMessage: sendMutation.mutateAsync,
    isSending: sendMutation.isPending,
    refetch,
  };
}