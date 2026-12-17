import { Platform } from 'react-native';

export type GeminiSchemaType =
  | 'OBJECT'
  | 'STRING'
  | 'NUMBER'
  | 'INTEGER'
  | 'BOOLEAN'
  | 'ARRAY';

export type GeminiSchema = {
  type: GeminiSchemaType;
  description?: string;
  enum?: string[];
  properties?: Record<string, GeminiSchema>;
  required?: string[];
  items?: GeminiSchema;
};

export type GeminiFunctionDeclaration = {
  name: string;
  description: string;
  parameters?: GeminiSchema;
};

export type GeminiFunctionCall = {
  name: string;
  args?: Record<string, unknown>;
};

export type GeminiPart = {
  text?: string;
  thought?: boolean;
  functionCall?: GeminiFunctionCall;
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
};

export type GeminiContent = {
  role: 'user' | 'model';
  parts: GeminiPart[];
};

export type GeminiToolExecutionResult = {
  response: Record<string, unknown>;
  halt?: boolean;
  haltReply?: string;
};

export type GeminiLoopOptions = {
  contents: GeminiContent[];
  systemInstruction?: string;
  functionDeclarations: GeminiFunctionDeclaration[];
  executeTool: (
    name: string,
    args: Record<string, unknown>
  ) => Promise<GeminiToolExecutionResult> | GeminiToolExecutionResult;
  maxIterations?: number;
  model?: string;
  apiKey?: string;
  proxyUrl?: string;
  temperature?: number;
};

export type GeminiLoopResult = {
  ok: boolean;
  reply: string;
  iterations: number;
  halted?: boolean;
  error?: string;
};

type GeminiApiResponse = {
  candidates?: {
    content?: {
      role?: string;
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }[];
  error?: {
    message?: string;
  };
};

const DEFAULT_MODEL = 'gemini-2.5-flash';

export function isGeminiTransportAvailable(apiKey?: string): boolean {
  if (apiKey && apiKey.trim().length > 0) {
    return true;
  }
  return Platform.OS === 'web' && typeof window !== 'undefined';
}

async function callGeminiEndpoint(params: {
  contents: GeminiContent[];
  systemInstruction?: string;
  functionDeclarations: GeminiFunctionDeclaration[];
  model: string;
  apiKey?: string;
  proxyUrl: string;
  temperature: number;
}): Promise<{ ok: true; data: GeminiApiResponse } | { ok: false; error: string }> {
  const {
    contents,
    systemInstruction,
    functionDeclarations,
    model,
    apiKey,
    proxyUrl,
    temperature,
  } = params;

  const trimmedKey = apiKey?.trim() ?? '';
  const useDirect = trimmedKey.length > 0;
  const canUseProxy = Platform.OS === 'web' && typeof window !== 'undefined';

  if (!useDirect && !canUseProxy) {
    return {
      ok: false,
      error: 'Gemini API key is not configured for native client',
    };
  }

  const endpoint = useDirect
    ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(trimmedKey)}`
    : proxyUrl;

  const payload: Record<string, unknown> = {
    contents,
    tools:
      functionDeclarations.length > 0
        ? [{ functionDeclarations }]
        : undefined,
    generationConfig: {
      temperature,
    },
    ...(systemInstruction
      ? {
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
        }
      : {}),
    ...(useDirect ? {} : { model }),
  };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const json = (await response.json().catch(() => null)) as GeminiApiResponse | null;
    if (!response.ok || !json) {
      return {
        ok: false,
        error: json?.error?.message || `Gemini request failed (${response.status})`,
      };
    }

    return { ok: true, data: json };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Network error calling Gemini',
    };
  }
}

export async function runGeminiToolLoop(
  options: GeminiLoopOptions
): Promise<GeminiLoopResult> {
  const {
    contents,
    systemInstruction,
    functionDeclarations,
    executeTool,
    maxIterations = 6,
    model = DEFAULT_MODEL,
    apiKey,
    proxyUrl = '/api/agent',
    temperature = 0.2,
  } = options;

  const history: GeminiContent[] = contents.map((item) => ({
    role: item.role,
    parts: [...item.parts],
  }));

  let lastText = '';

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    const res = await callGeminiEndpoint({
      contents: history,
      systemInstruction,
      functionDeclarations,
      model,
      apiKey,
      proxyUrl,
      temperature,
    });

    if (!res.ok) {
      return {
        ok: false,
        reply: lastText,
        iterations: iteration,
        error: res.error,
      };
    }

    const parts = res.data.candidates?.[0]?.content?.parts ?? [];
    const textParts = parts
      .filter((part) => typeof part.text === 'string' && !part.thought)
      .map((part) => (part.text ?? '').trim())
      .filter(Boolean);

    if (textParts.length > 0) {
      lastText = textParts.join('\n').trim();
    }

    const functionCalls = parts.filter(
      (part): part is GeminiPart & { functionCall: GeminiFunctionCall } =>
        Boolean(part.functionCall && typeof part.functionCall.name === 'string')
    );

    if (functionCalls.length === 0) {
      return {
        ok: true,
        reply: lastText,
        iterations: iteration + 1,
      };
    }

    history.push({
      role: 'model',
      parts,
    });

    const responseParts: GeminiPart[] = [];
    let shouldHalt = false;
    let haltReply = '';

    for (const part of functionCalls) {
      const { name, args = {} } = part.functionCall;
      const result = await executeTool(name, args);
      responseParts.push({
        functionResponse: {
          name,
          response: result.response,
        },
      });
      if (result.halt) {
        shouldHalt = true;
        if (result.haltReply) {
          haltReply = result.haltReply;
        }
      }
    }

    history.push({
      role: 'user',
      parts: responseParts,
    });

    if (shouldHalt) {
      return {
        ok: true,
        reply: haltReply || lastText,
        iterations: iteration + 1,
        halted: true,
      };
    }
  }

  return {
    ok: true,
    reply: lastText,
    iterations: maxIterations,
  };
}
