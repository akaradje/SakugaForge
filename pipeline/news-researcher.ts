import {
  LLMAdapter,
  resolveLLMConfig,
  type ChatMessage,
  type LLMConfig,
} from '../connectors/llm';
import {
  NewsResearchDossierSchema,
  type KnowledgeAudienceLevel,
  type NewsResearchDossier,
  type NewsResearchSource,
} from '../shared/writers-room-schema';

/**
 * SakugaForge News & Deep Knowledge Researcher (Stage 0-R)
 * -------------------------------------------------------------------------
 * Takes any pasted breaking news blurb, press release, or topic + optional URLs:
 *   1. Safely fetches and extracts clean prose from user-provided public URLs.
 *   2. Performs live Web Search Grounding (Gemini Google Search tool when on
 *      Gemini, plus open Wikipedia + DuckDuckGo Instant Answer enrichment for
 *      universal multi-provider resilience).
 *   3. Synthesizes a verified, structured NewsResearchDossier with real background
 *      knowledge, timeline milestones, stats, myth-vs-reality, and story angles
 *      to feed straight into the 2D Anime Knowledge Auteur Engine.
 */

export interface NewsResearchOptions {
  rawInput: string;
  extraUrls?: string[];
  audienceLevel?: KnowledgeAudienceLevel;
  llm?: Partial<LLMConfig>;
  onProgress?: (message: string) => void;
}

interface FetchedArticle {
  url: string;
  title: string;
  description?: string;
  publishedAt?: string;
  excerpt: string;
  fetchedOk: boolean;
  error?: string;
}

interface GroundingResult {
  summaryText: string;
  queries: string[];
  sources: NewsResearchSource[];
  usedGeminiSearch: boolean;
}

