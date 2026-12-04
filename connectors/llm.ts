import 'dotenv/config';

export type LLMProviderName =
  | 'gemini'
  | 'deepseek'
  | 'openai'
  | 'ollama'
  | 'custom';

export interface LLMConfig {
  provider: LLMProviderName;
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ProviderPreset {
  baseUrl: string;
  defaultModel: string;
  fallbackModels?: string[];
  envKey: string;
  requiresKey: boolean;
}

const PROVIDER_PRESETS: Record<LLMProviderName, ProviderPreset> = {
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-4-hydrogen',
    fallbackModels: ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash-lite'],
    envKey: 'GEMINI_API_KEY',
    requiresKey: true,
  },
  deepseek: {
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    envKey: 'DEEPSEEK_API_KEY',
    requiresKey: true,
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    fallbackModels: ['gpt-4.1-mini'],
    envKey: 'OPENAI_API_KEY',
    requiresKey: true,
  },
  ollama: {
    baseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5:14b',
    envKey: 'OLLAMA_API_KEY',
    requiresKey: false,
  },
  custom: {
    baseUrl: process.env.LLM_BASE_URL || 'http://localhost:11434/v1',
    defaultModel: process.env.LLM_MODEL || 'gpt-4o-mini',
    envKey: 'LLM_API_KEY',
    requiresKey: false,
  },
};

export function resolveLLMConfig(overrides?: Partial<LLMConfig>): LLMConfig {
  const provider = (
    overrides?.provider ||
    (process.env.LLM_PROVIDER as LLMProviderName) ||
    'gemini'
  ).toLowerCase() as LLMProviderName;

  const preset = PROVIDER_PRESETS[provider] || PROVIDER_PRESETS.custom;

  const apiKey =
    overrides?.apiKey ||
    process.env.LLM_API_KEY ||
    process.env[preset.envKey] ||
    (provider === 'ollama' ? 'ollama' : '');

  const baseUrl = (
    overrides?.baseUrl ||
    process.env.LLM_BASE_URL ||
    preset.baseUrl
  ).replace(/\/+$/, '');

  const model =
    overrides?.model || process.env.LLM_MODEL || preset.defaultModel;

  const defaultMaxTokens =
    provider === 'gemini' ? 32768 : provider === 'openai' ? 16384 : 8192;

  return {
    provider,
    apiKey,
    baseUrl,
    model,
    temperature: overrides?.temperature ?? 0.7,
    maxTokens: overrides?.maxTokens ?? defaultMaxTokens,
  };
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
/** Process-local cooldown (ms epoch) when a primary model is overloaded (503/429) so multi-stage pipelines skip repeated failures */
const modelCooldownUntil = new Map<string, number>();

export class LLMAdapter {
  private config: LLMConfig;

  constructor(overrides?: Partial<LLMConfig>) {
    this.config = resolveLLMConfig(overrides);
  }

  getConfig(): LLMConfig {
    return { ...this.config };
  }

  async completeJSON(messages: ChatMessage[]): Promise<string> {
    const preset =
      PROVIDER_PRESETS[this.config.provider] || PROVIDER_PRESETS.custom;

    if (preset.requiresKey && !this.config.apiKey) {
      throw new Error(
        `Missing API key for provider "${this.config.provider}". Set LLM_API_KEY or ${preset.envKey} in .env or provide it in the Studio UI.`
      );
    }

    const endpoint = `${this.config.baseUrl}/chat/completions`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.config.apiKey) {
      headers.Authorization = `Bearer ${this.config.apiKey}`;
    }

    const envFallbacks = (process.env.LLM_FALLBACK_MODELS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allCandidates = Array.from(
      new Set([
        this.config.model,
        ...envFallbacks,
        ...(preset.fallbackModels || []),
      ])
    );

    // Put non-cooled-down models first so subsequent pipeline stages hit healthy fallback immediately!
    const now = Date.now();
    const healthyCandidates = allCandidates.filter(
      (m) => (modelCooldownUntil.get(`${this.config.provider}:${m}`) ?? 0) <= now
    );
    const candidateModels =
      healthyCandidates.length > 0 ? healthyCandidates : allCandidates;

    let lastError: Error | null = null;

    for (let mIdx = 0; mIdx < candidateModels.length; mIdx++) {
      const activeModel = candidateModels[mIdx];
      const maxAttempts = 2;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const body: Record<string, unknown> = {
          model: activeModel,
          messages,
          temperature: this.config.temperature,
          max_tokens: this.config.maxTokens,
        };

        // Most OpenAI-compatible endpoints (OpenAI, DeepSeek, Gemini OpenAI compat, Ollama) support json_object
        if (this.config.provider !== 'custom') {
          body.response_format = { type: 'json_object' };
        }

        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers,
            signal: AbortSignal.timeout(90_000),
            body: JSON.stringify(body),
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => '');
            lastError = new Error(
              `LLM API request failed (${res.status} ${res.statusText}) [${this.config.provider}/${activeModel}]: ${errText.slice(0, 400)}`
            );

            if (RETRYABLE_STATUSES.has(res.status)) {
              if (attempt < maxAttempts) {
                const waitMs = 1200 * attempt;
                console.warn(
                  `[LLM] ${activeModel} returned ${res.status}, retrying in ${waitMs}ms (attempt ${attempt}/${maxAttempts})...`
                );
                await new Promise((r) => setTimeout(r, waitMs));
                continue;
              }
              modelCooldownUntil.set(
                `${this.config.provider}:${activeModel}`,
                Date.now() + 90_000
              );
              if (mIdx + 1 < candidateModels.length) {
                console.warn(
                  `[LLM] ${activeModel} unavailable (${res.status}), falling back to ${candidateModels[mIdx + 1]} (cooldown 90s)...`
                );
                break;
              }
            }
            if (res.status === 404 && mIdx + 1 < candidateModels.length) {
              modelCooldownUntil.set(
                `${this.config.provider}:${activeModel}`,
                Date.now() + 300_000
              );
              console.warn(
                `[LLM] Model ${activeModel} returned 404, falling back to ${candidateModels[mIdx + 1]}...`
              );
              break;
            }
            throw lastError;
          }

          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };

          const content = data.choices?.[0]?.message?.content;
          if (!content) {
            lastError = new Error(
              `LLM [${this.config.provider}/${activeModel}] returned an empty response.`
            );
            if (attempt < maxAttempts) {
              await new Promise((r) => setTimeout(r, 800));
              continue;
            }
            break;
          }

          return extractJsonString(content);
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
          const isNetworkErr =
            !lastError.message.includes('LLM API request failed') &&
            attempt < maxAttempts;
          if (isNetworkErr) {
            const waitMs = 1200 * attempt;
            console.warn(
              `[LLM] Network glitch on ${activeModel}: ${lastError.message}. Retrying in ${waitMs}ms...`
            );
            await new Promise((r) => setTimeout(r, waitMs));
            continue;
          }
          if (
            mIdx + 1 < candidateModels.length &&
            (lastError.message.includes('(503') ||
              lastError.message.includes('(429') ||
              lastError.message.includes('(500') ||
              lastError.message.includes('(404'))
          ) {
            break;
          }
          if (attempt >= maxAttempts && mIdx + 1 >= candidateModels.length) {
            throw lastError;
          }
        }
      }
    }

    throw lastError || new Error('LLM request failed after all retries and fallbacks.');
  }
}

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function getSupportedProviders() {
  return Object.entries(PROVIDER_PRESETS).map(([id, preset]) => ({
    id,
    defaultModel: preset.defaultModel,
    baseUrl: preset.baseUrl,
    requiresKey: preset.requiresKey,
  }));
}
