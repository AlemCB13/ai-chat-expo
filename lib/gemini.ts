const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

const GEMINI_MODEL = 'gemini-3-flash-preview';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const DEFAULT_TEMPERATURE = 0.7;

const MAX_RESPONSE_CHARS = 50;

export type ChatTurn = {
  role: 'user' | 'model';
  text: string;
};

export type TokenUsage = {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
};

export type SendChatResult = {
  text: string;
  usage: TokenUsage | null;
};

export async function sendChatToGemini(params: {
  turns: ChatTurn[];
  systemPrompt?: string;
  temperature?: number;
}): Promise<SendChatResult> {
  if (!GEMINI_API_KEY) {
    throw new Error(
      'Falta la variable EXPO_PUBLIC_GEMINI_API_KEY. Añádela a tu entorno antes de usar el chat.'
    );
  }

  const { turns, systemPrompt, temperature = DEFAULT_TEMPERATURE } = params;

  const contents = turns.map((turn) => ({
    role: turn.role === 'user' ? 'user' : 'model',
    parts: [{ text: turn.text }],
  }));

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: Math.max(0, Math.min(2, temperature)),
    },
  };

  if (systemPrompt && systemPrompt.trim().length > 0) {
    body.systemInstruction = {
      role: 'system',
      parts: [{ text: systemPrompt }],
    };
  }

  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': GEMINI_API_KEY,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Error de Gemini (${res.status}): ${text || res.statusText}`);
  }

  const json = (await res.json()) as {
    candidates?: {
      content?: { parts?: { text?: string }[] };
    }[];
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    };
  };

  let firstText =
    json.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(' ').trim() ?? '';

  if (!firstText) {
    return {
      text: 'No pude generar una respuesta. Prueba de nuevo.',
      usage: null,
    };
  }

  if (MAX_RESPONSE_CHARS > 0 && firstText.length > MAX_RESPONSE_CHARS) {
    firstText = firstText.slice(0, MAX_RESPONSE_CHARS);
  }

  const meta = json.usageMetadata;
  const usage: TokenUsage | null =
    meta && typeof meta.promptTokenCount === 'number' && typeof meta.totalTokenCount === 'number'
      ? {
          promptTokens: meta.promptTokenCount ?? 0,
          outputTokens: meta.candidatesTokenCount ?? 0,
          totalTokens: meta.totalTokenCount ?? 0,
        }
      : null;

  return { text: firstText, usage };
}

