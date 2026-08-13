import { useEffect, useMemo, useRef, useState } from 'react';
import { Markdown } from './Markdown';
import { Icon } from './Icons';
import { streamGemini } from '../lib/gemini';
import { deleteChatRow, loadChats, saveChat } from '../lib/chatsStore';
import { detectComputerIntent, runComputerIntent } from '../lib/computerControl';
import { isPlus } from '../lib/account';

type Message = { id: string; role: 'user' | 'assistant'; content: string };
type Chat = { id: string; title: string; messages: Message[]; updatedAt: number };
type AttachedFile = { name: string; content: string };

type Props = {
  name: string;
  email: string;
  avatar: string;
  onSignOut: () => void;
  onHome: () => void;
};

const ACTIVE_KEY = 'amethyst_code_active';
const MESSAGE_LIMIT_KEY = 'amethyst_daily_messages_v1';
const DAILY_MESSAGE_LIMIT = 50;

type MessageUsage = { day: string; count: number };

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function readMessageUsage(): MessageUsage {
  const fallback = { day: todayKey(), count: 0 };
  try {
    const saved = localStorage.getItem(MESSAGE_LIMIT_KEY);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved) as Partial<MessageUsage>;
    if (parsed.day !== fallback.day) return fallback;
    return { day: fallback.day, count: Math.max(0, Number(parsed.count) || 0) };
  } catch {
    return fallback;
  }
}

function writeMessageUsage(usage: MessageUsage) {
  localStorage.setItem(MESSAGE_LIMIT_KEY, JSON.stringify(usage));
}

const STARTERS = [
  'Создай адаптивный лендинг одним HTML-файлом',
  'Проведи code review этого React-компонента',
  'Исправь ошибку TypeScript и объясни причину',
  'Собери web-app прототип с мок-данными',
  'Создай браузерную игру с управлением на телефоне',
  'Собери чатбота: prompt, UI и логику диалога',
];

const MOBILE_ACTIONS = [
  { label: 'Сайт', prompt: 'Создай современный адаптивный сайт одним HTML-файлом. Тема: ' },
  { label: 'Игра', prompt: 'Создай браузерную игру одним HTML-файлом: canvas, счет, рестарт, уровни, управление с клавиатуры и touch-кнопки. Идея: ' },
  { label: 'Баг', prompt: 'Помоги исправить баг. Вот ошибка и код:\n\n' },
  { label: 'Бот', prompt: 'Создай чатбота для бизнеса/сайта: system prompt, сценарии диалога, fallback-ответы, UI-прототип и код. Задача: ' },
  { label: 'React', prompt: 'Создай React + TypeScript компонент без any, с loading/empty/error состояниями. Задача: ' },
];

const MOBILE_CAPABILITIES = [
  { label: 'Код', icon: 'code' },
  { label: 'Сайты', icon: 'globe' },
  { label: 'Приложения', icon: 'models' },
  { label: 'Игры', icon: 'game' },
];

const STUDIO_CARDS = [
  {
    icon: 'globe',
    title: 'Сайт за минуту',
    text: 'Лендинг с hero, секциями, CTA, адаптивом и готовым HTML-файлом.',
    prompt: MOBILE_ACTIONS[0].prompt,
  },
  {
    icon: 'models',
    title: 'MVP приложения',
    text: 'Интерфейс, mock data, формы, пустые состояния и localStorage.',
    prompt: 'Собери web-app MVP одним HTML-файлом: dashboard, mock data, формы, фильтры, empty/error states, localStorage. Идея: ',
  },
  {
    icon: 'game',
    title: 'Игровой прототип',
    text: 'Playable HTML-игра с touch-кнопками, счетом, рестартом и уровнями.',
    prompt: MOBILE_ACTIONS[1].prompt,
  },
  {
    icon: 'bug',
    title: 'Фикс и ревью',
    text: 'Разбор ошибки, точный фикс, объяснение причины и как проверить.',
    prompt: MOBILE_ACTIONS[2].prompt,
  },
];

const OUTPUTS = ['HTML-сайт', 'React/TS код', 'Исправление багов', 'Бизнес-бриф', 'Игровой прототип'];

const HERO_METRICS = [
  { value: 'HTML', label: 'сайты одним файлом' },
  { value: 'TS', label: 'типизированный код' },
  { value: 'MVP', label: 'логика приложения' },
];

const PIPELINE_STEPS = ['Задача', 'Интерфейс', 'Логика', 'Экспорт'];

function newChat(): Chat {
  return { id: crypto.randomUUID(), title: 'Новый чат', messages: [], updatedAt: Date.now() };
}

function titleFrom(text: string) {
  return text.replace(/\s+/g, ' ').trim().slice(0, 46) || 'Новый чат';
}

function isArtifactRequest(text: string) {
  const normalized = text.toLowerCase().trim();
  const buildVerb =
    /(создай|создать|сделай|сделать|собери|собрать|сгенерируй|сгенерировать|построй|построить|разработай|разработать|сверстай|сверстать|запрограммируй|запрограммировать|реализуй|реализовать|напиши|написать|create|make|build|generate|implement|write)/.test(
      normalized,
    );
  const artifactNoun =
    /(сайт|лендинг|страниц|web-?app|проект|продукт|прилож|программ|утилит|инструмент|сервис|панел|трекер|todo|игр|game|canvas|бот|чатбот|agent|агент|компонент|react|typescript|html|css|javascript|код|mvp|dashboard|прототип)/.test(
      normalized,
    );
  const fixIntent =
    /(исправь|почини|найди ошиб|разбери код|проведи code review|code review|review|fix|debug|bug)/.test(normalized) &&
    /(код|react|typescript|javascript|html|css|ошиб|bug|component|компонент)/.test(normalized);
  const explicitArtifact =
    /(одним html|html-файл|готовый html|полный html|рабочий сайт|рабочую игру|рабочее приложение|рабочую программу|готовый проект|рабочий проект|напиши код|write code|write html|сделай игру|создай сайт|собери сайт|создай лендинг|собери web-app|создай бота|сделай программу|создай программу|собери приложение|сделай приложение|создай проект|сделай проект|собери проект|создай продукт|собери продукт)/.test(
      normalized,
    );
  const casualWriting = /напиши (эссе|текст|письмо|пост|сообщение|описание|план|идею|идеи|ответ|речь|презентац)/.test(normalized);
  const informationQuestion =
    /^(какая|какой|какое|какие|когда|где|куда|почему|зачем|сколько|как|что такое|объясни|расскажи|who|what|when|where|why|how)\b/.test(
      normalized,
    );

  return !casualWriting && (fixIntent || explicitArtifact || (buildVerb && artifactNoun && !informationQuestion));
}

function isPlainConversation(text: string) {
  return !isArtifactRequest(text);
}

function buildTaskBrief(text: string) {
  if (!isArtifactRequest(text)) {
    return `${text}

--- Amethyst answer mode ---
- Ответь как обычный умный ассистент, без генерации кода и HTML, если пользователь прямо не попросил создать сайт, игру, приложение, компонент или код.
- Если вопрос про погоду, новости, курс валют или другие live-данные, честно скажи, что у тебя нет прямого live-доступа, и попроси город/источник либо дай общий полезный ответ.
- Не вставляй code block, HTML, JSON, CSS или JS без явной просьбы о коде.
- Не превращай вопрос в шаблон сайта/игры. Отвечай по сути вопроса обычным русским текстом.`;
  }

  const normalized = text.toLowerCase();
  const artifactRules = [
    'Если создаёшь сайт, приложение, игру или бота, обязательно верни готовый результат в fenced-блоке ```html ... ```.',
    'Не ограничивайся объяснением: результат должен быть скачиваемым, открываемым и рабочим без дополнительных файлов.',
    'Для UI добавляй плавные hover/focus/transition состояния, адаптив под телефон и отсутствие горизонтального скролла.',
    'Перед ответом мысленно проверь, что HTML содержит видимый первый экран, реальные элементы интерфейса, рабочие кнопки, обработчики событий и не даёт пустой фон.',
    'Если делаешь игру, обязательно нарисуй начальное меню/игровую сцену, счёт, рестарт, управление клавиатурой и touch, а также requestAnimationFrame или явную игровую логику.',
    'Если делаешь сайт, обязательно добавь hero, навигацию, CTA, секции, footer, адаптив и визуальную тему, а не пустую карточку.',
    'Если делаешь приложение, обязательно добавь данные, форму, список или таблицу, фильтры/вкладки, localStorage и рабочие кнопки.',
    'Не используй React imports, Babel, CDN, внешние картинки и дополнительные файлы, если просишь один HTML.',
    'Если первый вариант получается слабым, перепиши его сам до выдачи.',
  ];
  const rules: string[] = [
    'Сначала определи тип задачи и выбери самый полезный формат результата.',
    'Если просишь код, возвращай рабочий код без пустых заглушек.',
    'Проверяй мобильную адаптацию, пустые состояния и ошибки.',
  ];

  if (/сайт|лендинг|landing|website|html|страниц/.test(normalized)) {
    rules.push(
      'Для сайта верни один полный HTML-файл с <!doctype html>, CSS в <style> и JS в <script> если нужен.',
      'Сайт должен иметь nav, hero, CTA, секции, footer, hover/focus, mobile layout и не иметь горизонтального скролла.',
    );
  }
  if (/игр|game|canvas|runner|snake|arcade|шутер|платформер/.test(normalized)) {
    rules.push(
      'Для игры верни один playable HTML-файл: canvas/DOM, старт, пауза, рестарт, счет, уровни/жизни, collision logic, клавиатура и touch-кнопки.',
    );
  }
  if (/чатбот|бот|bot|agent|агент|dialog|диалог/.test(normalized)) {
    rules.push(
      'Для чатбота верни system prompt, intents, сценарии, fallback, guardrails, memory policy, тестовые диалоги и UI/JS-прототип при реализации.',
    );
  }
  if (/проект|продукт|программ|прилож|app|web-app|mvp|crm|dashboard|панел|сервис|утилит|трекер|todo/.test(normalized)) {
    rules.push(
      'Для приложения верни один рабочий HTML-прототип с интерфейсом, мок-данными, формой, состояниями, localStorage и понятными действиями.',
    );
  }
  if (/react|typescript|tsx|компонент/.test(normalized)) {
    rules.push(
      'Для React/TypeScript используй строгие типы, без any, с loading/empty/error состояниями и понятными props.',
    );
  }

  return `${text}\n\n--- Amethyst quality brief ---\n${[...rules, ...artifactRules].map((rule) => `- ${rule}`).join('\n')}`;
}