const URL_REGEX = /https?:\/\/[^\s<>"'`\])]+/gi;

export function extractUrlsFromText(text: string): string[] {
  const matches = text.match(URL_REGEX) || [];
  const cleaned: string[] = [];
  for (const raw of matches) {
    const trimmed = raw.replace(/[.,;:!?)'"\]]+$/, '');
    if (trimmed && !cleaned.includes(trimmed)) {
      cleaned.push(trimmed);
    }
  }
  return cleaned.slice(0, 4);
}

export function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (!host) return false;
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
      return false;
    }
    const m172 = host.match(/^172\.(\d+)\./);
    if (m172) {
      const second = Number(m172[1]);
      if (second >= 16 && second <= 31) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function extractMetaTag(html: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escaped}["']`,
    'i'
  );
  const match = html.match(re1) || html.match(re2);
  return match?.[1] ? decodeHtmlEntities(match[1].trim()) : undefined;
}

function htmlToReadableText(html: string): {
  title: string;
  description?: string;
  publishedAt?: string;
  text: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const ogTitle = extractMetaTag(html, 'og:title');
  const title = decodeHtmlEntities((ogTitle || titleMatch?.[1] || '').replace(/\s+/g, ' ').trim());
  const description = extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
  const publishedAt =
    extractMetaTag(html, 'article:published_time') ||
    extractMetaTag(html, 'datePublished') ||
    extractMetaTag(html, 'pubdate');

  // Prefer <article> or <main> content if available to drop boilerplate
  const mainMatch =
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const bodySlice = mainMatch?.[1] || html;

  const stripped = bodySlice
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote|section|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const text = decodeHtmlEntities(stripped)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  return { title, description, publishedAt, text };
}

export async function fetchSourceUrlContent(url: string): Promise<FetchedArticle> {
  if (!isSafePublicHttpUrl(url)) {
    return {
      url,
      title: url,
      excerpt: '',
      fetchedOk: false,
      error: 'Blocked non-public or invalid URL',
    };
  }

  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(12_000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,th;q=0.8',
      },
    });

    if (!res.ok) {
      return {
        url,
        title: new URL(url).hostname,
        excerpt: '',
        fetchedOk: false,
        error: `HTTP ${res.status} ${res.statusText}`,
      };
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/') && !contentType.includes('xhtml') && !contentType.includes('json')) {
      return {
        url,
        title: new URL(url).hostname,
        excerpt: '',
        fetchedOk: false,
        error: `Unsupported content-type: ${contentType || 'unknown'}`,
      };
    }

    const rawBody = (await res.text()).slice(0, 1_200_000);
    if (contentType.includes('text/plain') || contentType.includes('json')) {
      return {
        url,
        title: new URL(url).hostname,
        excerpt: rawBody.slice(0, 6000).trim(),
        fetchedOk: rawBody.trim().length > 40,
      };
    }

    const parsed = htmlToReadableText(rawBody);
    const combinedExcerpt = [
      parsed.description ? `Summary: ${parsed.description}` : '',
      parsed.text,
    ]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 6500);

    return {
      url,
      title: parsed.title || new URL(url).hostname,
      description: parsed.description,
      publishedAt: parsed.publishedAt,
      excerpt: combinedExcerpt,
      fetchedOk: combinedExcerpt.length >= 60,
      error: combinedExcerpt.length < 60 ? 'Page returned minimal readable text (likely JS-rendered)' : undefined,
    };
  } catch (err) {
    return {
      url,
      title: (() => {
        try {
          return new URL(url).hostname;
        } catch {
          return url;
        }
      })(),
      excerpt: '',
      fetchedOk: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function runGeminiSearchGrounding(
  rawInput: string,
  fetchedArticles: FetchedArticle[],
  llmConfig: LLMConfig
): Promise<GroundingResult> {
  if (llmConfig.provider !== 'gemini' || !llmConfig.apiKey) {
    return { summaryText: '', queries: [], sources: [], usedGeminiSearch: false };
  }

  const candidateModels = Array.from(
    new Set([llmConfig.model, 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash-lite'])
  );

  const articleContext = fetchedArticles
    .filter((a) => a.fetchedOk && a.excerpt)
    .map((a) => `[Source URL: ${a.url} | Title: ${a.title}]\n${a.excerpt.slice(0, 2200)}`)
    .join('\n\n');

  const prompt = [
    'คุณคือนักวิจัยข่าวและวิทยาศาสตร์ระดับลึกสำหรับรายการอนิเมะให้ความรู้ (สไตล์ Kurzgesagt + Veritasium)',
    'จงใช้ Google Search ค้นคว้าข้อเท็จจริงล่าสุด บริบทเบื้องหลัง กลไกทางเทคนิค/วิทยาศาสตร์ที่แท้จริง ตัวเลขสำคัญ ไทม์ไลน์เหตุการณ์ และผลกระทบต่อคนทั่วไปจากข่าวหรือหัวข้อด้านล่างนี้',
    '',
    '=== ข้อความข่าว / หัวข้อจากผู้ใช้ ===',
    rawInput.slice(0, 3500),
    articleContext ? `\n=== เนื้อหาที่ดึงได้จากลิงก์ข่าว ===\n${articleContext}` : '',
    '',
    'กรุณาสรุปผลการค้นคว้าแบบเจาะลึกเป็นภาษาไทย (ระบุชื่อมาตรฐาน ตัวเลข ปี ค.ศ. กลไกจริง และอธิบายให้คนทั่วไปเข้าใจได้) โดยยึดตามข้อมูลที่ค้นพบจริงเท่านั้น:',
  ].join('\n');

  for (const model of candidateModels) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`;
      const res = await fetch(endpoint, {
        method: 'POST',
        signal: AbortSignal.timeout(35_000),
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': llmConfig.apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.25 },
        }),
      });

      if (!res.ok) continue;

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
          groundingMetadata?: {
            webSearchQueries?: string[];
            groundingChunks?: Array<{
              web?: { uri?: string; title?: string };
            }>;
          };
        }>;
      };

      const cand = data.candidates?.[0];
      const text = (cand?.content?.parts || [])
        .map((p) => p.text || '')
        .join('\n')
        .trim();
      const meta = cand?.groundingMetadata;
      const queries = (meta?.webSearchQueries || []).filter(Boolean);
      const sources: NewsResearchSource[] = [];
      const seen = new Set<string>();
      for (const chunk of meta?.groundingChunks || []) {
        const uri = chunk.web?.uri;
        const title = chunk.web?.title || uri;
        if (uri && !seen.has(uri)) {
          seen.add(uri);
          sources.push({
            title: title || uri,
            url: uri,
            kind: 'web_search',
            fetchedOk: true,
          });
        }
      }

      if (text.length > 100) {
        return {
          summaryText: text,
          queries,
          sources: sources.slice(0, 8),
          usedGeminiSearch: true,
        };
      }
    } catch {
      // Try next fallback Gemini model
    }
  }

  return { summaryText: '', queries: [], sources: [], usedGeminiSearch: false };
}

async function fetchWikipediaSummaries(
  query: string,
  lang: 'en' | 'th'
): Promise<Array<{ title: string; url: string; excerpt: string }>> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  try {
    const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srlimit=2&utf8=1&format=json&srsearch=${encodeURIComponent(
      trimmed
    )}`;
    const sRes = await fetch(searchUrl, {
      signal: AbortSignal.timeout(8_000),
      headers: { 'User-Agent': 'SakugaForgeNewsResearcher/9.8' },
    });
    if (!sRes.ok) return [];
    const sData = (await sRes.json()) as {
      query?: { search?: Array<{ pageid: number; title: string }> };
    };
    const pages = sData.query?.search || [];
    if (!pages.length) return [];

    const pageIds = pages.map((p) => p.pageid).join('|');
    const detailUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=1400&pageids=${pageIds}&format=json`;
    const dRes = await fetch(detailUrl, {
      signal: AbortSignal.timeout(8_000),
      headers: { 'User-Agent': 'SakugaForgeNewsResearcher/9.8' },
    });
    if (!dRes.ok) return [];
    const dData = (await dRes.json()) as {
      query?: {
        pages?: Record<string, { title?: string; extract?: string }>;
      };
    };

    return Object.values(dData.query?.pages || {})
      .filter((p) => p.title && p.extract && p.extract.length > 60)
      .map((p) => ({
        title: `${p.title} (Wikipedia ${lang.toUpperCase()})`,
        url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent((p.title || '').replace(/ /g, '_'))}`,
        excerpt: (p.extract || '').slice(0, 1200),
      }));
  } catch {
    return [];
  }
}

