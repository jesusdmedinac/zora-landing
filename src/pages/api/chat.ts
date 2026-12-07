import type { APIRoute } from 'astro';
import { GoogleGenAI, type Content, type Part } from '@google/genai';
import { buildZoraSystemPrompt } from '../../lib/zora-prompt';
import type { GarageCategory, GarageMemory, ZoraApiReply, ZoraReaction, ZoraReplyState } from '../../lib/types';

export const prerender = false;

const VALID_STATES = new Set<ZoraReplyState>(['idle', 'happy', 'curious', 'attention', 'sleeping']);
const VALID_REACTIONS = new Set<ZoraReaction>(['none', 'celebrate', 'remember', 'attention']);
const VALID_CATEGORIES = new Set<GarageCategory>(['VEHICLE', 'MAINTENANCE', 'SYMPTOM']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DEFAULT_MODEL = 'gemma-4-26b-a4b-it';
const MAX_IMAGE_BASE64_LEN = 2_000_000;
const MAX_MESSAGE_CHARS = 2000;
const MAX_HISTORY_TURN_CHARS = 2000;
const MAX_MEMORY_CHARS = 120;
const MAX_VEHICLE_NAME_CHARS = 60;

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 40;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [key, timestamps] of rateBuckets) {
      const active = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (active.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, active);
    }
  }
  const list = (rateBuckets.get(ip) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (list.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(ip, list);
  return true;
}

async function resolveEnv(): Promise<{ apiKey?: string; model: string }> {
  let cfEnv: Record<string, unknown> | undefined;
  try {
    const mod = await import('cloudflare:workers');
    cfEnv = mod.env as unknown as Record<string, unknown>;
  } catch {
    // Local dev outside Cloudflare Workers runtime
  }
  const read = (k: string): string | undefined => {
    const fromCf = typeof cfEnv?.[k] === 'string' ? (cfEnv[k] as string).trim() : '';
    if (fromCf) return fromCf;
    const fromMeta = typeof (import.meta.env as Record<string, unknown>)[k] === 'string'
      ? ((import.meta.env as Record<string, unknown>)[k] as string).trim()
      : '';
    if (fromMeta) return fromMeta;
    const fromProc = typeof process !== 'undefined' && typeof process.env?.[k] === 'string'
      ? process.env[k]!.trim()
      : '';
    return fromProc || undefined;
  };
  return {
    apiKey: read('GEMINI_API_KEY'),
    model: read('GEMMA_MODEL') ?? DEFAULT_MODEL,
  };
}

function sanitizePlainText(raw: string): string {
  return raw
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^(\s*)\*\s+/gm, '$1- ')
    .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0E\uFE0F]/gu, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseZoraReply(rawText: string): ZoraApiReply {
  const trimmed = rawText.trim();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
    }
  }

  if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
    const state = VALID_STATES.has(parsed.state as ZoraReplyState)
      ? (parsed.state as ZoraReplyState)
      : 'idle';
    const reaction = VALID_REACTIONS.has(parsed.reaction as ZoraReaction)
      ? (parsed.reaction as ZoraReaction)
      : 'none';
    const rawMem = parsed.memoryProposal as Record<string, unknown> | null | undefined;
    const memoryProposal =
      rawMem &&
      typeof rawMem.content === 'string' &&
      rawMem.content.trim().length > 0 &&
      VALID_CATEGORIES.has(rawMem.category as GarageCategory)
        ? {
            category: rawMem.category as GarageCategory,
            content: rawMem.content.trim().slice(0, 90),
          }
        : null;

    return {
      reply: sanitizePlainText(parsed.reply),
      state,
      reaction,
      memoryProposal,
    };
  }

  return {
    reply: sanitizePlainText(trimmed) || 'Te escucho. Cuéntame qué síntoma o duda tienes con tu auto.',
    state: 'idle',
    reaction: 'none',
    memoryProposal: null,
  };
}

export const POST: APIRoute = async ({ request }) => {
  const headers = { 'Content-Type': 'application/json' };
  const clientIp =
    request.headers.get('CF-Connecting-IP') ??
    request.headers.get('X-Forwarded-For') ??
    'local';

  if (!checkRateLimit(clientIp)) {
    return new Response(
      JSON.stringify({ error: 'Límite temporal alcanzado. Intenta de nuevo en unos minutos.' }),
      { status: 429, headers },
    );
  }

  const { apiKey, model } = await resolveEnv();
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Falta GEMINI_API_KEY en el servidor.' }),
      { status: 500, headers },
    );
  }

  let body: {
    message?: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    memories?: GarageMemory[];
    vehicleName?: string;
    image?: { mimeType: string; base64: string } | null;
  };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'JSON inválido' }), { status: 400, headers });
  }

  const userMessage = (body.message ?? '').trim();
  const hasImage = Boolean(body.image?.base64 && body.image?.mimeType);
  if (!userMessage && !hasImage) {
    return new Response(JSON.stringify({ error: 'Escribe un mensaje o adjunta una foto.' }), {
      status: 400,
      headers,
    });
  }

  if (userMessage.length > MAX_MESSAGE_CHARS) {
    return new Response(JSON.stringify({ error: 'El mensaje supera el límite permitido.' }), {
      status: 400,
      headers,
    });
  }

  if (hasImage && body.image && !ALLOWED_IMAGE_MIMES.has(body.image.mimeType)) {
    return new Response(JSON.stringify({ error: 'Formato de imagen no soportado.' }), {
      status: 400,
      headers,
    });
  }

  if (body.image?.base64 && body.image.base64.length > MAX_IMAGE_BASE64_LEN) {
    return new Response(JSON.stringify({ error: 'La imagen supera el tamaño máximo permitido.' }), {
      status: 400,
      headers,
    });
  }

  const sanitizedMemories: GarageMemory[] = Array.isArray(body.memories)
    ? body.memories
        .slice(0, 12)
        .filter((m) => m && typeof m.content === 'string' && VALID_CATEGORIES.has(m.category))
        .map((m) => ({
          ...m,
          content: m.content.trim().slice(0, MAX_MEMORY_CHARS),
        }))
    : [];

  const vehicleName =
    (body.vehicleName ?? 'Tu vehículo').trim().slice(0, MAX_VEHICLE_NAME_CHARS) || 'Tu vehículo';

  const systemInstruction = buildZoraSystemPrompt(sanitizedMemories, vehicleName);

  const contents: Content[] = [];
  for (const turn of (body.history ?? []).slice(-8)) {
    const cleanTurn = typeof turn?.text === 'string' ? turn.text.trim().slice(0, MAX_HISTORY_TURN_CHARS) : '';
    if (!cleanTurn) continue;
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: cleanTurn }],
    });
  }

  const currentParts: Part[] = [];
  if (hasImage && body.image) {
    currentParts.push({
      inlineData: {
        mimeType: body.image.mimeType,
        data: body.image.base64,
      },
    });
  }
  currentParts.push({
    text: userMessage || 'Analiza esta foto de mi auto y dime qué observas con claridad.',
  });
  contents.push({ role: 'user', parts: currentParts });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        temperature: 0.65,
        maxOutputTokens: 1024,
        thinkingConfig: {
          thinkingLevel: 'minimal' as never,
        },
      },
    });

    const rawText = response.text ?? '';
    const parsed = parseZoraReply(rawText);
    return new Response(JSON.stringify({ ...parsed, model }), { status: 200, headers });
  } catch (err) {
    console.error('[api/chat] upstream error:', err);
    return new Response(
      JSON.stringify({ error: 'Servicio de IA temporalmente no disponible. Intenta de nuevo.' }),
      { status: 502, headers },
    );
  }
};