function localConversationAnswer(text: string) {
  const normalized = text.trim().toLowerCase();
  if (/^(привет|здравствуй|здравствуйте|хай|hello|hi)[!.?\s]*$/.test(normalized)) {
    return 'Привет. Я Amethyst: могу нормально поговорить, объяснить тему, помочь с презентацией, написать код, собрать сайт, игру или web-приложение. Что делаем?';
  }
  if (/^(что ты умеешь|что умеешь|помощь|help)[?.!\s]*$/.test(normalized)) {
    return 'Я умею: общаться на разные темы, объяснять код, искать ошибки, писать React/TypeScript, собирать HTML-сайты, простые игры и MVP-приложения с живым превью и скачиванием результата.';
  }
  if (/^(как дела|как ты|ты тут|давай поговорим|можешь поговорить)[?.!\s]*$/.test(normalized)) {
    return 'Я тут. Могу просто поговорить без кода, помочь сформулировать идею, подготовить презентацию или перейти в режим разработки, когда ты прямо попросишь создать сайт, игру или приложение.';
  }
  if (/^(кто ты|что такое amethyst|что такое аметист)[?.!\s]*$/.test(normalized)) {
    return 'Я Amethyst: ИИ-ассистент для идей, объяснений, кода, сайтов, игр и MVP. Если вопрос обычный, отвечаю обычным текстом. Если ты просишь создать продукт, собираю рабочий результат.';
  }
  if (/(почему|зачем|снова|опять).*(код|html)|всучиваешь|пишешь код|не просил код/.test(normalized)) {
    return 'Да, это было неправильное поведение. Теперь я отвечаю без кода на обычные вопросы и включаю генерацию только по явной просьбе: создать сайт, игру, приложение, компонент, исправить код или провести ревью.';
  }
  if (/(какая|какой|погода|weather|температура)/.test(normalized)) {
    return 'Я могу обсудить погоду, но у меня нет прямого live-доступа к прогнозу в этом чате. Напиши город, и я подскажу, как лучше одеться по типичному сценарию, либо проверь точный прогноз в погодном сервисе. Код писать для этого не нужно.';
  }
  return '';
}

function cleanPlainConversationResponse(request: string, response: string) {
  if (!isPlainConversation(request)) return response;
  const hasCodeBlock = /```(?:html|tsx?|jsx?|css|python|json|bash)?\n[\s\S]*?```/i.test(response);
  const hasRawHtml = /<!doctype html|<html[\s>]|<script[\s>]/i.test(response);
  if (!hasCodeBlock && !hasRawHtml) return response;

  if (/(погода|weather|температура)/i.test(request)) {
    return 'Я не буду писать код вместо ответа. По погоде у меня нет live-доступа к прогнозу: напиши город, и я дам общий совет, либо открой погодный сервис для точных градусов и осадков.';
  }

  return 'Понял вопрос. Отвечаю без кода: я могу помочь с объяснением, идеей, планом, презентацией или обычным разговором. Если нужен именно код, сайт, игра или приложение — напиши это прямо, и я соберу готовый результат.';
}

function findHtmlArtifacts(content: string) {
  const blocks = Array.from(content.matchAll(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g));
  const artifacts = blocks
    .filter((match) => {
      const lang = match[1].toLowerCase();
      const code = match[2].trim().toLowerCase();
      return lang === 'html' || code.startsWith('<!doctype html') || code.startsWith('<html');
    })
    .map((match) => match[2].trim());

  const rawStart = content.search(/<!doctype html|<html[\s>]/i);
  if (rawStart !== -1) {
    const raw = content.slice(rawStart).trim();
    const end = raw.search(/<\/html>/i);
    artifacts.push(end === -1 ? raw : raw.slice(0, end + '</html>'.length).trim());
  }

  return Array.from(new Set(artifacts));
}