async function fetchDuckDuckGoAbstract(
  query: string
): Promise<{ title: string; url: string; excerpt: string } | null> {
  if (!query.trim()) return null;
  try {
    const u = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(u, {
      signal: AbortSignal.timeout(7_000),
      headers: { 'User-Agent': 'SakugaForgeNewsResearcher/9.8' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
    };
    if (data.AbstractText && data.AbstractURL) {
      return {
        title: data.Heading || query,
        url: data.AbstractURL,
        excerpt: data.AbstractText.slice(0, 1000),
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function planSmartSearchQueries(
  rawInput: string,
  fetchedArticles: FetchedArticle[],
  adapter: LLMAdapter
): Promise<{ queriesEn: string[]; queriesTh: string[] }> {
  const titleHint = fetchedArticles
    .filter((a) => a.fetchedOk && a.title)
    .map((a) => a.title)
    .join(' | ');

  try {
    const raw = await adapter.completeJSON([
      {
        role: 'system',
        content:
          'You extract clean, unambiguous Wikipedia search queries from news text to look up deep technical/scientific background. NEVER output bare acronyms (like "PQC" or "AI"); always expand to full unambiguous encyclopedia article topics. Return JSON only: { "queriesEn": ["Full Topic 1", "Full Topic 2"], "queriesTh": ["หัวข้อภาษาไทยเต็ม 1"] }',
      },
      {
        role: 'user',
        content: `News input:\n${rawInput.slice(0, 1200)}\n${titleHint ? `Article titles: ${titleHint}` : ''}\nReturn 2 to 3 specific English background concept queries and 1 Thai concept query.`,
      },
    ]);
    const parsed = extractJsonObject(raw);
    const queriesEn = (Array.isArray(parsed.queriesEn) ? parsed.queriesEn : [])
      .map((s) => String(s || '').trim())
      .filter((s) => s.length >= 6)
      .slice(0, 3);
    const queriesTh = (Array.isArray(parsed.queriesTh) ? parsed.queriesTh : [])
      .map((s) => String(s || '').trim())
      .filter((s) => s.length >= 4)
      .slice(0, 2);
    if (queriesEn.length > 0 || queriesTh.length > 0) {
      return { queriesEn, queriesTh };
    }
  } catch {
    // Fall back to deterministic phrase extraction
  }

  const combined = [
    ...fetchedArticles.map((a) => a.title || ''),
    rawInput.replace(URL_REGEX, ' '),
  ].join(' ');

  const slugTerms: string[] = [];
  for (const a of fetchedArticles) {
    try {
      const segs = new URL(a.url).pathname
        .split('/')
        .filter((s) => s.length > 8 && !/^\d+$/.test(s))
        .map((s) => s.replace(/[-_]+/g, ' ').replace(/\b(joint statement|news|blog|article)\b/gi, '').trim())
        .filter((s) => s.length >= 6);
      slugTerms.push(...segs);
    } catch {
      // ignore
    }
  }

  const enPhrases = (combined.match(/[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z][A-Za-z0-9-]*){1,3}/g) || [])
    .map((p) => p.trim())
    .filter((p) => p.length >= 8);

  const queriesEn = Array.from(new Set([...slugTerms, ...enPhrases])).slice(0, 2);
  const cleanTh = rawInput.replace(URL_REGEX, '').trim().slice(0, 60);
  return {
    queriesEn,
    queriesTh: cleanTh && /[\u0E00-\u0E7F]/.test(cleanTh) ? [cleanTh] : [],
  };
}

const DOSSIER_SYNTHESIS_PROMPT = `คุณคือ "Chief Investigative Research Producer" ของสตูดิโออนิเมะให้ความรู้ SakugaForge (สไตล์ Kurzgesagt + Veritasium + LEMMiNO)
หน้าที่ของคุณคือรวบรวม "ข้อความข่าวที่ผู้ใช้วาง" + "เนื้อหาจากลิงก์ข่าวจริง" + "ผลการค้นคว้าความรู้เบื้องหลังเพิ่มเติม" แล้วสังเคราะห์เป็นแฟ้มวิจัยข่าว (NewsResearchDossier JSON) ที่พร้อมส่งต่อให้ห้องเขียนบทอนิเมะ 2D

กฎเหล็ก:
1. ห้ามแต่งแหล่งอ้างอิงหรือตัวเลขขึ้นเองแบบมั่วซั่ว ให้ยึดข้อเท็จจริงจากหลักฐานที่ค้นมาและพื้นฐานวิทยาศาสตร์/เทคโนโลยีที่ตรวจสอบได้
2. ต้องอธิบาย "เบื้องหลังเชิงลึก" (deepBackgroundTh) ที่คนอ่านพาดหัวข่าวอย่างเดียวไม่รู้ เพื่อให้คลิปให้ความรู้มีความลึกและสร้างความเข้าใจจริงๆ
3. ต้องเชื่อมโยงให้เห็นว่า "เรื่องนี้กระทบชีวิตคนไทย/คนธรรมดาอย่างไร" (whyItMattersTh)
4. ต้องสกัดไทม์ไลน์ (timelineEvents 3-5 จุด) และตัวเลข/ข้อเท็จจริงที่คม (keyStatsAndFacts 4-6 ข้อ) เพื่อใช้สร้างการ์ดอนิเมะอินโฟกราฟิก
5. ห้ามใช้เครื่องหมาย em dash (—) ในข้อความภาษาไทย ให้ใช้ : หรือเว้นวรรคแทน
6. ส่งออกเป็น JSON object ล้วนเท่านั้นตาม schema:
{
  "headlineTh": "พาดหัวเรื่องภาษาไทยที่ดึงดูดและชัดเจน",
  "newsSummaryTh": "สรุปแก่นข่าวที่เกิดขึ้น (ใคร ทำอะไร เมื่อไร)",
  "whyItMattersTh": "ทำไมคนทั่วไปต้องสนใจเรื่องนี้และกระทบชีวิตประจำวันอย่างไร",
  "deepBackgroundTh": "ความรู้เบื้องหลังเชิงลึกที่ค้นคว้ามาต่อยอด (กลไกจริง ศัพท์สำคัญแปลเป็นภาษาง่าย)",
  "timelineEvents": [
    { "yearOrStep": "ปี/ช่วงเวลา", "eventTh": "เหตุการณ์สำคัญสั้นกระชับ" }
  ],
  "keyStatsAndFacts": ["ข้อเท็จจริง/ตัวเลขที่ 1", "ข้อเท็จจริง/ตัวเลขที่ 2", "ข้อเท็จจริง/ตัวเลขที่ 3", "ข้อเท็จจริง/ตัวเลขที่ 4"],
  "misconceptionsVsReality": [
    { "mythTh": "ความเข้าใจผิดที่คนส่วนใหญ่มักคิด", "realityTh": "ความจริงเบื้องหลัง" }
  ],
  "recommendedStoryAngleTh": "มุมเล่าเรื่องแบบอนิเมะ 2D ที่น่าทึ่ง (ระบุอุปมาและจุดเปิดฉาก 2 วินาทีแรก)",
  "recommendedFormat": "anime_edu_mythbuster | kurzgesagt_metaphor_fable | forensic_deep_decode | thai_street_wisdom_duel"
}`;

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Research synthesizer did not return a valid JSON object.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
}

export async function researchNewsForKnowledgeStory(
  options: NewsResearchOptions
): Promise<NewsResearchDossier> {
  const rawInput = options.rawInput.trim();
  if (!rawInput) {
    throw new Error('กรุณาวางข้อความข่าวหรือหัวข้อก่อนเริ่มค้นคว้า');
  }

  const llmConfig = resolveLLMConfig(options.llm);
  const adapter = new LLMAdapter(llmConfig);

  // Step 1: Extract & safely fetch all user-provided URLs
  const detectedUrls = Array.from(
    new Set([
      ...extractUrlsFromText(rawInput),
      ...(options.extraUrls || []).map((u) => u.trim()).filter(Boolean),
    ])
  ).slice(0, 4);

  const fetchedArticles: FetchedArticle[] = [];
  if (detectedUrls.length > 0) {
    options.onProgress?.(
      `Stage 0-R (News Researcher): พบ ${detectedUrls.length} ลิงก์ข่าว กำลังดึงเนื้อหาต้นฉบับ...`
    );
    const results = await Promise.all(detectedUrls.map((u) => fetchSourceUrlContent(u)));
    fetchedArticles.push(...results);
    const okCount = results.filter((r) => r.fetchedOk).length;
    options.onProgress?.(
      `Stage 0-R: อ่านหน้าข่าวสำเร็จ ${okCount}/${detectedUrls.length} ลิงก์ กำลังค้นคว้าความรู้เบื้องหลังเพิ่มเติม...`
    );
  } else {
    options.onProgress?.(
      'Stage 0-R (News Researcher): กำลังค้นคว้าบริบทข่าวและองค์ความรู้เบื้องหลังเพิ่มเติมจากเว็บ...'
    );
  }

  // Step 2: Live Web Search Grounding (Gemini Google Search) + Open Knowledge Fallback
  const geminiGround = await runGeminiSearchGrounding(rawInput, fetchedArticles, llmConfig);

  const wikiSources: NewsResearchSource[] = [];
  const wikiExcerpts: string[] = [];
  const searchQueriesUsed: string[] = [...geminiGround.queries];

  if (!geminiGround.usedGeminiSearch || geminiGround.sources.length < 2) {
    const planned = await planSmartSearchQueries(rawInput, fetchedArticles, adapter);
    const displayTerms = [...planned.queriesEn, ...planned.queriesTh];
    searchQueriesUsed.push(...displayTerms);
    options.onProgress?.(
      `Stage 0-R: กำลังค้นหาองค์ความรู้ประกอบ (${displayTerms.slice(0, 2).join(', ') || 'topic context'}) จากแหล่งอ้างอิงเปิด...`
    );

    const searchTasks = [
      ...planned.queriesEn.slice(0, 3).map((q) => fetchWikipediaSummaries(q, 'en')),
      ...planned.queriesTh.slice(0, 1).map((q) => fetchWikipediaSummaries(q, 'th')),
      ...planned.queriesEn.slice(0, 1).map((q) => fetchDuckDuckGoAbstract(q).then((r) => (r ? [r] : []))),
    ];

    const settled = await Promise.all(searchTasks);
    const seenUrls = new Set<string>(detectedUrls);
    for (const s of geminiGround.sources) seenUrls.add(s.url);

    for (const group of settled) {
      for (const item of group) {
        if (!seenUrls.has(item.url)) {
          seenUrls.add(item.url);
          wikiSources.push({
            title: item.title,
            url: item.url,
            kind: item.url.includes('wikipedia.org') ? 'wikipedia' : 'web_search',
            fetchedOk: true,
            excerpt: item.excerpt.slice(0, 260),
          });
          wikiExcerpts.push(`[${item.title}] (${item.url})\n${item.excerpt}`);
        }
      }
    }
  }

  // Step 3: Synthesize structured NewsResearchDossier via LLM
  options.onProgress?.(
    'Stage 0-R: กำลังสังเคราะห์ข้อเท็จจริง ไทม์ไลน์ และมุมเล่าเรื่องอนิเมะจากแหล่งข้อมูลทั้งหมด...'
  );

  const evidenceBlocks: string[] = [
    `=== ข้อความข่าว / หัวข้อต้นทางจากผู้ใช้ ===\n${rawInput}`,
  ];

  if (fetchedArticles.length > 0) {
    evidenceBlocks.push(
      '=== เนื้อหาที่ดึงจากลิงก์ข่าว ===\n' +
        fetchedArticles
          .map((a, idx) =>
            a.fetchedOk
              ? `[${idx + 1}] ${a.title} (${a.url})${a.publishedAt ? ` | เผยแพร่: ${a.publishedAt}` : ''}\n${a.excerpt}`
              : `[${idx + 1}] ${a.url} (ไม่สามารถดึงหน้าเต็มได้โดยตรง: ${a.error || 'blocked'})`
          )
          .join('\n\n')
    );
  }

  if (geminiGround.summaryText) {
    evidenceBlocks.push(
      `=== ผลการค้นคว้าเว็บสด (Google Search Grounding) ===\n${geminiGround.summaryText}`
    );
  }

  if (wikiExcerpts.length > 0) {
    evidenceBlocks.push(
      `=== ข้อมูลองค์ความรู้ประกอบจากแหล่งอ้างอิงเปิด ===\n${wikiExcerpts.slice(0, 4).join('\n\n')}`
    );
  }

  const audienceNote =
    options.audienceLevel === 'beginner'
      ? 'มือใหม่ทั่วไป (แปลศัพท์เทคนิคทุกคำให้เทียบกับของใกล้ตัว)'
      : options.audienceLevel === 'pro'
        ? 'คนทำงานสายลึก (เก็บชื่อมาตรฐาน เทคนิค และตัวเลขแม่นยำ)'
        : 'คนอยากรู้ลึกแบบสนุก (ย่อยง่ายสไตล์ Kurzgesagt + Veritasium แต่ได้กลไกจริง)';

  const messages: ChatMessage[] = [
    { role: 'system', content: DOSSIER_SYNTHESIS_PROMPT },
    {
      role: 'user',
      content: `${evidenceBlocks.join('\n\n')}\n\nกลุ่มผู้ชมเป้าหมาย: ${audienceNote}\nกรุณาสังเคราะห์เป็น NewsResearchDossier JSON ที่ลึก แม่นยำ และพร้อมนำไปสร้างคลิปอนิเมะ 2D ทันที`,
    },
  ];

  // Assemble verified non-hallucinated source list
  const verifiedSources: NewsResearchSource[] = [];
  const seenSrc = new Set<string>();
  for (const a of fetchedArticles) {
    if (!seenSrc.has(a.url)) {
      seenSrc.add(a.url);
      verifiedSources.push({
        title: a.title || a.url,
        url: a.url,
        kind: 'user_url',
        fetchedOk: a.fetchedOk,
        excerpt: a.description || (a.excerpt ? a.excerpt.slice(0, 220) : a.error),
      });
    }
  }
  for (const s of [...geminiGround.sources, ...wikiSources]) {
    if (!seenSrc.has(s.url)) {
      seenSrc.add(s.url);
      verifiedSources.push(s);
    }
  }

  const researchMethod: NewsResearchDossier['researchMethod'] = geminiGround.usedGeminiSearch
    ? 'gemini_google_search'
    : verifiedSources.some((s) => s.fetchedOk)
      ? 'url_plus_wiki_search'
      : 'llm_synthesis';

  let dossier: NewsResearchDossier | null = null;
  let lastErr = '';
  for (let attempt = 1; attempt <= 2; attempt++) {
    const raw = await adapter.completeJSON(messages);
    try {
      const parsed = extractJsonObject(raw);
      parsed.sources = verifiedSources;
      parsed.searchQueriesUsed = Array.from(new Set(searchQueriesUsed)).slice(0, 8);
      parsed.researchMethod = researchMethod;
      parsed.researchedAt = new Date().toISOString();
      dossier = NewsResearchDossierSchema.parse(parsed);
      break;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      messages.push({ role: 'assistant', content: raw.slice(0, 2500) });
      messages.push({
        role: 'user',
        content: `JSON ไม่ผ่าน Zod (${lastErr}) กรุณาแก้ไขให้ครบฟิลด์แล้วส่งกลับเป็น JSON object ล้วนเท่านั้น`,
      });
    }
  }

  if (!dossier) {
    throw new Error(`Stage 0-R (News Researcher) synthesis failed: ${lastErr}`);
  }

  return dossier;
}

export function formatDossierAsCustomFacts(dossier: NewsResearchDossier): string {
  const lines: string[] = [
    `[สรุปข่าวต้นทาง]: ${dossier.newsSummaryTh}`,
    `[ทำไมเรื่องนี้สำคัญต่อคนทั่วไป]: ${dossier.whyItMattersTh}`,
    `[ความรู้เบื้องหลังเชิงลึก]: ${dossier.deepBackgroundTh}`,
  ];

  if (dossier.keyStatsAndFacts.length > 0) {
    lines.push(
      '[ข้อเท็จจริงและตัวเลขสำคัญ]:\n' +
        dossier.keyStatsAndFacts.map((f, i) => `  ${i + 1}. ${f}`).join('\n')
    );
  }

  if (dossier.timelineEvents.length > 0) {
    lines.push(
      '[ไทม์ไลน์เหตุการณ์ (สำหรับ Timeline Zoom)]:\n' +
        dossier.timelineEvents.map((t) => `  - ${t.yearOrStep}: ${t.eventTh}`).join('\n')
    );
  }

  if (dossier.misconceptionsVsReality.length > 0) {
    lines.push(
      '[ความเข้าใจผิด vs ความจริง]:\n' +
        dossier.misconceptionsVsReality
          .map((m) => `  - คิดผิด: ${m.mythTh} | ความจริง: ${m.realityTh}`)
          .join('\n')
    );
  }

  if (dossier.sources.length > 0) {
    lines.push(
      '[แหล่งอ้างอิงที่ค้นคว้า]: ' +
        dossier.sources
          .slice(0, 5)
          .map((s) => `${s.title} (${s.url})`)
          .join(' | ')
    );
  }

  return lines.join('\n\n');
}
