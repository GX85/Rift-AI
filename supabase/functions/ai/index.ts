// AI-функция: поддерживает Gemini 2.5 Pro/Flash, 2.0 Flash + экспериментальные модели Google.
// Вызов с фронта: supabase.functions.invoke('ai', { body: { prompt, system, history, temperature, model, stream } })

import { readLines } from 'https://deno.land/std@0.224.0/io/read_lines.ts';

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');

const MODEL_CONFIG: Record<string, { id: string; thinking?: boolean }> = {
  'gemini-2.5-pro': { id: 'gemini-2.5-pro', thinking: true },
  'gemini-2.5-flash': { id: 'gemini-2.5-flash', thinking: true },
  'gemini-2.0-flash': { id: 'gemini-2.0-flash' },
  nanobanano: { id: 'gemini-2.0-flash' },
  jules: { id: 'gemini-2.5-flash' },
  opal: { id: 'gemini-2.5-pro' },
  mixboard: { id: 'gemini-2.5-flash' },
  'google-ai-studio': { id: 'gemini-2.5-pro' },
  stitch: { id: 'gemini-2.5-flash' },
};

const DEFAULT_MODEL = 'gemini-2.5-flash';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function extractText(data: unknown): string {
  const parts =
    (data as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] })
      ?.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter(p => !p.thought)
    .map(p => p.text ?? '')
    .join('')
    .trim();
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    if (!GEMINI_API_KEY) {
      throw new Error(
        'Нет GEMINI_API_KEY. Поставь секрет: npm run ai:secret -- GEMINI_API_KEY=...'
      );
    }

    const { prompt, system, history, temperature, maxTokens, stream, model } = await req.json();
    if (!prompt) throw new Error('Нужно поле prompt');

    const modelKey = typeof model === 'string' && model in MODEL_CONFIG ? model : DEFAULT_MODEL;
    const { id: modelId, thinking } = MODEL_CONFIG[modelKey];

    const pastContents = (history ?? [])
      .filter((h: { role: string; text: string }) => h.text)
      .map((h: { role: string; text: string }) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text }],
      }));

    const genConfig: Record<string, unknown> = {
      temperature: typeof temperature === 'number' ? temperature : 0.7,
      maxOutputTokens: typeof maxTokens === 'number' ? maxTokens : 8192,
      topP: 0.95,
    };

    if (thinking) {
      genConfig.thinkingConfig = { includeThoughts: false };
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:streamGenerateContent?key=${GEMINI_API_KEY}&alt=sse`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: system ? { parts: [{ text: system }] } : undefined,
          contents: [...pastContents, { role: 'user', parts: [{ text: prompt }] }],
          generationConfig: genConfig,
        }),
      }
    );

    if (!res.ok) {
      const errorText = await res.text();
      console.error('Gemini API Error:', errorText);
      try {
        const errorJson = JSON.parse(errorText);
        throw new Error(`Gemini: ${errorJson.error.message ?? errorText}`);
      } catch {
        throw new Error(`Gemini API Error: ${res.statusText}`);
      }
    }

    const responseStream = new ReadableStream({
      async start(controller) {
        if (!res.body) {
          controller.close();
          return;
        }
        try {
          for await (const line of readLines(res.body)) {
            if (line.startsWith('data: ')) {
              const jsonString = line.substring(6);
              const json = JSON.parse(jsonString);
              const text = extractText(json);
              if (text) controller.enqueue(new TextEncoder().encode(text));
            }
          }
        } catch (error) {
          controller.error(error);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(responseStream, {
      headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('Function Error:', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
