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
  envKey: string;
  requiresKey: boolean;
}

const PROVIDER_PRESETS: Record<LLMProviderName, ProviderPreset> = {
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-4-hydrogen',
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

  return {
    provider,
    apiKey,
    baseUrl,
    model,
    temperature: overrides?.temperature ?? 0.7,
    maxTokens: overrides?.maxTokens ?? 8192,
  };
}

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

    const body: Record<string, unknown> = {
      model: this.config.model,
      messages,
      temperature: this.config.temperature,
      max_tokens: this.config.maxTokens,
    };

    // Most OpenAI-compatible endpoints (OpenAI, DeepSeek, Gemini OpenAI compat, Ollama) support json_object
    if (this.config.provider !== 'custom') {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `LLM API request failed (${res.status} ${res.statusText}) [${this.config.provider}/${this.config.model}]: ${errText.slice(0, 400)}`
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('LLM returned an empty response.');
    }

    return extractJsonString(content);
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
