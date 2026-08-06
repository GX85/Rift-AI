// AI-функция на бесплатном ключе Google Gemini.
// Вызов с фронта: supabase.functions.invoke('ai', { body: { prompt, system, history, temperature } })
//
// Эта версия поддерживает стриминг ответа.

import { readLines } from 'https://deno.land/std@0.224.0/io/read_lines.ts';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
// gemini-1.5-flash — самая умная из быстрых моделей.
const MODEL = 'gemini-1.5-flash';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Достаём весь текст из ответа (у "думающих" моделей бывает несколько частей).
function extractText(data: unknown): string {
  const parts =
    (data as { candidates?: { content?: { parts?: { text?: string }[] } }[] })?.candidates?.[0]
      ?.content?.parts ?? [];
  return parts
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
    // history — массив {role, text} для памяти диалога; temperature — «креативность» (0–1).
    const { prompt, system, history, temperature } = await req.json();
    if (!prompt) throw new Error('Нужно поле prompt');

    const pastContents = (history ?? [])
      .filter((h: { role: string; text: string }) => h.text) // Игнорируем пустые сообщения
      .map((h: { role: string; text: string }) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text }],
      }));

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:streamGenerateContent?key=${GEMINI_API_KEY}&alt=sse`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: system ? { parts: [{ text: system }] } : undefined,
          contents: [...pastContents, { role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: typeof temperature === 'number' ? temperature : 0.9,
            maxOutputTokens: 2048,
            topP: 0.95,
          },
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

    const stream = new ReadableStream({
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

    return new Response(stream, {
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
