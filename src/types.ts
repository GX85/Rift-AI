// Этот файл содержит общие типы данных для всего проекта.

export type ModelId =
  | 'gemini-2.5-pro'
  | 'gemini-2.5-flash'
  | 'gemini-2.0-flash'
  | 'nanobanano'
  | 'jules'
  | 'opal'
  | 'mixboard'
  | 'google-ai-studio'
  | 'stitch';

/**
 * Представляет ИИ-агента, созданного пользователем.
 */
export type Agent = {
  id: string;
  user_id: string;
  avatar_seed: string | null;
  name: string;
  description: string;
  system_prompt: string;
  model: ModelId;
  created_at: string;
};

/**
 * Поля агента, которые можно изменять.
 */
export type UpdatableAgent = Pick<
  Agent,
  'name' | 'description' | 'system_prompt' | 'avatar_seed' | 'model'
>;

/**
 * Представляет структуру данных, которую генерирует ИИ при создании агента.
 * Используем Pick для переиспользования типа Agent.
 */
export type GeneratedAgent = Pick<
  UpdatableAgent,
  'name' | 'description' | 'system_prompt' | 'model'
>;

/**
 * Представляет сообщение в чате с агентом.
 */
export type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
};

/**
 * Представляет простую запись из примера (компонент Entries).
 */
export type Entry = {
  id: string;
  title: string;
  created_at: string;
};

/**
 * Представляет расширенный профиль пользователя с данными геймификации.
 */
export type Profile = {
  id: string;
  xp: number;
  level: number;
  has_seen_onboarding: boolean;
};
