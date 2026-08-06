-- Миграция: добавление поля model в таблицу agents для выбора модели ИИ
-- Применяется КОМАНДОЙ: npm run db:push

alter table public.agents
add column if not exists model text not null default 'gemini';

-- Добавляем комментарий для документации
comment on column public.agents.model is 'Модель ИИ: gemini, nanobanano, jules, opal, mixboard, google-ai-studio, stitch';