function visibleHtmlText(html: string) {
  const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? html;
  return body
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function looksBrokenHtmlArtifact(html: string) {
  const trimmed = html.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  const body = trimmed.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? trimmed;
  const text = visibleHtmlText(trimmed);
  const hasDocument = /<!doctype html|<html[\s>]/i.test(trimmed);
  const hasBody = /<body\b/i.test(trimmed);
  const hasVisibleNode = /<(main|section|article|nav|header|footer|h1|h2|p|ul|ol|li|button|a|form|input|textarea|canvas|svg|div)\b/i.test(body);
  const hasCanvasOrSvg = /<(canvas|svg)\b/i.test(body);
  const hasUsefulCss = /<style\b[^>]*>[\s\S]{80,}<\/style>/i.test(trimmed);
  const hasUsefulScript = /<script\b[^>]*>[\s\S]{80,}<\/script>/i.test(trimmed);
  const reactMountOnly = /<div\s+id=["']root["']\s*>\s*<\/div>/i.test(body)
    && /(import\s+react|reactdom|createroot|type=["']text\/babel["']|from\s+["']react["'])/i.test(trimmed);
  const codeInsteadOfHtml = /^(\s*(import|export|const|let|function|class)\s+)/i.test(trimmed) || /```/.test(trimmed);

  if (codeInsteadOfHtml || reactMountOnly) return true;
  if (!hasDocument || !hasBody) return true;
  if (/<body\b[^>]*>\s*<\/body>/i.test(trimmed)) return true;
  if (!hasCanvasOrSvg && text.length < 28) return true;
  if (!hasVisibleNode && !hasUsefulCss && !hasUsefulScript) return true;
  if (lower.includes('<div id="root"></div>') && text.length < 60) return true;
  return false;
}

function hasProductionHtmlQuality(html: string, kind: ArtifactKind) {
  if (looksBrokenHtmlArtifact(html)) return false;

  const lower = html.toLowerCase();
  const text = visibleHtmlText(html);
  const css = html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i)?.[1] ?? '';
  const script = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)?.[1] ?? '';
  const hasEnoughContent = text.length >= 120 || /<(canvas|svg)\b/i.test(html);
  const hasLayoutCss = css.length >= 240 && /(display\s*:|grid|flex|position|padding|margin|background|@media)/i.test(css);
  const hasInteraction =
    /(addEventListener|onclick|onsubmit|onpointer|onkeydown|querySelector|getElementById|localStorage|requestAnimationFrame|setInterval)/i.test(
      script,
    );

  if (!hasEnoughContent || !hasLayoutCss) return false;

  if (kind === 'site') {
    return (
      /<(nav|header)\b/i.test(html) &&
      /<h1\b/i.test(html) &&
      /<(main|section|article)\b/i.test(html) &&
      /<(a|button|form)\b/i.test(html) &&
      /(@media|clamp\(|minmax\(|grid-template-columns)/i.test(css)
    );
  }

  if (kind === 'game') {
    return (
      /<(canvas|svg)\b/i.test(html) &&
      /(requestAnimationFrame|setInterval)/i.test(script) &&
      /(keydown|keyup|pointer|touch|click)/i.test(script) &&
      /(score|сч[её]т|lives|жизн|level|уров|restart|reset|старт|start)/i.test(lower)
    );
  }

  if (kind === 'app') {
    return (
      /<(form|input|textarea|select|button)\b/i.test(html) &&
      /(localStorage|const\s+\w+\s*=\s*\[|let\s+\w+\s*=\s*\[|JSON\.parse)/i.test(script) &&
      /(submit|click|filter|search|tab|render|map\(|forEach|getElementById|querySelector)/i.test(script) &&
      /<(ul|ol|table|section|article|div)\b/i.test(html)
    );
  }

  return (
    /<(form|input|textarea|button)\b/i.test(html) &&
    /(chat|message|intent|fallback|reply|dialog|бот|сообщ|ответ)/i.test(lower) &&
    hasInteraction
  );
}

function scoreHtmlArtifact(html: string) {
  const lower = html.toLowerCase();
  let score = Math.min(html.length, 22000);
  if (/<!doctype html|<html[\s>]/i.test(html)) score += 1600;
  if (/<style\b[^>]*>[\s\S]{200,}<\/style>/i.test(html)) score += 1800;
  if (/<script\b[^>]*>[\s\S]{200,}<\/script>/i.test(html)) score += 1800;
  if (/(localstorage|json\.parse|form|submit|queryselector|getelementbyid)/i.test(lower)) score += 1800;
  if (/(requestanimationframe|setinterval|canvas|keydown|touch|pointer)/i.test(lower)) score += 1400;
  if (/(nav|header|main|section|footer|button|input|textarea|table|ul|ol)/i.test(lower)) score += 1200;
  if (/@media|max-width|grid-template|flex/i.test(lower)) score += 900;
  if (/react\.createelement|babel|cdn\.|unpkg|cdnjs|<div\s+id=["']root["']\s*>\s*<\/div>/i.test(lower)) score -= 5000;
  return score;
}

function extractHtmlArtifact(content: string, preferredKind?: ArtifactKind | null) {
  const artifacts = findHtmlArtifacts(content);
  const usable = artifacts.filter((html) => !looksBrokenHtmlArtifact(html));
  return usable
    .sort((a, b) => {
      const aKindBonus = preferredKind && hasProductionHtmlQuality(a, preferredKind) ? 100000 : 0;
      const bKindBonus = preferredKind && hasProductionHtmlQuality(b, preferredKind) ? 100000 : 0;
      return bKindBonus + scoreHtmlArtifact(b) - (aKindBonus + scoreHtmlArtifact(a));
    })[0] ?? '';
}

function hasUsableHtmlArtifact(content: string, kind?: ArtifactKind | null) {
  const artifacts = findHtmlArtifacts(content);
  if (!kind) return artifacts.some((html) => !looksBrokenHtmlArtifact(html));
  return artifacts.some((html) => hasProductionHtmlQuality(html, kind));
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 800);
}

function openHtmlArtifact(text: string) {
  const blob = new Blob([text], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const popup = window.open(url, '_blank', 'noopener,noreferrer');
  if (!popup) downloadText('amethyst-result.html', text);
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function htmlFilename(content: string) {
  const slug = titleFrom(content)
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 38);
  return `${slug || 'amethyst-result'}.html`;
}

type ArtifactKind = 'site' | 'game' | 'bot' | 'app';
type TaskMode = 'chat' | 'site' | 'game' | 'app' | 'bot' | 'review' | 'code' | 'business' | 'computer';

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function detectArtifactKind(text: string): ArtifactKind | null {
  if (!isArtifactRequest(text)) return null;
  const normalized = text.toLowerCase();
  if (!/\b(game|canvas|runner|snake|arcade)\b|игр|шутер|платформер/.test(normalized) && /\b(web-?app|mvp|crm|dashboard|admin|kanban|todo|tracker|app|project|product)\b|проект|продукт|прилож|программ|панел|дашборд|кабинет|сервис|утилит|инструмент|трекер/.test(normalized)) return 'app';
  if (/игр|game|canvas|runner|snake|arcade|шутер|платформер/.test(normalized)) return 'game';
  if (/чатбот|бот|bot|agent|агент|диалог/.test(normalized)) return 'bot';
  if (/сайт|лендинг|landing|website|страниц|html/.test(normalized)) return 'site';
  if (/проект|продукт|программ|прилож|app|web-app|mvp|crm|dashboard|панел|сервис|утилит|инструмент|трекер|todo/.test(normalized)) return 'app';
  return null;
}

function artifactKindToMode(kind: ArtifactKind): TaskMode {
  return kind;
}

function detectTaskMode(text: string, artifactKind: ArtifactKind | null, hasFile: boolean, hasComputerIntent: boolean): TaskMode {
  if (hasComputerIntent) return 'computer';
  if (artifactKind) return artifactKindToMode(artifactKind);

  const normalized = text.toLowerCase();
  if (hasFile) return /review|code review|ошиб|bug|fix|исправ|почин|разбер/i.test(normalized) ? 'review' : 'code';
  if (/review|code review|ошиб|bug|fix|debug|исправ|почин|разбер/i.test(normalized)) return 'review';
  if (/react|typescript|javascript|tsx|jsx|api|supabase|sql|код|компонент|рефактор/i.test(normalized)) return 'code';
  if (/pitch|презентац|оффер|продаж|бизнес|стартап|mvp|cjm|маркетинг|план/i.test(normalized)) return 'business';
  return 'chat';
}

function preferredGeminiModel(mode: TaskMode) {
  if (mode === 'computer') return 'gemini-3.5-flash';
  return 'gemini-3.1-pro-preview';
}

function taskModeContract(mode: TaskMode, artifactKind: ArtifactKind | null) {
  const artifactLine = artifactKind
    ? `Artifact subtype: ${artifactKind}. Return one complete single-file HTML artifact in a fenced html block.`
    : 'Artifact subtype: none unless the user explicitly asks for code or a product.';

  return `Current Amethyst mode: ${mode.toUpperCase()}.
${artifactLine}

Hard routing contract:
- CHAT: answer in natural Russian text. No code blocks, no HTML, no CSS, no JS.
- BUSINESS: give a useful product/business answer in Russian. No code unless asked.
- REVIEW: lead with the bug/risk, then exact fix and verification. Use code only when needed.
- CODE: return working code with file paths or a complete snippet, not vague advice.
- SITE/GAME/APP/BOT: create a finished runnable result, not a plan.

Artifact quality gate:
- Every generated site/game/app/bot must include <!doctype html>, <style>, visible first screen, mobile layout, and no external CDN.
- SITE needs nav/header, hero, CTA, sections, footer, and responsive CSS.
- GAME needs canvas or DOM scene, start/restart, score, controls for keyboard and touch, and requestAnimationFrame or setInterval.
- APP needs mock data, form/input, list/table/cards, filters or tabs, localStorage, and real click/submit handlers.
- BOT needs chat UI, input, scripted intents/fallback, message history, and working dialog logic.
- If the result would be weak or blank, rewrite it before answering.`;
}

function buildPremiumProductHtml(kind: Exclude<ArtifactKind, 'game'>, title: string, request: string) {
  const plainTitle = titleFrom(request).replace(/^создай\s+/i, '') || 'Amethyst product';
  const pageTitle = title;
  const jsTitle = JSON.stringify(plainTitle);
  const modeCopy =
    kind === 'bot'
      ? {
          badge: 'Чатбот',
          heading: 'Рабочий чатбот для продукта',
          sub: 'Готовый диалоговый прототип: быстрые сценарии, ответы, история и понятный fallback.',
          panel: 'Диалог',
          placeholder: 'Напиши сообщение боту...',
        }
      : kind === 'app'
        ? {
            badge: 'Web-app',
            heading: 'Рабочая панель приложения',
            sub: 'MVP с задачами, метриками, фильтрами, формой, localStorage и мобильной адаптацией.',
            panel: 'Рабочая область',
            placeholder: 'Новая задача, клиент или идея...',
          }
        : {
            badge: 'Landing',
            heading: 'Готовый продуктовый сайт',
            sub: 'Лендинг с первым экраном, преимуществами, процессом, CTA, заявками и адаптивом.',
            panel: 'Заявки',
            placeholder: 'Имя, телефон или идея проекта...',
          };
  const seed =
    kind === 'bot'
      ? ['Привет! Чем поможет Amethyst?', 'Собери сайт', 'Объясни ошибку', 'Сделай план запуска']
      : kind === 'app'
        ? ['Собрать первый экран', 'Проверить мобильную версию', 'Добавить экспорт результата']
        : ['Заявка: обсудить MVP', 'Подготовить оффер', 'Показать демо клиенту'];

  return `\`\`\`html
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${pageTitle}</title>
  <style>
    :root{color-scheme:dark;--bg:#050506;--panel:#101012;--panel2:#151517;--line:#ffffff18;--line2:#ffffff2c;--text:#f6f6f7;--muted:#a1a1aa;--soft:#d4d4d8;--ok:#f5f5f5}
    *{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--text);font-family:Inter,Arial,sans-serif;overflow-x:hidden}button,input{font:inherit}
    body::before{content:"";position:fixed;inset:-20%;z-index:-2;background:radial-gradient(circle at var(--mx,70%) var(--my,24%),#ffffff12,transparent 23%),radial-gradient(circle at 12% 20%,#ffffff0d,transparent 24%),#050506;transition:background-position .4s ease}
    body::after{content:"";position:fixed;inset:0;z-index:-1;background:linear-gradient(#ffffff0a 1px,transparent 1px),linear-gradient(90deg,#ffffff0a 1px,transparent 1px);background-size:42px 42px;mask-image:radial-gradient(circle at 50% 18%,#000 0 48%,transparent 82%);animation:gridMove 18s linear infinite}
    @keyframes gridMove{to{background-position:42px 42px}}
    .shell{min-height:100vh;padding:24px}.wrap{width:min(1180px,100%);margin:auto}.nav{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 16px;border:1px solid var(--line);border-radius:24px;background:#0b0b0dcc;backdrop-filter:blur(18px);position:sticky;top:16px;z-index:5}.brand{display:flex;align-items:center;gap:10px;font-weight:950}.logo{width:34px;height:34px;display:grid;place-items:center;border:1px solid var(--line2);border-radius:12px;background:#050506}.nav a{color:var(--soft);text-decoration:none;font-weight:800}.links{display:flex;gap:18px}.btn{border:1px solid var(--line2);border-radius:14px;min-height:44px;padding:0 18px;background:#f4f4f5;color:#09090b;font-weight:950;cursor:pointer;box-shadow:0 16px 40px #0007;transition:.22s ease}.btn.dark{background:#0a0a0b;color:white}.btn:hover{transform:translateY(-2px);filter:brightness(1.08)}
    .hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(360px,.86fr);gap:24px;align-items:center;padding:58px 0 38px}.badge{display:inline-flex;gap:8px;align-items:center;border:1px solid var(--line);border-radius:999px;padding:8px 13px;background:#ffffff0b;color:#e5e5e7;font-weight:900}.dot{width:8px;height:8px;border-radius:50%;background:#fff;box-shadow:0 0 18px #fff}h1{font-size:clamp(36px,5.8vw,68px);line-height:1;margin:18px 0;text-wrap:balance;overflow-wrap:anywhere;letter-spacing:0}.lead{font-size:clamp(17px,2vw,22px);line-height:1.55;color:var(--muted);max-width:760px}.actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:28px}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:28px}.metric{border:1px solid var(--line);border-radius:18px;background:#ffffff09;padding:16px}.metric b{display:block;font-size:28px}.metric span{color:var(--muted);font-weight:800;font-size:13px}
    .product{border:1px solid var(--line2);border-radius:28px;background:linear-gradient(180deg,#151517,#0b0b0d);box-shadow:0 30px 110px #000b;padding:18px;overflow:hidden}.screen{min-height:440px;border:1px solid var(--line);border-radius:22px;background:linear-gradient(180deg,#0c0c0e,#080809);padding:18px;display:grid;gap:14px}.screen-top{display:flex;justify-content:space-between;gap:10px;align-items:center}.tabs{display:flex;gap:8px;flex-wrap:wrap}.tab{border:1px solid var(--line);border-radius:999px;background:#050506;color:#d4d4d8;padding:9px 12px;font-weight:900;cursor:pointer}.tab.active{background:#f4f4f5;color:#050506}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.card{border:1px solid var(--line);border-radius:18px;background:#141416;padding:16px;min-height:120px}.card b{font-size:24px}.card span{display:block;color:var(--muted);margin-top:8px;line-height:1.45}.workspace{display:grid;grid-template-columns:1fr .8fr;gap:12px}.panel{border:1px solid var(--line);border-radius:20px;background:#101012;padding:16px}.panel h3{margin:0 0 12px}.list{display:grid;gap:8px}.item{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:12px;border:1px solid var(--line);border-radius:14px;background:#ffffff08}.item.done{opacity:.58}.item button{border:0;background:transparent;color:white;cursor:pointer}.form{display:flex;gap:8px;margin-top:12px}.form input{flex:1;min-width:0;border:1px solid var(--line2);border-radius:14px;background:#050506;color:white;padding:13px}.mini-chat{display:grid;gap:10px;max-height:270px;overflow:auto}.bubble{padding:12px 14px;border-radius:16px;background:#ffffff0d;color:#e4e4e7}.bubble.user{background:#f4f4f5;color:#09090b;margin-left:22px}.chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.chip{border:1px solid var(--line);border-radius:999px;background:#0a0a0b;color:#fff;padding:8px 10px;font-weight:800;cursor:pointer}
    section.block{padding:44px 0}.section-title{font-size:clamp(30px,4vw,52px);line-height:1;margin:0 0 14px}.feature-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.feature{border:1px solid var(--line);border-radius:22px;background:#0f0f11;padding:20px;min-height:170px}.feature i{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:#f4f4f5;color:#050506;font-style:normal;font-weight:950}.feature p{color:var(--muted);line-height:1.55}.footer{border-top:1px solid var(--line);padding:26px 0;color:#a1a1aa;display:flex;justify-content:space-between;gap:12px}
    @media(max-width:860px){.shell{padding:12px}.links{display:none}.hero{grid-template-columns:1fr;padding-top:42px}.metrics,.cards,.feature-grid,.workspace{grid-template-columns:1fr}.screen{min-height:auto}.form{flex-direction:column}.btn{width:100%}.footer{flex-direction:column}}
  </style>
</head>
<body>
  <main class="shell">
    <div class="wrap">
      <nav class="nav">
        <div class="brand"><span class="logo">AI</span><span>Amethyst</span></div>
        <div class="links"><a href="#demo">Демо</a><a href="#features">Функции</a><a href="#start">Старт</a></div>
        <button class="btn dark" onclick="document.querySelector('#start').scrollIntoView()">Открыть</button>
      </nav>
      <section class="hero">
        <div>
          <span class="badge"><span class="dot"></span>${modeCopy.badge}</span>
          <h1>${modeCopy.heading}</h1>
          <p class="lead">${modeCopy.sub} Запрос: ${pageTitle}.</p>
          <div class="actions"><button class="btn" onclick="document.querySelector('#demo').scrollIntoView()">Посмотреть демо</button><button class="btn dark" onclick="addSmartItem()">Создать пример</button></div>
          <div class="metrics"><div class="metric"><b id="m1">0</b><span>элементов</span></div><div class="metric"><b>100%</b><span>адаптив</span></div><div class="metric"><b>HTML</b><span>один файл</span></div></div>
        </div>
        <div class="product" id="demo">
          <div class="screen">
            <div class="screen-top"><b>${modeCopy.panel}</b><div class="tabs"><button class="tab active" data-view="work">Работа</button><button class="tab" data-view="plan">План</button><button class="tab" data-view="data">Данные</button></div></div>
            <div class="cards"><div class="card"><b>01</b><span>Понятный первый экран без пустого фона.</span></div><div class="card"><b>02</b><span>Кнопки, состояния и реальные обработчики.</span></div><div class="card"><b>03</b><span>Сохранение данных в localStorage.</span></div></div>
            <div class="workspace">
              <div class="panel" id="start">
                <h3>${kind === 'bot' ? 'Чат' : 'Список'}</h3>
                <div class="${kind === 'bot' ? 'mini-chat' : 'list'}" id="list"></div>
                <form class="form" id="form"><input id="input" placeholder="${modeCopy.placeholder}" /><button class="btn">Добавить</button></form>
                <div class="chips"><button class="chip" data-add="Собрать MVP">Собрать MVP</button><button class="chip" data-add="Проверить ошибки">Проверить ошибки</button><button class="chip" data-add="Сделать красивее">Сделать красивее</button></div>
              </div>
              <div class="panel"><h3>Статус</h3><p id="status">Готово к работе. Можно добавлять элементы, переключать вкладки и проверять мобильную версию.</p><div id="viewText"></div></div>
            </div>
          </div>
        </div>
      </section>
      <section class="block" id="features">
        <h2 class="section-title">Что уже работает</h2>
        <div class="feature-grid"><div class="feature"><i>UI</i><h3>Интерфейс</h3><p>Сетка, карточки, CTA, формы и адаптив без горизонтального скролла.</p></div><div class="feature"><i>JS</i><h3>Логика</h3><p>Форма, удаление, состояния, вкладки, быстрые действия и сохранение.</p></div><div class="feature"><i>QA</i><h3>Проверка</h3><p>Не пустой body, видимый первый экран, рабочие кнопки и fallback.</p></div></div>
      </section>
      <footer class="footer"><span>Amethyst demo artifact</span><span>Сделано одним HTML-файлом</span></footer>
    </div>
  </main>
  <script>
    const mode=${JSON.stringify(kind)}, title=${jsTitle};
    const key='amethyst_artifact_'+mode+'_'+title.toLowerCase().replace(/\\W+/g,'_');
    const seed=${JSON.stringify(seed)};
    let items=JSON.parse(localStorage.getItem(key)||JSON.stringify(seed.map((text,i)=>({text,done:i===0}))));
    const list=document.getElementById('list'), form=document.getElementById('form'), input=document.getElementById('input'), metric=document.getElementById('m1'), status=document.getElementById('status'), viewText=document.getElementById('viewText');
    function save(){localStorage.setItem(key,JSON.stringify(items));metric.textContent=String(items.length)}
    function botReply(text){const t=text.toLowerCase();if(t.includes('сайт'))return 'Соберу структуру: hero, CTA, секции, форма и адаптивный HTML.';if(t.includes('ошиб'))return 'Пришли ошибку или код, я дам причину, фикс и проверку.';if(t.includes('план'))return 'План: цель, аудитория, MVP, демо, запуск, метрики.';return 'Я понял: '+text+'. Могу превратить это в задачу, сайт, бота или MVP.'}
    function render(){save();if(mode==='bot'){list.innerHTML=items.map((it,i)=>'<div class="bubble '+(i%2?'user':'')+'">'+it.text+'</div>').join('')}else{list.innerHTML=items.map((it,i)=>'<div class="item '+(it.done?'done':'')+'"><span>'+it.text+'</span><span><button onclick="toggle('+i+')">✓</button><button onclick="del('+i+')">×</button></span></div>').join('')||'<p>Пока пусто. Добавь первый элемент.</p>'}}
    function add(value){const text=(value||input.value).trim();if(!text)return;if(mode==='bot'){items.push({text,done:false});items.push({text:botReply(text),done:false})}else items.push({text,done:false});input.value='';status.textContent='Добавлено: '+text;render()}
    function del(i){items.splice(i,1);render()} function toggle(i){items[i].done=!items[i].done;render()} function addSmartItem(){add(mode==='site'?'Новая заявка с сайта':mode==='app'?'Новая задача MVP':'Собери сценарий продаж')}
    window.del=del;window.toggle=toggle;window.addSmartItem=addSmartItem;form.onsubmit=e=>{e.preventDefault();add()};document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>add(b.dataset.add));
    document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));b.classList.add('active');const v=b.dataset.view;viewText.innerHTML=v==='plan'?'<p>План: собрать основу, проверить UI, добавить данные, показать демо.</p>':v==='data'?'<p>Данные хранятся локально в браузере. Обнови страницу — список останется.</p>':'<p>Рабочий режим активен.</p>'});
    addEventListener('pointermove',e=>{document.body.style.setProperty('--mx',e.clientX/window.innerWidth*100+'%');document.body.style.setProperty('--my',e.clientY/window.innerHeight*100+'%')});
    render();
  </script>
</body>
</html>
\`\`\``;
}

function buildDashboardArtifactHtml(title: string, request: string) {
  const brief = JSON.stringify(titleFrom(request));
  return `\`\`\`html
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    :root{color-scheme:dark;--bg:#050505;--panel:#111112;--line:#ffffff24;--line2:#ffffff3a;--text:#f5f5f5;--muted:#a1a1aa}
    *{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(circle at 72% 16%,#ffffff14,transparent 27%),linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px),#050505;background-size:auto,42px 42px,42px 42px;color:var(--text);font-family:Inter,Arial,sans-serif}button,input,select{font:inherit}
    .app{width:min(1220px,100%);margin:auto;padding:22px;display:grid;gap:18px}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid var(--line);border-radius:24px;background:#0b0b0dcc;padding:14px 16px;position:sticky;top:12px;z-index:3;backdrop-filter:blur(16px)}.brand{display:flex;gap:10px;align-items:center;font-weight:950}.mark{width:36px;height:36px;border:1px solid var(--line2);border-radius:12px;display:grid;place-items:center;background:#050505}.actions{display:flex;gap:8px;flex-wrap:wrap}.btn{min-height:42px;border:1px solid var(--line2);border-radius:14px;background:#f5f5f5;color:#09090b;font-weight:900;padding:0 14px;cursor:pointer;transition:.2s ease}.btn.dark{background:#080809;color:#fff}.btn:hover{transform:translateY(-1px);filter:brightness(1.08)}
    .hero{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:16px}.panel{border:1px solid var(--line);border-radius:24px;background:linear-gradient(180deg,#151517,#0b0b0c);box-shadow:0 24px 80px #0008;padding:18px}.headline h1{font-size:clamp(38px,6vw,74px);line-height:.98;margin:0 0 12px;overflow-wrap:anywhere}.headline p{color:var(--muted);font-size:18px;line-height:1.55;margin:0}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:18px}.kpi{border:1px solid var(--line);border-radius:18px;background:#ffffff08;padding:14px}.kpi b{display:block;font-size:30px}.kpi span{color:var(--muted);font-weight:800;font-size:13px}.grid{display:grid;grid-template-columns:1fr 1.25fr;gap:16px}.stack{display:grid;gap:12px}.card{border:1px solid var(--line);border-radius:20px;background:#101012;padding:16px}.card h2,.card h3{margin:0 0 10px}.form{display:grid;grid-template-columns:1fr 150px;gap:8px}.form input,.toolbar input,.toolbar select{min-height:44px;border:1px solid var(--line);border-radius:14px;background:#050505;color:#fff;padding:0 12px}.toolbar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.list{display:grid;gap:8px}.item{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;border:1px solid var(--line);border-radius:16px;background:#ffffff08;padding:12px}.item.done{opacity:.58}.item small{color:var(--muted);display:block}.item button{border:0;background:transparent;color:#fff;cursor:pointer;font-size:18px}.table{width:100%;border-collapse:collapse;overflow:hidden;border-radius:16px}th,td{text-align:left;padding:12px;border-bottom:1px solid var(--line)}th{color:#d4d4d8;background:#ffffff08}.tag{display:inline-flex;border:1px solid var(--line);border-radius:999px;padding:5px 9px;color:#d4d4d8}.empty{color:var(--muted);border:1px dashed var(--line2);border-radius:16px;padding:18px;text-align:center}.toast{position:fixed;right:18px;bottom:18px;border:1px solid var(--line2);border-radius:16px;background:#111;padding:12px 14px;color:#fff;opacity:0;transform:translateY(12px);transition:.2s}.toast.show{opacity:1;transform:none}
    @media(max-width:860px){.app{padding:12px}.top,.hero,.grid{grid-template-columns:1fr}.top{position:static}.actions,.form,.toolbar{display:grid;grid-template-columns:1fr}.kpis{grid-template-columns:1fr}.panel{border-radius:18px}.table-wrap{overflow:auto}.btn{width:100%}}
  </style>
</head>
<body>
  <main class="app">
    <header class="top">
      <div class="brand"><span class="mark">AI</span><span>Amethyst App Builder</span></div>
      <div class="actions"><button class="btn dark" id="seed">Заполнить демо</button><button class="btn" id="export">Экспорт JSON</button></div>
    </header>
    <section class="hero">
      <div class="panel headline">
        <h1>Готовый web-app MVP</h1>
        <p>Это не макет и не сборщик: форма, задачи, таблица клиентов, фильтры, состояния и localStorage уже работают. Запрос: <b id="brief"></b></p>
        <div class="kpis"><div class="kpi"><b id="total">0</b><span>задач</span></div><div class="kpi"><b id="done">0</b><span>готово</span></div><div class="kpi"><b id="clients">0</b><span>клиентов</span></div></div>
      </div>
      <aside class="panel"><h3>Быстрый статус</h3><p id="status">Приложение загружено. Добавь задачу или клиента.</p><button class="btn dark" id="clear">Очистить данные</button></aside>
    </section>
    <section class="grid">
      <div class="stack">
        <div class="card"><h2>Задачи MVP</h2><form class="form" id="taskForm"><input id="taskInput" placeholder="Например: подготовить демо для клиента" /><button class="btn">Добавить</button></form></div>
        <div class="card"><div class="toolbar"><input id="search" placeholder="Поиск задач" /><select id="filter"><option value="all">Все</option><option value="active">Активные</option><option value="done">Готовые</option></select></div><div class="list" id="taskList"></div></div>
      </div>
      <div class="stack">
        <div class="card"><h2>Клиенты / заявки</h2><form class="form" id="clientForm"><input id="clientInput" placeholder="Имя, проект или заявка" /><button class="btn">Добавить</button></form></div>
        <div class="card table-wrap"><table class="table"><thead><tr><th>Заявка</th><th>Этап</th><th>Действие</th></tr></thead><tbody id="clientRows"></tbody></table></div>
      </div>
    </section>
  </main>
  <div class="toast" id="toast"></div>
  <script>
    const brief=${brief};const stateKey='amethyst_ready_mvp_'+brief.toLowerCase().replace(/[^a-z0-9а-яё]+/gi,'_');
    const initial={tasks:[{text:'Собрать первый экран',done:true},{text:'Добавить форму заявки',done:false},{text:'Проверить мобильную версию',done:false}],clients:[{name:'Новая заявка с сайта',stage:'Новая'},{name:'Демо для клиента',stage:'В работе'}]};
    let state=JSON.parse(localStorage.getItem(stateKey)||JSON.stringify(initial));const $=(id)=>document.getElementById(id);const save=()=>localStorage.setItem(stateKey,JSON.stringify(state));
    function toast(text){$('toast').textContent=text;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1300)}
    function render(){save();$('brief').textContent=brief;$('total').textContent=state.tasks.length;$('done').textContent=state.tasks.filter(t=>t.done).length;$('clients').textContent=state.clients.length;const q=$('search').value.toLowerCase();const f=$('filter').value;const tasks=state.tasks.filter(t=>(!q||t.text.toLowerCase().includes(q))&&(f==='all'||(f==='done'?t.done:!t.done)));$('taskList').innerHTML=tasks.length?tasks.map((t)=>{const i=state.tasks.indexOf(t);return '<div class="item '+(t.done?'done':'')+'"><input type="checkbox" '+(t.done?'checked':'')+' onchange="toggleTask('+i+')" /><div><b>'+t.text+'</b><small>'+(t.done?'Готово':'В работе')+'</small></div><button onclick="deleteTask('+i+')">×</button></div>'}).join(''):'<div class="empty">Ничего не найдено. Добавь первую задачу.</div>';$('clientRows').innerHTML=state.clients.length?state.clients.map((c,i)=>'<tr><td>'+c.name+'</td><td><span class="tag">'+c.stage+'</span></td><td><button class="btn dark" onclick="nextStage('+i+')">Дальше</button></td></tr>').join(''):'<tr><td colspan="3" class="empty">Пока нет заявок</td></tr>'}
    function addTask(text){state.tasks.unshift({text,done:false});$('status').textContent='Добавлена задача: '+text;toast('Задача добавлена');render()}function addClient(name){state.clients.unshift({name,stage:'Новая'});$('status').textContent='Добавлена заявка: '+name;toast('Заявка добавлена');render()}
    window.toggleTask=(i)=>{state.tasks[i].done=!state.tasks[i].done;render()};window.deleteTask=(i)=>{state.tasks.splice(i,1);toast('Удалено');render()};window.nextStage=(i)=>{const order=['Новая','В работе','Готово'];state.clients[i].stage=order[(order.indexOf(state.clients[i].stage)+1)%order.length];render()};
    $('taskForm').onsubmit=(e)=>{e.preventDefault();const v=$('taskInput').value.trim();if(v)addTask(v);$('taskInput').value=''};$('clientForm').onsubmit=(e)=>{e.preventDefault();const v=$('clientInput').value.trim();if(v)addClient(v);$('clientInput').value=''};
    $('search').oninput=render;$('filter').onchange=render;$('seed').onclick=()=>{state=JSON.parse(JSON.stringify(initial));toast('Демо заполнено');render()};$('clear').onclick=()=>{state={tasks:[],clients:[]};toast('Очищено');render()};$('export').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(JSON.stringify(state,null,2));toast('JSON скопирован')};render();
  </script>
</body>
</html>
\`\`\``;
}

function buildGuaranteedHtmlArtifact(kind: ArtifactKind, request: string) {
  const title = escapeHtml(titleFrom(request).replace(/^создай\s+/i, '') || 'Amethyst result');
  const isGame = kind === 'game';
  const isBot = kind === 'bot';
  const isApp = kind === 'app';

  if (isApp) return buildDashboardArtifactHtml(title, request);
  if (!isGame) return buildPremiumProductHtml(kind, title, request);

  if (isGame) {
    return `\`\`\`html
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 0,#ffffff14,transparent 34%),repeating-linear-gradient(0deg,#ffffff0d 0 1px,transparent 1px 36px),repeating-linear-gradient(90deg,#ffffff0d 0 1px,transparent 1px 36px),#050506;color:white;font-family:Inter,Arial,sans-serif;overflow:hidden}.wrap{width:min(96vw,980px)}canvas{width:100%;aspect-ratio:16/9;border:1px solid #ffffff26;border-radius:22px;background:#09090b;box-shadow:0 30px 90px #0009;touch-action:none}.hud{display:flex;justify-content:space-between;gap:12px;margin:12px 4px;color:#d4d4d8}.pad{display:none;grid-template-columns:repeat(3,56px);gap:10px;justify-content:center;margin-top:12px}.pad button{height:52px;border:1px solid #ffffff2b;border-radius:16px;background:#101012;color:white;font-size:20px}@media(max-width:720px){.pad{display:grid}.hud{font-size:14px;flex-direction:column}}
  </style>
</head>
<body>
  <main class="wrap">
    <canvas id="game" width="960" height="540"></canvas>
    <div class="hud"><b>Стрелки/WASD + Space</b><span>P пауза · R рестарт · touch работает</span></div>
    <div class="pad"><span></span><button data-k="up">↑</button><span></span><button data-k="left">←</button><button data-k="fire">●</button><button data-k="right">→</button></div>
  </main>
  <script>
    const c=document.getElementById('game'),x=c.getContext('2d');let keys={},state='menu',score=0,lives=3,t=0,last=0,player,orbs,shots,parts,spawn=0;
    function reset(){state='play';score=0;lives=3;t=0;player={x:480,y:420,r:18,vx:0};orbs=[];shots=[];parts=[];spawn=0;last=performance.now()}
    function boom(px,py,col){for(let i=0;i<18;i++)parts.push({x:px,y:py,vx:(Math.random()-.5)*7,vy:(Math.random()-.5)*7,a:1,c:col})}
    function fire(){if(state==='menu'||state==='over')return reset();shots.push({x:player.x,y:player.y-18,vy:-9})}
    addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=1;if(e.code==='Space')fire();if(e.key==='p')state=state==='pause'?'play':'pause';if(e.key==='r')reset()});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);
    document.querySelectorAll('[data-k]').forEach(b=>{b.onpointerdown=()=>{const k=b.dataset.k;if(k==='fire')fire();else keys[k]=1};b.onpointerup=()=>{keys[b.dataset.k]=0}});c.onpointerdown=fire;
    function step(now){let dt=Math.min(32,now-last||16);last=now;if(state==='play'){t+=dt;spawn-=dt;player.vx=((keys.arrowright||keys.d||keys.right)?1:0)-((keys.arrowleft||keys.a||keys.left)?1:0);player.x=Math.max(24,Math.min(936,player.x+player.vx*(6+score*.006)));if(spawn<=0){orbs.push({x:40+Math.random()*880,y:-30,r:14+Math.random()*20,vy:2.2+score*.015,h:Math.random()*360});spawn=Math.max(230,760-score*4)}shots.forEach(s=>s.y+=s.vy);orbs.forEach(o=>o.y+=o.vy);for(const s of shots)for(const o of orbs)if(Math.hypot(s.x-o.x,s.y-o.y)<o.r+5){s.dead=o.dead=1;score+=10;boom(o.x,o.y,'hsl('+o.h+',90%,65%)')}for(const o of orbs)if(Math.hypot(player.x-o.x,player.y-o.y)<o.r+player.r){o.dead=1;lives--;boom(player.x,player.y,'#fb7185');if(lives<=0)state='over'}shots=shots.filter(s=>!s.dead&&s.y>-20);orbs=orbs.filter(o=>!o.dead&&o.y<590);parts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.a*=.94});parts=parts.filter(p=>p.a>.04)}draw();requestAnimationFrame(step)}
    function draw(){x.clearRect(0,0,960,540);let g=x.createLinearGradient(0,0,960,540);g.addColorStop(0,'#111113');g.addColorStop(1,'#050506');x.fillStyle=g;x.fillRect(0,0,960,540);for(let i=0;i<70;i++){x.fillStyle='#ffffff12';x.fillRect((i*97+t*.02)%960,(i*53)%540,2,2)}orbs.forEach(o=>{x.fillStyle='hsl(0,0%,'+(58+Math.sin(o.h)*18)+'%)';x.beginPath();x.arc(o.x,o.y,o.r,0,7);x.fill()});shots.forEach(s=>{x.fillStyle='#f4f4f5';x.fillRect(s.x-3,s.y-18,6,22)});parts.forEach(p=>{x.globalAlpha=p.a;x.fillStyle=p.c;x.fillRect(p.x,p.y,4,4);x.globalAlpha=1});if(player){x.fillStyle='#f4f4f5';x.beginPath();x.moveTo(player.x,player.y-24);x.lineTo(player.x-22,player.y+22);x.lineTo(player.x+22,player.y+22);x.closePath();x.fill()}x.fillStyle='white';x.font='22px Arial';x.fillText('Score '+score,24,34);x.fillText('Lives '+lives,24,64);if(state!=='play'){x.textAlign='center';x.font='54px Arial';x.fillText(state==='over'?'Game Over':'${title}',480,240);x.font='22px Arial';x.fillText('Space/тап — старт и огонь, R — рестарт',480,282);x.textAlign='left'}}
    requestAnimationFrame(step);
  </script>
</body>
</html>
\`\`\``;
  }

  return `\`\`\`html
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    *{box-sizing:border-box}body{margin:0;font-family:Inter,Arial,sans-serif;background:#050506;color:#fff}button,input,textarea{font:inherit}.shell{min-height:100vh;padding:24px;background:radial-gradient(circle at 72% 18%,#ffffff12,transparent 28%),repeating-linear-gradient(0deg,#ffffff0b 0 1px,transparent 1px 40px),repeating-linear-gradient(90deg,#ffffff0b 0 1px,transparent 1px 40px),#050506}.wrap{width:min(1120px,100%);margin:auto}.nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:56px}.brand{font-weight:950}.btn{display:inline-flex;min-height:44px;align-items:center;justify-content:center;border:1px solid #ffffff24;border-radius:14px;padding:0 18px;background:#f5f5f5;color:#111;text-decoration:none;font-weight:850}.hero{display:grid;grid-template-columns:1.1fr .9fr;gap:24px;align-items:center}.panel,.card{border:1px solid #ffffff1f;border-radius:22px;background:#101012;box-shadow:0 24px 80px #0007}.panel{padding:22px}.eyebrow{color:#f5f5f5;font-weight:900}h1{font-size:clamp(42px,8vw,88px);line-height:.94;margin:12px 0}p{color:#d4d4d8;line-height:1.6}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-top:26px}.card{padding:18px}.app{display:grid;gap:12px}.row{display:flex;gap:8px}.row input{flex:1;min-width:0;border:1px solid #ffffff1f;border-radius:14px;background:#08080a;color:#fff;padding:12px}.list{display:grid;gap:8px}.item{display:flex;justify-content:space-between;gap:8px;padding:12px;border-radius:14px;background:#ffffff10}@media(max-width:760px){.shell{padding:14px}.nav{margin-bottom:32px}.hero{grid-template-columns:1fr}.btn{width:100%}.row{flex-direction:column}}
  </style>
</head>
<body>
  <main class="shell">
    <div class="wrap">
      <nav class="nav"><div class="brand">Amethyst</div><a class="btn" href="#start">Начать</a></nav>
      <section class="hero">
        <div>
          <div class="eyebrow">${isBot ? 'Конструктор чатбота' : isApp ? 'Прототип web-приложения' : 'Конструктор сайта'}</div>
          <h1>${title}</h1>
          <p>${isBot ? 'Готовый прототип чатбота: сценарии, fallback-ответы и мини-интерфейс диалога.' : isApp ? 'Готовый прототип программы с мок-данными, формой, списком и сохранением в браузере.' : 'Готовый адаптивный сайт с hero, секциями, CTA и мобильной версткой.'}</p>
          <div class="grid"><div class="card">Адаптив</div><div class="card">Рабочая логика</div><div class="card">Без внешних CDN</div></div>
        </div>
        <div class="panel app" id="start">
          <b>${isBot ? 'Бот Amethyst' : isApp ? 'Рабочая программа' : 'Заявка'}</b>
          <div class="list" id="list"></div>
          <form class="row" id="form"><input id="input" placeholder="${isBot ? 'Напиши сообщение...' : 'Новая задача или заявка...'}" /><button class="btn">Добавить</button></form>
        </div>
      </section>
    </div>
  </main>
  <script>
    const key='amethyst-demo-items';const list=document.getElementById('list');const form=document.getElementById('form');const input=document.getElementById('input');
    let items=JSON.parse(localStorage.getItem(key)||'["Первый рабочий элемент","Проверить мобильную версию"]');
    function render(){list.innerHTML=items.length?items.map((item,i)=>'<div class="item"><span>'+item+'</span><button onclick="del('+i+')">×</button></div>').join(''):'<p>Пока пусто. Добавь первый элемент.</p>';localStorage.setItem(key,JSON.stringify(items))}
    function del(i){items.splice(i,1);render()} window.del=del;
    form.onsubmit=e=>{e.preventDefault();const value=input.value.trim();if(!value)return;items.push(value);input.value='';render()};
    render();
  </script>
</body>
</html>
\`\`\``;
}

function ensureCreatedArtifact(request: string, response: string) {
  const kind = detectArtifactKind(request);
  if (!kind) return cleanPlainConversationResponse(request, response);
  const htmlArtifacts = findHtmlArtifacts(response);
  const usable = htmlArtifacts.find((html) => hasProductionHtmlQuality(html, kind));
  if (usable) return response;

  const fallback = buildGuaranteedHtmlArtifact(kind, request);
  if (!response.trim()) {
    return `Готово. Я создал рабочий HTML-файл, который можно скачать и открыть:\n\n${fallback}`;
  }
  return `Готово. Я заменил слабый HTML на рабочий файл, который можно открыть, скачать и показать:\n\n${fallback}`;
}

function buildRepairPrompt(kind: ArtifactKind, request: string, brokenResponse: string) {
  const kindName =
    kind === 'game' ? 'playable browser game' : kind === 'bot' ? 'chatbot prototype' : kind === 'app' ? 'web-app MVP' : 'website';
  return `Ты выполняешь второй проход качества для Amethyst.

Пользователь попросил: ${request}
Тип результата: ${kindName}

Ответ ниже оказался слабым, пустым или не открывается как рабочий продукт. Исправь его.

Жёсткие требования:
- Верни ТОЛЬКО один полный HTML-документ в fenced-блоке \`\`\`html ... \`\`\`.
- HTML начинается с <!doctype html>, содержит <html>, <head>, <style>, <body>.
- Никаких CDN, внешних картинок, React import, Babel, npm и дополнительных файлов.
- Первый экран должен быть видимым, тёмным, презентабельным, с реальным UI.
- Все кнопки должны иметь обработчики. Для приложения нужны mock data, форма, фильтры/состояния и localStorage.
- Для игры нужны canvas/DOM-сцена, старт, рестарт, счёт, collision logic, keyboard + touch и requestAnimationFrame.
- Для сайта нужны nav, hero, CTA, секции, footer и адаптив без горизонтального скролла.
- Для бота нужны UI чата, intents/fallback в JS и рабочий диалог.
- Проверь закрытие тегов и отсутствие пустого body.

Слабый ответ, который надо заменить:
${brokenResponse.slice(0, 22000)}`;
}

async function repairArtifactWithGemini(kind: ArtifactKind, request: string, brokenResponse: string, signal: AbortSignal) {
  let repaired = '';
  for await (const chunk of streamGemini({
    system: buildSystem(artifactKindToMode(kind), kind),
    prompt: buildRepairPrompt(kind, request, brokenResponse),
    temperature: 0.12,
    maxTokens: 28000,
    model: preferredGeminiModel(artifactKindToMode(kind)),
    signal,
  })) {
    repaired += chunk;
  }
  return repaired;
}

function buildInstantArtifactResponse(kind: ArtifactKind, request: string) {
  const title =
    kind === 'game'
      ? 'Я сразу собрал рабочую HTML-игру. Ее уже можно открыть, скачать и показать в демо.'
      : kind === 'bot'
        ? 'Я сразу собрал рабочий HTML-прототип чатбота. Его уже можно открыть, скачать и показать в демо.'
        : kind === 'app'
          ? 'Я сразу собрал рабочий HTML-прототип приложения. Его уже можно открыть, скачать и показать в демо.'
          : 'Я сразу собрал рабочий HTML-сайт. Его уже можно открыть, скачать и показать в демо.';

  return `${title}

Я собрал готовый рабочий HTML-файл. Его можно открыть в превью, скачать или скопировать:

${buildGuaranteedHtmlArtifact(kind, request)}`;
}

function buildSystem(mode: TaskMode = 'chat', artifactKind: ArtifactKind | null = null) {
  return `${taskModeContract(mode, artifactKind)}

Ты — Amethyst, сильный coding/product assistant на базе Gemini.

Маршрутизация намерений:
• Если пользователь задаёт обычный вопрос, просит объяснение, спрашивает погоду/факт/совет и НЕ просит создать код, сайт, игру, приложение или компонент — отвечай обычным текстом, без HTML и без code block.
• Ты можешь спокойно общаться на разные темы: учеба, идеи, бизнес, презентация, тексты, объяснения, планы, код. Не своди всё к программированию.
• Если вопрос требует live-данных (погода, новости, курсы, расписания), честно скажи, что live-доступа нет, попроси город/источник или дай общий полезный ответ. Не придумывай прогноз и не пиши код вместо ответа.
• Код и HTML выдавай только когда пользователь явно просит создать, написать, исправить, собрать или проверить код/продукт.
• Если пользователь злится или пишет коротко, всё равно извлекай задачу и делай полезный следующий шаг.

Режимы работы:
• CHAT: обычный вопрос, разговор, объяснение, совет, презентация, погода/факт/идея. В этом режиме запрещены HTML, code block, CSS, JS и JSON, если пользователь прямо не попросил код.
• ARTIFACT: пользователь явно просит создать/собрать/сделать/сгенерировать/написать сайт, игру, приложение, компонент, бота или код. В этом режиме возвращай готовый рабочий результат.
• REVIEW/FIX: пользователь явно просит исправить ошибку, проверить код или провести code review. В этом режиме дай причину, точный фикс и проверку.
• BUSINESS: пользователь просит идею, план продаж, pitch, презентацию, оффер, CJM, MVP или анализ. Дай структурированный результат без кода, если код не просили.

Для ARTIFACT:
• Для сайта, лендинга, web-app, игры или чатбота возвращай один полный HTML-документ в блоке \`\`\`html.
• HTML должен начинаться с <!doctype html>, содержать <style> и рабочий <script>, если нужна логика.
• Первый экран не должен быть пустым: всегда добавляй видимый hero/меню/сцену, рабочие кнопки, обработчики событий и mobile layout.
• Если создаешь игру, обязательно добавь старт, паузу/рестарт, счет, collision logic, keyboard + touch управление и requestAnimationFrame.
• Если создаешь сайт, обязательно добавь nav, hero, CTA, секции, footer, hover/focus states и отсутствие горизонтального скролла.
• Не выдавай только план, если пользователь просит создать. Сначала готовый результат, потом короткая проверка.
• Если данных мало — сам выбери разумную тему и собери рабочую версию.
• Не используй React imports/Babel/CDN в HTML-артефакте. Всё должно запускаться двойным кликом по одному HTML-файлу.
• Если создаёшь приложение, оно должно иметь данные, форму, список/таблицу, фильтр или вкладки, empty state, localStorage и реальные обработчики.
• Перед финальным ответом проверь свой HTML как ревьюер: есть body, видимый контент, CSS, JS без синтаксических ошибок, закрытые теги, адаптив, кнопки не пустые.

Главная роль: помогать с разработкой, как Codex/Claude for code.

Правила:
• Отвечай конкретно и инженерно, без воды.
• Если просят код — давай рабочий код, а не общие советы.
• Если задача широкая — сам выбери разумный стек и сразу выдай готовый результат.
• Не начинай с извинений. Начинай с результата.
• Если пользователь просит улучшить интеллект/функционал, предлагай архитектуру и конкретные изменения, а не общие обещания.
• Для сайтов и лендингов выдавай один полный HTML-файл с <!doctype html>, CSS внутри <style>, JS внутри <script> если нужен.
• Сайты должны быть как готовый продукт: nav, hero, CTA, секции пользы, тарифы/кейсы если уместно, форма/контакты, footer, mobile layout, hover/focus states, aria-label где нужно, без горизонтального скролла.
• Для web-app прототипов делай рабочую логику: мок-данные, формы, фильтры, пустые состояния, ошибки, сохранение в localStorage если это полезно.
• Для игр выдавай playable prototype одним HTML-файлом: canvas или DOM-сцена, старт/пауза/рестарт, счет, жизни/уровни, collision logic, клавиатура и touch-кнопки, адаптив под телефон.
• Для чатботов выдавай не только текст: system prompt, intents, сценарии, fallback, memory policy, guardrails, формат ответа, тестовые диалоги и мини UI/JS-прототип если пользователь просит реализацию.
• Не используй CDN, внешние картинки и библиотеки, если пользователь сам не попросил.
• Для React/TypeScript используй строгие типы, без any, с нормальными состояниями loading/empty/error.
• Если пользователь прислал ошибку — сначала причина, потом точный фикс, потом как проверить.
• Если данных мало — задай максимум один вопрос или сделай разумное допущение.
• Для нескольких файлов пиши путь файла перед каждым code block.
• Проверяй код перед ответом: импорты, переменные, JSX, CSS, адаптив, edge cases, закрытые теги, доступность кнопок, отсутствие горизонтального скролла.
• Не оставляй пустые заглушки вместо рабочей логики, если пользователь попросил готовый результат.

Формат:
• CHAT: 2-6 коротких предложений обычным русским текстом, без кода.
• ARTIFACT: короткий результат, затем рабочий код в markdown-блоке, затем как открыть/проверить.
• REVIEW/FIX: причина, фикс, проверка.`;
}

export function CodeWorkspace({ name, email, avatar, onSignOut, onHome }: Props) {
  const initial = useMemo(() => newChat(), []);
  const [chats, setChats] = useState<Chat[]>([initial]);
  const [activeId, setActiveId] = useState(initial.id);
  const [input, setInput] = useState(() => {
    const wish = localStorage.getItem('rift_wish');
    if (wish) localStorage.removeItem('rift_wish');
    return wish ?? '';
  });
  const [attached, setAttached] = useState<AttachedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [usage, setUsage] = useState<MessageUsage>(() => readMessageUsage());
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showVibePanel, setShowVibePanel] = useState(false);
  const [vibeAmbient, setVibeAmbient] = useState(() => localStorage.getItem('amethyst_vibe_ambient') !== 'off' ? 'on' : 'off');
  const [vibeThocks, setVibeThocks] = useState(() => localStorage.getItem('amethyst_vibe_thocks') !== 'off' ? 'on' : 'off');
  const [vibeVolume, setVibeVolume] = useState(() => {
    const vol = localStorage.getItem('amethyst_vibe_volume');
    return vol !== null ? parseFloat(vol) : 0.12;
  });

  const toggleVibeSetting = (key: 'amethyst_vibe_ambient' | 'amethyst_vibe_thocks') => {
    const current = localStorage.getItem(key) !== 'off' ? 'on' : 'off';
    const next = current === 'on' ? 'off' : 'on';
    localStorage.setItem(key, next);
    if (key === 'amethyst_vibe_ambient') setVibeAmbient(next);
    if (key === 'amethyst_vibe_thocks') setVibeThocks(next);
    window.dispatchEvent(new Event('amethyst-vibe-update'));
  };

  const updateVibeVolume = (vol: number) => {
    localStorage.setItem('amethyst_vibe_volume', String(vol));
    setVibeVolume(vol);
    window.dispatchEvent(new Event('amethyst-vibe-update'));
  };

  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const active = chats.find((chat) => chat.id === activeId) ?? chats[0];
  const messages = active?.messages ?? [];
  const remainingMessages = Math.max(0, DAILY_MESSAGE_LIMIT - usage.count);

  useEffect(() => {
    const viewport = window.visualViewport;
    const setAppHeight = () => {
      document.documentElement.style.setProperty('--amethyst-app-height', `${viewport?.height ?? window.innerHeight}px`);
    };

    setAppHeight();
    viewport?.addEventListener('resize', setAppHeight);
    window.addEventListener('orientationchange', setAppHeight);

    return () => {
      viewport?.removeEventListener('resize', setAppHeight);
      window.removeEventListener('orientationchange', setAppHeight);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    loadChats().then((stored) => {
      if (!alive || stored.length === 0) return;
      const next: Chat[] = stored.map((chat) => ({
        id: chat.id,
        title: chat.title,
        messages: chat.messages,
        updatedAt: chat.updatedAt,
      }));
      setChats(next);
      const saved = localStorage.getItem(ACTIVE_KEY);
      setActiveId(saved && next.some((chat) => chat.id === saved) ? saved : next[0].id);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(ACTIVE_KEY, activeId);
  }, [activeId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  function createChat() {
    const chat = newChat();
    setChats((prev) => [chat, ...prev]);
    setActiveId(chat.id);
    setInput('');
    setAttached(null);
    setError('');
    setSidebarOpen(false);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  function selectChat(id: string) {
    setActiveId(id);
    setSidebarOpen(false);
    setError('');
  }

  function removeChat(id: string) {
    deleteChatRow(id);
    setChats((prev) => {
      const left = prev.filter((chat) => chat.id !== id);
      const next = left.length ? left : [newChat()];
      if (activeId === id) setActiveId(next[0].id);
      return next;
    });
  }

  function applyChat(chatId: string, fn: (chat: Chat) => Chat) {
    setChats((prev) => prev.map((chat) => (chat.id === chatId ? fn(chat) : chat)));
  }

  async function pickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setAttached({ name: file.name, content: (await file.text()).slice(0, 24000) });
  }

  function grow(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }

  function stop() {
    abortRef.current?.abort();
  }

  async function submit(raw: string) {
    const text = raw.trim();
    if (!text || busy || !active) return;
    const currentUsage = readMessageUsage();
    if (currentUsage.count >= DAILY_MESSAGE_LIMIT) {
      setUsage(currentUsage);
      setError(`Лимит ${DAILY_MESSAGE_LIMIT} сообщений на сегодня закончился. Завтра счетчик обновится.`);
      return;
    }
    const nextUsage = { day: currentUsage.day, count: currentUsage.count + 1 };
    writeMessageUsage(nextUsage);
    setUsage(nextUsage);

    const file = attached;
    const userContent = file ? `${text}\n\n📎 ${file.name}` : text;
    const promptText = buildTaskBrief(text);
    const prompt = file ? `${promptText}\n\n--- File: ${file.name} ---\n${file.content}` : promptText;
    const userMessage: Message = { id: crypto.randomUUID(), role: 'user', content: userContent };
    const assistantId = crypto.randomUUID();
    const baseMessages = [...messages, userMessage];
    const firstTitle = messages.length === 0 ? titleFrom(text) : active.title;
    const controller = new AbortController();
    const computerIntent = file ? null : detectComputerIntent(text);
    const localAnswer = computerIntent || file ? '' : localConversationAnswer(text);
    const artifactKind = file ? null : detectArtifactKind(text);
    const taskMode = detectTaskMode(text, artifactKind, Boolean(file), Boolean(computerIntent));
    const preferredModel = preferredGeminiModel(taskMode);
    const instantArtifact = artifactKind ? buildInstantArtifactResponse(artifactKind, text) : '';

    setInput('');
    setAttached(null);
    setBusy(!localAnswer);
    setError('');
    abortRef.current = controller;
    if (inputRef.current) inputRef.current.style.height = 'auto';

    applyChat(active.id, (chat) => ({
      ...chat,
      title: firstTitle,
      messages: [...baseMessages, { id: assistantId, role: 'assistant', content: '' }],
      updatedAt: Date.now(),
    }));

    if (computerIntent) {
      const result = await runComputerIntent(computerIntent);
      applyChat(active.id, (chat) => ({
        ...chat,
        messages: chat.messages.map((message) =>
          message.id === assistantId ? { ...message, content: result } : message,
        ),
        updatedAt: Date.now(),
      }));
      await saveChat({
        id: active.id,
        title: firstTitle,
        model: 'amethyst-computer-control',
        messages: [...baseMessages, { id: assistantId, role: 'assistant', content: result }],
        updatedAt: Date.now(),
      });
      abortRef.current = null;
      setBusy(false);
      return;
    }

    if (artifactKind) {
      const readyArtifact = buildInstantArtifactResponse(artifactKind, text);
      applyChat(active.id, (chat) => ({
        ...chat,
        messages: chat.messages.map((message) =>
          message.id === assistantId ? { ...message, content: readyArtifact } : message,
        ),
        updatedAt: Date.now(),
      }));
      await saveChat({
        id: active.id,
        title: firstTitle,
        model: 'amethyst-local-artifact-builder',
        messages: [...baseMessages, { id: assistantId, role: 'assistant', content: readyArtifact }],
        updatedAt: Date.now(),
      });
      abortRef.current = null;
      setBusy(false);
      return;
    }

    let full = instantArtifact;
    let streamed = '';
    if (instantArtifact) {
      applyChat(active.id, (chat) => ({
        ...chat,
        messages: chat.messages.map((message) =>
          message.id === assistantId ? { ...message, content: instantArtifact } : message,
        ),
        updatedAt: Date.now(),
      }));
    }
    if (localAnswer) {
      full = localAnswer;
      applyChat(active.id, (chat) => ({
        ...chat,
        messages: chat.messages.map((message) =>
          message.id === assistantId ? { ...message, content: full } : message,
        ),
        updatedAt: Date.now(),
      }));
      await saveChat({
        id: active.id,
        title: firstTitle,
        model: 'amethyst-code',
        messages: [...baseMessages, { id: assistantId, role: 'assistant', content: full }],
        updatedAt: Date.now(),
      });
      abortRef.current = null;
      return;
    }

    try {
      for await (const chunk of streamGemini({
        system: buildSystem(taskMode, artifactKind),
        history: messages.map((message) => ({ role: message.role, text: message.content })),
        prompt,
        temperature: artifactKind ? 0.16 : 0.42,
        maxTokens: artifactKind ? 32000 : 12000,
        model: preferredModel,
        signal: controller.signal,
      })) {
        streamed += chunk;
        full = instantArtifact
          ? `${instantArtifact}\n\n---\nGemini уточняет результат под твой запрос:\n\n${streamed}`
          : streamed;
        applyChat(active.id, (chat) => ({
          ...chat,
          messages: chat.messages.map((message) =>
            message.id === assistantId ? { ...message, content: full } : message,
          ),
          updatedAt: Date.now(),
        }));
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Ошибка ответа AI.');
      }
    }

    if (!controller.signal.aborted) {
      let finalAnswer = artifactKind ? streamed.trim() : streamed || full;
      if (artifactKind && finalAnswer && !hasUsableHtmlArtifact(finalAnswer, artifactKind)) {
        applyChat(active.id, (chat) => ({
          ...chat,
          messages: chat.messages.map((message) =>
            message.id === assistantId
              ? { ...message, content: `${full}\n\n---\nAmethyst проверяет результат и чинит HTML, чтобы он точно открылся...` }
              : message,
          ),
          updatedAt: Date.now(),
        }));
        try {
          const repaired = await repairArtifactWithGemini(artifactKind, text, finalAnswer, controller.signal);
          if (repaired.trim()) finalAnswer = repaired;
        } catch {
          // Если второй проход не удался, ниже сработает локальная гарантия рабочего HTML.
        }
      }

      const ensured = ensureCreatedArtifact(text, finalAnswer || full);
      if (ensured !== full) {
        full = ensured;
        applyChat(active.id, (chat) => ({
          ...chat,
          messages: chat.messages.map((message) =>
            message.id === assistantId ? { ...message, content: full } : message,
          ),
          updatedAt: Date.now(),
        }));
      }
    }

    abortRef.current = null;
    setBusy(false);

    if (full.trim()) {
      const savedMessages = [...baseMessages, { id: assistantId, role: 'assistant' as const, content: full }];
      await saveChat({
        id: active.id,
        title: firstTitle,
        model: 'amethyst-code',
        messages: savedMessages,
        updatedAt: Date.now(),
      });
    }
  }

  async function copyMessage(message: Message) {
    await navigator.clipboard?.writeText(message.content);
    setCopiedId(message.id);
    window.setTimeout(() => setCopiedId((current) => (current === message.id ? null : current)), 1400);
  }

  function useStarter(text: string) {
    setInput(text);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  return (
    <div className="acode">
      {sidebarOpen && <button className="acode-scrim" aria-label="Закрыть меню" onClick={() => setSidebarOpen(false)} />}

      <aside className={`acode-side ${sidebarOpen ? 'open' : ''}`}>
        <div className="acode-brand">
          <button className="acode-logo" onClick={onHome} title="На главный экран">
            <img className="brand-pixel-logo" src="/amethyst-icon.svg" alt="" />
            <span>Amethyst</span>
          </button>
          <button className="acode-icon mobile-only" onClick={() => setSidebarOpen(false)} title="Закрыть">
            <Icon name="x" size={16} />
          </button>
        </div>

        <button className="acode-new" onClick={createChat}>
          <Icon name="plus" size={16} /> Новый чат
        </button>

        <div className="acode-side-title">История</div>
        <div className="acode-chat-list">
          {chats.map((chat) => (
            <button
              key={chat.id}
              className={`acode-chat-item ${chat.id === activeId ? 'active' : ''}`}
              onClick={() => selectChat(chat.id)}
            >
              <span>{chat.title}</span>
              <i
                role="button"
                tabIndex={0}
                onClick={(event) => {
                  event.stopPropagation();
                  removeChat(chat.id);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') removeChat(chat.id);
                }}
              >
                <Icon name="trash" size={13} />
              </i>
            </button>
          ))}
        </div>

        <div className="acode-user" onClick={() => setShowProfileModal(true)} style={{ cursor: 'pointer' }}>
          {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" /> : <b>{name.slice(0, 1).toUpperCase()}</b>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong>{name}</strong>
            <span style={{ display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{email || 'guest'}</span>
          </div>
          <button className="acode-icon" onClick={(e) => { e.stopPropagation(); onSignOut(); }} title="Выйти">
            <Icon name="logout" size={16} />
          </button>
        </div>
      </aside>

      <main className="acode-main" data-empty={messages.length === 0 ? 'true' : 'false'} data-busy={busy ? 'true' : 'false'}>
        <header className="acode-top" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', position: 'relative' }}>
          <button className="acode-icon mobile-only" onClick={() => setSidebarOpen(true)} title="Меню">
            <Icon name="menu" size={17} />
          </button>
          <div className="acode-model" style={{ flexShrink: 1, minWidth: 0 }}>
            <img className="brand-pixel-logo" src="/amethyst-icon.svg" alt="" />
            <div>
              <strong>Amethyst</strong>
              <em className="acode-limit">Осталось {remainingMessages}/{DAILY_MESSAGE_LIMIT}</em>
              <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', display: 'block' }}>{messages.length ? active.title : 'ИИ-ассистент для кода и продуктов'}</span>
            </div>
          </div>

          <div className="acode-vibe-container" style={{ position: 'relative', marginLeft: 'auto' }}>
            <button
              onClick={() => setShowVibePanel(!showVibePanel)}
              className="acode-vibe-btn"
              title="Настройка атмосферы"
              style={{
                background: showVibePanel ? '#ffffff15' : '#ffffff09',
                border: '1px solid #ffffff12',
                borderRadius: '16px',
                padding: '8px 14px',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12px',
                fontWeight: 700,
                transition: '0.2s',
              }}
            >
              <Icon name="volume" size={15} />
              <span className="vibe-text">Атмосфера</span>
            </button>

            {showVibePanel && (
              <div
                className="acode-vibe-dropdown"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 'calc(100% + 10px)',
                  width: '240px',
                  background: '#111113',
                  border: '1px solid #ffffff1a',
                  borderRadius: '20px',
                  padding: '16px',
                  boxShadow: '0 15px 35px rgba(0,0,0,0.6)',
                  zIndex: 200,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #ffffff12', paddingBottom: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#fff' }}>Атмосфера</span>
                  <button onClick={() => setShowVibePanel(false)} style={{ background: 'transparent', border: 0, color: '#a1a1aa', cursor: 'pointer', fontSize: '12px' }}>✕</button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', color: '#d4d4d8' }}>Lo-Fi Музыка</span>
                    <button
                      onClick={() => toggleVibeSetting('amethyst_vibe_ambient')}
                      style={{
                        background: vibeAmbient === 'on' ? '#fff' : '#ffffff0d',
                        color: vibeAmbient === 'on' ? '#000' : '#fff',
                        border: vibeAmbient === 'on' ? 'none' : '1px solid #ffffff24',
                        borderRadius: '999px',
                        padding: '4px 10px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                      }}
                    >
                      {vibeAmbient === 'on' ? 'Вкл' : 'Выкл'}
                    </button>
                  </div>
                  {vibeAmbient === 'on' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                      <span style={{ fontSize: '10px', color: '#71717a' }}>Громкость:</span>
                      <input
                        type="range"
                        min="0"
                        max="0.4"
                        step="0.01"
                        value={vibeVolume}
                        onChange={(e) => updateVibeVolume(parseFloat(e.target.value))}
                        style={{ flex: 1, accentColor: '#fff', height: '4px', cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: '10px', color: '#71717a', width: '24px', textAlign: 'right' }}>{Math.round(vibeVolume * 250)}%</span>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: '#d4d4d8' }}>Клавиатура (Thocks)</span>
                  <button
                    onClick={() => toggleVibeSetting('amethyst_vibe_thocks')}
                    style={{
                      background: vibeThocks === 'on' ? '#fff' : '#ffffff0d',
                      color: vibeThocks === 'on' ? '#000' : '#fff',
                      border: vibeThocks === 'on' ? 'none' : '1px solid #ffffff24',
                      borderRadius: '999px',
                      padding: '4px 10px',
                      fontSize: '11px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                    }}
                  >
                    {vibeThocks === 'on' ? 'Вкл' : 'Выкл'}
                  </button>
                </div>

                <div style={{ fontSize: '10px', color: '#71717a', textAlign: 'center', borderTop: '1px solid #ffffff12', paddingTop: '8px', marginTop: '4px' }}>
                  Печатай в чате или кликай, чтобы играть!
                </div>
              </div>
            )}
          </div>
        </header>

        <div className="acode-mobile-strip" aria-hidden="true">
          {MOBILE_CAPABILITIES.map((item) => (
            <span key={item.label}>
              <Icon name={item.icon} size={13} />
              {item.label}
            </span>
          ))}
        </div>

        <section className="acode-thread" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="acode-empty">
              <div className="acode-empty-hero">
                <div className="acode-empty-copy">
                  <span className="mono-product-mark hero">AI</span>
                  <div className="acode-empty-orbit" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="acode-empty-kicker">Студия ИИ-продуктов</span>
                  <h1>Собери продукт, а не просто ответ</h1>
                  <p>Выбери режим или напиши задачу. Amethyst генерирует сайты, web-app MVP, игры, исправления кода и бизнес-структуру прямо в чате.</p>
                  <div className="acode-hero-metrics" aria-label="Что умеет создавать Amethyst">
                    {HERO_METRICS.map((metric) => (
                      <span key={metric.value}>
                        <b>{metric.value}</b>
                        <small>{metric.label}</small>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="acode-live-preview" aria-hidden="true">
                  <div className="acode-preview-top">
                    <i />
                    <i />
                    <i />
                    <span>результат.html</span>
                  </div>
                  <div className="acode-preview-screen">
                    <b />
                    <span />
                    <span />
                    <div>
                      <i />
                      <i />
                      <i />
                    </div>
                  </div>
                  <div className="acode-preview-code">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="acode-pipeline">
                    {PIPELINE_STEPS.map((step) => (
                      <span key={step}>{step}</span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="acode-studio-grid">
                {STUDIO_CARDS.map((card) => (
                  <button key={card.title} onClick={() => useStarter(card.prompt)}>
                    <Icon name={card.icon} size={18} />
                    <strong>{card.title}</strong>
                    <span>{card.text}</span>
                  </button>
                ))}
              </div>
              <div className="acode-output-strip" aria-label="Что умеет создавать Amethyst">
                {OUTPUTS.map((output) => (
                  <span key={output}>{output}</span>
                ))}
              </div>
              <div className="acode-starters">
                {STARTERS.map((starter) => (
                  <button key={starter} onClick={() => useStarter(starter)}>
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const htmlArtifact = message.role === 'assistant' ? extractHtmlArtifact(message.content, detectArtifactKind(active.title)) : '';
              const isHtmlResult = Boolean(htmlArtifact);
              return (
                <article key={message.id} className={`acode-msg ${message.role}`}>
                  <div className="acode-msg-avatar">
                    <span>{message.role === 'assistant' ? 'A' : name.slice(0, 1).toUpperCase()}</span>
                  </div>
                  <div className={`acode-msg-body ${isHtmlResult ? 'artifact-ready' : ''}`}>
                    {isHtmlResult ? (
                      <div className="acode-artifact-card">
                        <div className="acode-artifact-head">
                          <span className="mono-product-mark small">HTML</span>
                          <div>
                            <strong>Готовый HTML-результат</strong>
                            <span>Артефакт собран. Открой превью, скачай файл или скопируй код.</span>
                          </div>
                        </div>
                        <div className="acode-artifact-live">
                          <iframe
                            title="Amethyst artifact preview"
                            srcDoc={htmlArtifact}
                            sandbox="allow-scripts allow-forms allow-pointer-lock"
                          />
                        </div>
                        <details className="acode-artifact-code">
                          <summary>Показать код</summary>
                          <pre><code>{htmlArtifact}</code></pre>
                        </details>
                      </div>
                    ) : message.content ? (
                      <Markdown text={message.content} />
                    ) : (
                      <span className="acode-dots">Amethyst думает...</span>
                    )}
                    {message.content && (
                      <div className="acode-msg-actions">
                        <button className="acode-copy" onClick={() => copyMessage(message)}>
                          {copiedId === message.id ? 'скопировано' : 'копировать'}
                        </button>
                        {htmlArtifact && (
                          <>
                            <button className="acode-copy" onClick={() => void navigator.clipboard?.writeText(htmlArtifact)}>
                              копировать HTML
                            </button>
                            <button className="acode-copy acode-open" onClick={() => openHtmlArtifact(htmlArtifact)}>
                              открыть
                            </button>
                            <button className="acode-copy acode-download" onClick={() => downloadText(htmlFilename(message.content), htmlArtifact)}>
                              скачать HTML
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>

        <footer className="acode-compose-wrap">
          {error && (
            <div className="acode-error" style={{ color: '#fb7185', background: '#3f1f26', padding: '10px 14px', borderRadius: '12px', fontSize: '13px', marginBottom: '8px', border: '1px solid #f43f5e33' }}>
              <strong>Ошибка:</strong> {error}
            </div>
          )}
          {attached && (
            <div className="acode-file">
              <span>📎 {attached.name}</span>
              <button onClick={() => setAttached(null)}>убрать</button>
            </div>
          )}
          <form
            className="acode-compose"
            onSubmit={(event) => {
              event.preventDefault();
              void submit(input);
            }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                grow(event.target);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void submit(input);
                }
              }}
              placeholder="Опиши сайт, компонент, ошибку или приложение..."
              rows={1}
              disabled={busy}
            />
            <div className="acode-compose-actions">
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.json,.js,.jsx,.ts,.tsx,.css,.html,.py,.sql"
                onChange={(event) => void pickFile(event)}
              />
              <button type="button" className="acode-icon" onClick={() => fileRef.current?.click()} title="Файл">
                <Icon name="attach" size={16} />
              </button>
              <span />
              {busy ? (
                <button type="button" className="acode-send stop" onClick={stop}>
                  <Icon name="stop" size={15} />
                </button>
              ) : (
                <button type="submit" className="acode-send" disabled={!input.trim()}>
                  <Icon name="send" size={17} />
                </button>
              )}
            </div>
          </form>
        </footer>
      </main>

      {showProfileModal && (
        <div className="modal-scrim" onClick={() => setShowProfileModal(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'grid', placeItems: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ background: '#111113', border: '1px solid #ffffff1a', borderRadius: '24px', padding: '24px', width: 'min(420px, 94vw)', color: '#fff', position: 'relative', boxShadow: '0 20px 50px rgba(0,0,0,0.8)' }}>
            <div className="modal-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900 }}>Профиль пользователя</h3>
              <button className="icon-only" onClick={() => setShowProfileModal(false)} style={{ background: 'transparent', border: 0, color: '#a1a1aa', cursor: 'pointer', fontSize: '18px' }}>
                ✕
              </button>
            </div>

            <div className="acct" style={{ display: 'flex', gap: '14px', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #ffffff12', paddingBottom: '16px' }}>
              {avatar ? (
                <img className="acct-ava" src={avatar} alt="" referrerPolicy="no-referrer" style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <div className="acct-ava user-initial" style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#ffffff1a', display: 'grid', placeItems: 'center', fontSize: '18px', fontWeight: 'bold' }}>
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="acct-info">
                <div className="acct-name" style={{ fontWeight: 'bold', fontSize: '16px' }}>{name}</div>
                <div className="acct-email" style={{ color: '#a1a1aa', fontSize: '14px' }}>{email || 'без email'}</div>
              </div>
            </div>

            <div className="stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '20px', textAlign: 'center' }}>
              <div className="stat" style={{ background: '#ffffff08', padding: '12px 8px', borderRadius: '16px', border: '1px solid #ffffff12' }}>
                <div className="stat-num" style={{ fontSize: '20px', fontWeight: 'bold' }}>{chats.length}</div>
                <div className="stat-lbl" style={{ fontSize: '11px', color: '#a1a1aa', marginTop: '4px' }}>чатов</div>
              </div>
              <div className="stat" style={{ background: '#ffffff08', padding: '12px 8px', borderRadius: '16px', border: '1px solid #ffffff12' }}>
                <div className="stat-num" style={{ fontSize: '20px', fontWeight: 'bold' }}>{remainingMessages}</div>
                <div className="stat-lbl" style={{ fontSize: '11px', color: '#a1a1aa', marginTop: '4px' }}>сообщений</div>
              </div>
              <div className="stat" style={{ background: '#ffffff08', padding: '12px 8px', borderRadius: '16px', border: '1px solid #ffffff12' }}>
                <div className="stat-num" style={{ fontSize: '14px', fontWeight: 'bold', padding: '4px 0' }}>{isPlus() ? 'Plus' : 'Free'}</div>
                <div className="stat-lbl" style={{ fontSize: '11px', color: '#a1a1aa', marginTop: '4px' }}>статус</div>
              </div>
            </div>

            <div className="set-foot" style={{ color: '#71717a', fontSize: '11px', textAlign: 'center', marginTop: '12px' }}>
              Amethyst AI · работает на Gemini
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
