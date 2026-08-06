// Этот файл содержит общие типы данных для всего проекта.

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
  created_at: string;
};

/**
 * Поля агента, которые можно изменять.
 */
export type UpdatableAgent = Pick<Agent, 'name' | 'description' | 'system_prompt' | 'avatar_seed'>;

/**
 * Представляет структуру данных, которую генерирует ИИ при создании агента.
 * Используем Pick для переиспользования типа Agent.
 */
export type GeneratedAgent = Pick<UpdatableAgent, 'name' | 'description' | 'system_prompt'>;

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
