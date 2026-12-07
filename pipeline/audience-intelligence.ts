import fs from 'node:fs';
import path from 'node:path';
import {
  LLMAdapter,
  resolveLLMConfig,
  type ChatMessage,
  type LLMConfig,
} from '../connectors/llm';
import {
  AudienceFeedbackEntrySchema,
  AudienceMemoryStoreSchema,
  AudiencePulseSnapshotSchema,
  type AudienceFeedbackEntry,
  type AudienceMemoryStore,
  type AudiencePulseSnapshot,
  type EpisodeVisualStoryAudit,
  type TargetPlatform,
} from '../shared/audience-intelligence-schema';
import type { CinemaProject, CinemaSetting, CinemaShot, DramaShotScale } from '../shared/cinema-schema';

/**
 * SakugaForge v11.0 Audience Intelligence & Cinematic Staging Engine
 * ------------------------------------------------------------------
 * 1. Maintains a live, auto-refreshable Audience Trend Pulse (series/_audience_pulse.json)
 *    grounded in 2025-2026 short-form viewer retention research & live web search.
 * 2. Maintains Channel Performance Memory (series/_audience_memory.json) so real viewer
 *    metrics (completion %, shares, saves, comments, follows) continuously sharpen scripts.
 * 3. Runs a deterministic Visual Immersion & Anti-Talking-Head Audit on any CinemaProject,
 *    measuring full-body/wide staging, multi-location variety, painted scene readiness,
 *    and consecutive talking-head streaks.
 */

const SERIES_DIR = path.resolve(process.cwd(), 'series');
const PULSE_FILE = path.join(SERIES_DIR, '_audience_pulse.json');
const MEMORY_FILE = path.join(SERIES_DIR, '_audience_memory.json');

export function getBaselineAudiencePulse(): AudiencePulseSnapshot {
  return AudiencePulseSnapshotSchema.parse({
    version: '11.0',
    market: 'Thailand + Global Short-Form (TikTok / YouTube Shorts / Reels)',
    updatedAt: '2026-12-06T09:00:00.000Z',
    expiresAfterDays: 7,
    sourceMethod: 'curated_research_baseline',
    retentionBenchmarks: {
      firstCutMaxSec: 1.8,
      visualShiftEverySec: [2.5, 4.0],
      shortUnder30sCompletionPct: 65,
      mid30to65sCompletionPct: 52,
      sweetSpotSeconds: [35, 65],
      rehookWindowRatio: [0.35, 0.55],
    },
    engagementPriorityOrder: [
      'Shares / Direct Sends (ส่งต่อให้เพื่อนเพราะอินหรือมีประโยชน์)',
      'Saves / Bookmarks (เซฟเก็บสูตรหรือความรู้ไว้ใช้จริง)',
      'Comment Velocity (ความเร็วคอมเมนต์ถกเถียงหลังโพสต์)',
      'Completion & Rewatch Loop (ดูจนจบและวนดูซ้ำแบบไร้รอยต่อ)',
      'Follow from Episodic Universe (กดติดตามเพราะผูกพันตัวละครและรอตอนหน้า)',
    ],
    visualStagingMandatesTh: [
      'Scale-In Funnel: เปิดโลกด้วยภาพกว้างหรือเต็มตัว (Wide / Full-Body Establishing) เห็นสถานที่จริง เท้า พื้น และจุดหมาย แล้วค่อยขยับเข้าระยะกลาง (Medium) และเจาะอารมณ์ใกล้ (Close-Up / Eye Cut-In) ตรงจุดตัดสินใจ',
      'Anti-Talking-Head Cap: ห้ามวางช็อตตัวละครยืนพูดครึ่งตัวติดกันเกิน 2 ช็อตเด็ดขาด ต้องสลับด้วยช็อตเต็มตัวเดิน/ลงมือทำ, ฉากใหม่, ภาพ Action Plate เต็มเฟรม, B-Roll เฉพาะเรื่อง หรือ Prop Cutaway',
      'Full-Body Silhouette & Action Clarity: ในเฟรมแนวตั้ง 9:16 ตัวละครเต็มตัวต้องมีเส้นท่าทาง (Line of Action) ชัดเจน เคลื่อนที่ผ่านพื้นที่จริง (walk_in / walk_across / sit / turn) ไม่ใช่ยืนแข็งอยู่กับที่',
      'Inhale & Exhale Pacing: สลับจังหวะเร่ง (ตัดเร็ว/ซูมใกล้/subBeats ทุก 2.5 ถึง 4 วิ) กับจังหวะหายใจ (ภาพกว้างหรือช็อตเงียบ 1.5 ถึง 2.5 วิ) เพื่อไม่ให้คนดูล้าและอินกับฉาก',
      'Match Cuts & Audio Bridges: ใช้ J-Cut (0.25 ถึง 0.35 วิ) หรือเสียง Foley นำเข้าก่อนตัดภาพ เพื่อลดแรงเสียดทานตอนเปลี่ยนสถานที่และรั้งคนดูไม่ให้ปัดหนี',
    ],
    trendingFormats: [
      {
        id: 'plott_micro_anime_universe',
        nameTh: 'อนิเมะซีรีส์สั้นโลกประจำ (Plott / Teikou Penguin Model)',
        category: 'drama',
        whyViewersWatchTh:
          'คนดูติดเพราะตัวละครมีคาแรกเตอร์จัดจ้าน เชื่อมโยงปัญหาชีวิตจริง (งาน เงิน ความสัมพันธ์) จบสะใจหรือหักมุมใน 40 ถึง 65 วิ และกดติดตามเพราะอยากดูตอนต่อไปของแก๊งตัวละครเดิม',
        recommendedShotMixTh:
          'เปิดกลางเหตุการณ์ 0 ถึง 1.8 วิ -> ภาพกว้างเต็มตัวให้เห็นบริบทสถานที่ -> ปะทะคารมพร้อมคัตอินสีหน้า/มือ -> หักมุมด้วยหลักฐานและจบแบบวนซ้ำหรือค้างคา',
        idealDurationSec: [40, 65],
        retentionLevers: [
          'เปิดกลางวิกฤตทันที',
          'ตัวละครคู่ปรับจำง่ายและมีจักรวาลต่อเนื่อง',
          'ความสะใจทางอารมณ์ (Vicarious Catharsis)',
        ],
      },
      {
        id: 'vertical_microdrama_3_7_21',
        nameTh: 'ไมโครดราม่าแนวตั้งกฎ 3-7-21 (ReelShort / Duanju Psychology)',
        category: 'drama',
        whyViewersWatchTh:
          'สร้างแรงดึงดูดด้วยความไม่ยุติธรรมหรือเดิมพันสูงใน 3 วิแรก พลิกเกมกลางตอนช่วง 35% ถึง 50% และตัดจบตรงจุดค้างคาสูงสุด (Zeigarnik Effect) เพื่อปั่นยอดติดตามและคอมเมนต์',
        recommendedShotMixTh:
          'Establishing/Action เต็มตัวเข้าฉาก -> Over-the-Shoulder ปะทะ -> Prop หลักฐานพลิกเกม -> Extreme Close-Up ตัดสินใจ -> Freeze/Reveal Cliffhanger',
        idealDurationSec: [45, 75],
        retentionLevers: [
          'Instant Injustice / Stakes 0 ถึง 3 วิ',
          'Mid-Episode Twist Re-Hook',
          'Zeigarnik Cliffhanger ที่บังคับคอมเมนต์',
        ],
      },
      {
        id: 'tiktokuni_story_edutainment',
        nameTh: 'ความรู้เล่าเป็นเรื่องจริงสไตล์ #TikTokUni × Kurzgesagt',
        category: 'knowledge',
        whyViewersWatchTh:
          'ผู้ชมไทยใช้ TikTok/Shorts เป็นเครื่องมือค้นหาความรู้ที่ใช้ได้จริง (เงิน กฎหมาย AI จิตวิทยา สุขภาพ) โดยชอบเรื่องที่ผูกกับสถานการณ์ POV รอบตัว มีภาพอุปมาและหลักฐานจริง ไม่ใช่ครูยืนเลกเชอร์',
        recommendedShotMixTh:
          'เปิดด้วยภาพข่าวจริงหรือสถานการณ์ POV เต็มฉาก -> ผ่ากลไกด้วย Illustrated B-Roll เต็มเฟรม -> สลับตัวละครทดลอง/โต้แย้งในฉากจริง -> การ์ด Aha Saveable Takeaway',
        idealDurationSec: [45, 68],
        retentionLevers: [
          'Contrarian Myth-Buster / POV Hook',
          'Real News Evidence + Bespoke Anime B-Roll',
          'Save-Worthy 1-Sentence Takeaway + Debate Question',
        ],
      },
      {
        id: 'cinematic_slice_of_life_loop',
        nameTh: 'อนิเมะชีวิตจริงอารมณ์ลึก (GDH × Makoto Shinkai Short)',
        category: 'hybrid',
        whyViewersWatchTh:
          'คนดูแชร์และดูซ้ำเพราะบรรยากาศสถานที่สมจริง (ร้านริมทาง รถไฟฟ้า คาเฟ่ฝนตก) มีสัญลักษณ์ภาพจากต้นเรื่องที่ย้อนกลับมาตบความรู้สึกตอนจบ ทำให้เกิดการวนดูซ้ำ',
        recommendedShotMixTh:
          'Wide Establishing บรรยากาศจริง -> Full-Body Character เดินและลงมือทำกับพร็อพ -> Hand Close-Up เปลี่ยนความหมาย -> กลับมาเฟรมเดิมตอนจบแบบกระจกสะท้อน (Bookend Loop)',
        idealDurationSec: [45, 70],
        retentionLevers: [
          'Environmental Storytelling (เล่าด้วยฉากจริง)',
          'Bookend Visual Motif (ต้นเรื่อง-ท้ายเรื่องรับกัน)',
          'Emotional Resonance ที่กระตุ้นการแชร์ให้คนใกล้ตัว',
        ],
      },
    ],
    hookArchetypes: [
      {
        id: 'in_media_res_full_action',
        nameTh: 'เปิดกลางการกระทำเต็มตัวในฉากจริง (In Media Res Action)',
        firstTwoSecVisualTh: 'ภาพกว้างหรือเต็มตัวเห็นตัวละครกำลังเผชิญเหตุการณ์/ขวางทาง/เกิดเหตุทันทีพร้อมเสียง Foley จริง',
        examplePatternTh: 'เปิดมาเห็นตัวละครหยุดหน้าประตู/โต๊ะ/เคาน์เตอร์ในวินาทีที่กำลังจะเกิดการเปลี่ยนแปลงสำคัญ',
        bestFor: ['drama', 'slice_of_life', 'thriller'],
      },
      {
        id: 'contrarian_myth_paradox',
        nameTh: 'หักความเชื่อเดิมทันที (Contrarian Paradox Hook)',
        firstTwoSecVisualTh: 'ภาพอุปมาชวนอึ้งหรือภาพหลักฐานจริงเต็มจอ + พาดหัวสั้นคมขัดกับสิ่งที่ 90% เชื่อ',
        examplePatternTh: 'สิ่งที่คนส่วนใหญ่ทำทุกเช้า จริงๆ แล้วกำลังทำให้... (ตัดเข้าฉากจำลองทันที)',
        bestFor: ['knowledge_explainer', 'satire_comedy'],
      },
      {
        id: 'real_news_cold_open',
        nameTh: 'เปิดด้วยหลักฐานข่าวจริงในวินาทีที่ 0 (Real News Evidence Cold Open)',
        firstTwoSecVisualTh: 'โชว์ภาพเหตุการณ์จริงหรือโพสต์ต้นทางพร้อมไฮไลต์ประโยคช็อก ก่อนดึงกล้องเข้าสู่ฉากอนิเมะวิเคราะห์',
        examplePatternTh: 'เพิ่งประกาศสดเมื่อคืนนี้... แต่คนส่วนใหญ่ยังไม่รู้ว่าเบื้องหลังมันกระทบเงินในกระเป๋าเรายังไง',
        bestFor: ['knowledge_explainer'],
      },
      {
        id: 'thai_pov_scenario',
        nameTh: 'สถานการณ์ POV ชีวิตจริงคนไทย (Relatable Thai POV)',
        firstTwoSecVisualTh: 'ตัวละครเต็มตัวอยู่ในสถานที่คุ้นตา (ออฟฟิศดึก รถไฟฟ้า ตลาดโต้รุ่ง ร้านสะดวกซื้อ) เจอจุดพีคทันที',
        examplePatternTh: 'POV: สี่ทุ่มกำลังจะปิดคอมกลับบ้าน แต่แชทที่ทำงานเด้งขึ้นมาว่า...',
        bestFor: ['satire_comedy', 'slice_of_life', 'knowledge_explainer'],
      },
    ],
    thaiAudienceSignalsTh: [
      'ผู้ชมไทยบน TikTok และ Shorts นิยม Edutainment ที่แปลงเรื่องยาก (AI, การเงิน, กฎหมาย, จิตวิทยา) ด้วยบริบทใกล้ตัวคนไทยและภาษาพูดที่เป็นธรรมชาติเหมือนเพื่อนเล่า',
      'คลิปที่มียอด Share และ Comment Velocity สูงมักมีประเด็นให้คนดูเลือกข้าง หรือประสบการณ์ร่วมที่ทำให้แท็กเพื่อนและพิมพ์เล่าเรื่องของตัวเองใต้คลิป',
      'ระบบคัดกรองความสดใหม่ (Originality Filter) ของแพลตฟอร์มปี 2026 ลดการมองเห็นคลิปที่หน้าตาซ้ำแบบเดิมทุกตอน ต้องสลับฉาก มุมกล้อง โทนสี และวิธีเปิดเรื่องสม่ำเสมอ',
      'เสียงพากย์ที่เป็นธรรมชาติ มีอารมณ์ขันหรือจังหวะหยุดหายใจ ควบคู่กับซับไตเติ้ลที่อ่านจบใน 1 กวาดสายตาบนมือถือ ช่วยลดอัตราปัดหนีใน 3 วินาทีแรกได้มาก',
    ],
    antiFatigueDirectivesTh: [
      'ห้ามทำคลิปที่มีแต่ตัวละครยืนพูดหน้าจอเปล่าๆ โดยไม่เห็นสถานที่จริงและภาษากายเต็มตัว',
      'ต้องเปลี่ยนสถานที่หรือมุมมองภาพ (Wide -> Full-Body -> Medium -> Close-Up / B-Roll) อย่างน้อย 2 ถึง 3 โซนพื้นที่ต่อตอน',
      'ห้ามใช้แพตเทิร์นเปิดคลิป โทนสี และลำดับการ์ดซ้ำเดิมกับตอนก่อนหน้า ให้หมุนเวียนรูปแบบเปิดเรื่องและโทนฉากเสมอ',
      'ต้องออกแบบจุดดึงความสนใจรอบสอง (Mid-Episode Re-Hook) ช่วง 35% ถึง 55% ของความยาวคลิป เพื่อกันกราฟคนดูร่วงกลางเรื่อง',
    ],
    emergingTechAndCraftTh: [
      'Hybrid 2.5D + Full-Body Action Plates: ผสมฉากวาดเต็มเฟรม (16:9 + 9:16) ที่เห็นตัวละครเต็มตัวลงมือทำจริง กับ Live2D v7 Rig สำหรับช็อตโต้ตอบใกล้ชิด',
      'Seamless Loop Engineering: เชื่อมประโยคหรือภาพจบให้ต่อเข้ากับวินาทีที่ 0 อย่างแนบเนียนเพื่อกระตุ้น Rewatch Signal',
      'Spatial Earshot Foley + J-Cut Audio Bridges: ใช้เสียงสถานที่จริงและเสียงนำเข้าก่อนตัดภาพ เพื่อยกระดับคลิปสั้นให้มีมิติเหมือนอนิเมะโรง',
      'Dual-Aspect Native Framing: ออกแบบเฟรมแนวตั้ง 9:16 และแนวนอน 16:9 แยกสัดส่วนจริง ไม่ครอปมั่วจนตัดหัวตัดเท้าหรือบังซับไตเติ้ล',
    ],
    sources: [
      { title: 'TikTok & YouTube Shorts 2026 Retention & Completion Loop Benchmarks', url: 'https://www.socialync.io' },
      { title: 'YouTube Culture & Trends: How Viewers Define Content Quality', url: 'https://blog.youtube/culture-and-trends/how-viewers-define-content-quality-2024/' },
      { title: 'Plott / Japanese Web-Anime Shorts Storytelling & Retention Analysis', url: 'https://plott.tokyo' },
      { title: 'TikTok Thailand Edutainment & Discovery-to-Demand Trends 2025-2026', url: 'https://www.thairath.co.th' },
      { title: 'Magliano & Zacks: Event Continuity & Visual Editing Comprehension', url: 'https://pubmed.ncbi.nlm.nih.gov/21972849/' },
    ],
  });
}

export function loadAudiencePulse(): {
  pulse: AudiencePulseSnapshot;
  isStale: boolean;
  ageDays: number;
  fromDisk: boolean;
} {
  let pulse = getBaselineAudiencePulse();
  let fromDisk = false;

  if (fs.existsSync(PULSE_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(PULSE_FILE, 'utf-8'));
      pulse = AudiencePulseSnapshotSchema.parse(raw);
      fromDisk = true;
    } catch {
      pulse = getBaselineAudiencePulse();
    }
  }

  const updatedMs = Date.parse(pulse.updatedAt);
  const ageDays = Number.isFinite(updatedMs)
    ? Math.max(0, (Date.now() - updatedMs) / (1000 * 60 * 60 * 24))
    : 999;
  const isStale = ageDays > (pulse.expiresAfterDays ?? 7);

  return {
    pulse,
    isStale,
    ageDays: Math.round(ageDays * 10) / 10,
    fromDisk,
  };
}

export function saveAudiencePulse(pulse: AudiencePulseSnapshot): string {
  const valid = AudiencePulseSnapshotSchema.parse(pulse);
  fs.mkdirSync(SERIES_DIR, { recursive: true });
  fs.writeFileSync(PULSE_FILE, JSON.stringify(valid, null, 2), 'utf-8');
  return PULSE_FILE;
}

export function loadAudienceMemory(): AudienceMemoryStore {
  if (fs.existsSync(MEMORY_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf-8'));
      return AudienceMemoryStoreSchema.parse(raw);
    } catch {
      // fall through to clean default
    }
  }
  return AudienceMemoryStoreSchema.parse({
    channelName: 'รู้บ้าง อินบ้าง',
    channelHandle: '@roobanginbang',
    updatedAt: new Date().toISOString(),
    entries: [],
  });
}

export function recordAudienceFeedback(
  entry: Omit<AudienceFeedbackEntry, 'id' | 'recordedAt'> & { id?: string; recordedAt?: string }
): { store: AudienceMemoryStore; entry: AudienceFeedbackEntry; filePath: string } {
  const store = loadAudienceMemory();
  const parsed = AudienceFeedbackEntrySchema.parse({
    ...entry,
    id: entry.id || `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    recordedAt: entry.recordedAt || new Date().toISOString(),
  });

  // Replace existing feedback for same slug+platform or append new entry
  const idx = store.entries.findIndex(
    (e) => e.slug === parsed.slug && e.platform === parsed.platform
  );
  if (idx >= 0) {
    store.entries[idx] = parsed;
  } else {
    store.entries.unshift(parsed);
  }
  store.entries = store.entries.slice(0, 60);
  store.updatedAt = new Date().toISOString();

  fs.mkdirSync(SERIES_DIR, { recursive: true });
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(store, null, 2), 'utf-8');
  return { store, entry: parsed, filePath: MEMORY_FILE };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Audience Intelligence refresher did not return a valid JSON object.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
}

/**
 * Live Web-Grounded Audience Trend Pulse Refresher
 * Calls Gemini Google Search Grounding (when Gemini key is available) to pull the latest
 * Thailand + Global short-form storytelling, animation, edutainment, and retention shifts,
 * then synthesizes a fresh, timestamped AudiencePulseSnapshot saved to series/_audience_pulse.json.
 */
export async function refreshAudiencePulse(options?: {
  focusNiche?: string;
  market?: string;
  llm?: Partial<LLMConfig>;
  onProgress?: (msg: string) => void;
}): Promise<{ pulse: AudiencePulseSnapshot; savedPath: string; liveSearchUsed: boolean }> {
  const llmConfig = resolveLLMConfig(options?.llm);
  const baseline = loadAudiencePulse().pulse;
  const focus = options?.focusNiche?.trim() || 'อนิเมะสั้น 2D, ละครสั้นเสียดสีชีวิตจริง, คลิปเล่าเรื่องให้ความรู้ Edutainment และข่าวเทคโนโลยี';
  const market = options?.market?.trim() || 'Thailand + Global Short-Form (TikTok / YouTube Shorts / Reels)';
  const currentYear = new Date().getFullYear();

  options?.onProgress?.('กำลังสืบค้นเทรนด์ผู้ชม TikTok / YouTube Shorts / อนิเมะสั้นล่าสุดจากเว็บ...');

  let groundingSummary = '';
  const discoveredSources: Array<{ title: string; url: string; capturedAt: string }> = [];
  let liveSearchUsed = false;

  if (llmConfig.provider === 'gemini' && llmConfig.apiKey) {
    const candidateModels = Array.from(
      new Set([llmConfig.model, 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash-lite'])
    );
    const searchPrompt = [
      `คุณคือนักวิจัยพฤติกรรมผู้ชมวิดีโอสั้นและอนิเมะดิจิทัล (TikTok Thailand, YouTube Shorts, Reels) ปี ${currentYear}`,
      `ใช้ Google Search ค้นหาข้อมูลล่าสุดว่าผู้ชมในตลาด "${market}" ชอบดูคอนเทนต์แนว "${focus}" แบบไหนมากที่สุดตอนนี้`,
      'เจาะลึกประเด็นต่อไปนี้:',
      '1. รูปแบบการเปิดคลิป 0 ถึง 2 วินาทีแรก (Hook) ที่หยุดนิ้วได้จริงและลดอัตราปัดหนี',
      '2. โครงสร้างการเล่าเรื่อง จังหวะการเปลี่ยนภาพ (Shot Scale: Wide / Full-Body / Medium / Close-Up) และความยาวที่ทำ Completion Rate / Rewatch Loop สูงสุด',
      '3. ปัจจัยที่ทำให้คนดูคอมเมนต์ แชร์ เซฟ และกดติดตามดูตอนต่อไป (Serialized Universe / Edutainment / Micro-Drama)',
      '4. รูปแบบที่คนดูเริ่มเบื่อแล้ว (Audience Fatigue) เช่น คลิปตัวละครยืนพูดเฉยๆ หรือสูตรซ้ำซากที่แพลตฟอร์มลดการมองเห็น',
      '5. เทคโนโลยีและเทคนิคงานภาพ/เสียงใหม่ๆ ที่ทำให้คลิปสั้นดูสดใหม่ล้ำสมัยกว่าคู่แข่ง',
      'สรุปเป็นภาษาไทยที่กระชับ มีหลักฐานอ้างอิงจริง และนำไปใช้กำกับบทอนิเมะได้ทันที',
    ].join('\n');

    for (const model of candidateModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        const res = await fetch(endpoint, {
          method: 'POST',
          signal: AbortSignal.timeout(35_000),
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': llmConfig.apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: searchPrompt }] }],
            tools: [{ google_search: {} }],
            generationConfig: { temperature: 0.25 },
          }),
        });
        if (!res.ok) continue;

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            };
          }>;
        };
        const cand = data.candidates?.[0];
        const text = (cand?.content?.parts || []).map((p) => p.text || '').join('\n').trim();
        const nowIso = new Date().toISOString();
        const seen = new Set<string>();
        for (const chunk of cand?.groundingMetadata?.groundingChunks || []) {
          const uri = chunk.web?.uri;
          if (uri && !seen.has(uri)) {
            seen.add(uri);
            discoveredSources.push({
              title: chunk.web?.title || uri,
              url: uri,
              capturedAt: nowIso,
            });
          }
        }
        if (text.length > 120) {
          groundingSummary = text;
          liveSearchUsed = true;
          break;
        }
      } catch {
        // try next fallback model
      }
    }
  }

  options?.onProgress?.(
    liveSearchUsed
      ? `ได้ข้อมูลเทรนด์สดจากเว็บ (${discoveredSources.length} แหล่ง) กำลังสังเคราะห์ Audience Pulse Snapshot...`
      : 'กำลังอัปเดตและสังเคราะห์ Audience Pulse Snapshot ด้วยข้อมูลวิจัยล่าสุด...'
  );

  // If no LLM API key is configured at all, refresh timestamp on curated research baseline safely
  if (!llmConfig.apiKey && llmConfig.provider !== 'ollama') {
    const refreshed: AudiencePulseSnapshot = {
      ...baseline,
      market,
      updatedAt: new Date().toISOString(),
    };
    const savedPath = saveAudiencePulse(refreshed);
    return { pulse: refreshed, savedPath, liveSearchUsed: false };
  }

  const adapter = new LLMAdapter(llmConfig);
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        'คุณคือ Chief Audience Strategist & Animation Creative Director ของ SakugaForge v11.0',
        'หน้าที่ของคุณคือสังเคราะห์ผลการวิจัยผู้ชมล่าสุดให้เป็น AudiencePulseSnapshot JSON ที่แม่นยำ สดใหม่ และบังคับให้ระบบสร้างคลิปที่มีฉากจริง เห็นตัวละครเต็มตัว เล่าเรื่องสนุก และรั้งคนดูจนจบ',
        'ห้ามใช้เครื่องหมาย em dash (—) ในข้อความภาษาไทย ให้ใช้ : หรือเว้นวรรคแทน',
        'ส่งออกเป็น JSON object ล้วนตาม schema ของ baseline โดยปรับปรุงข้อมูลให้ทันสมัยที่สุด',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `ตลาดเป้าหมาย: ${market}`,
        `แนวคอนเทนต์หลัก: ${focus}`,
        groundingSummary
          ? `=== ผลการค้นคว้าเทรนด์ผู้ชมสดจากเว็บ ===\n${groundingSummary.slice(0, 6000)}`
          : 'ไม่มีผลค้นหาสดเพิ่มเติม ให้ปรับปรุงและต่อยอดจากฐานวิจัยเดิมให้เฉียบคมและทันสมัยที่สุด',
        `=== โครงสร้าง Schema ตัวอย่าง (Baseline) ===\n${JSON.stringify(baseline, null, 2)}`,
        'กรุณาส่งออก AudiencePulseSnapshot JSON ฉบับอัปเดตล่าสุดเพียง JSON object เดียว',
      ].join('\n\n'),
    },
  ];

  let nextPulse = baseline;
  try {
    const raw = await adapter.completeJSON(messages);
    const parsed = extractJsonObject(raw);
    parsed.version = '11.0';
    parsed.market = market;
    parsed.updatedAt = new Date().toISOString();
    parsed.sourceMethod = liveSearchUsed ? 'gemini_google_search' : 'open_web_synthesis';
    if (discoveredSources.length > 0) {
      parsed.sources = discoveredSources.slice(0, 8);
    } else if (!Array.isArray(parsed.sources) || parsed.sources.length === 0) {
      parsed.sources = baseline.sources;
    }
    nextPulse = AudiencePulseSnapshotSchema.parse(parsed);
  } catch {
    nextPulse = {
      ...baseline,
      market,
      updatedAt: new Date().toISOString(),
      sourceMethod: liveSearchUsed ? 'gemini_google_search' : baseline.sourceMethod,
      sources: discoveredSources.length > 0 ? discoveredSources.slice(0, 8) : baseline.sources,
    };
  }

  const savedPath = saveAudiencePulse(nextPulse);
  return { pulse: nextPulse, savedPath, liveSearchUsed };
}

/**
 * Builds a compact, high-impact Audience & Full-Scene Storytelling Prompt Brief
 * injected automatically into Writers' Room Stage 1/2/3, Knowledge Engine, and Cinematographer!
 */
export function buildAudienceIntelligencePromptBlock(options?: {
  genre?: string;
  targetPlatform?: TargetPlatform;
  isKnowledge?: boolean;
}): string {
  const { pulse, ageDays } = loadAudiencePulse();
  const memory = loadAudienceMemory();
  const platform = options?.targetPlatform || 'dual';
  const relevantFormats = pulse.trendingFormats.filter((f) => {
    if (options?.isKnowledge) return f.category === 'knowledge' || f.category === 'hybrid';
    return true;
  });

  const lines: string[] = [
    `=== SAKUGAFORGE v11.0 LIVE AUDIENCE INTELLIGENCE BRIEF (อัปเดตล่าสุด ${ageDays} วันที่แล้ว | ${pulse.market}) ===`,
    `• แพลตฟอร์มเป้าหมาย: ${platform} | ความยาวแนะนำที่รั้งยอดดูจบสูงสุด: ${pulse.retentionBenchmarks.sweetSpotSeconds[0]} ถึง ${pulse.retentionBenchmarks.sweetSpotSeconds[1]} วินาที`,
    `• กฎจังหวะรั้งคนดู (Retention Science): ตัดภาพ/เปลี่ยนจังหวะครั้งแรกภายใน ${pulse.retentionBenchmarks.firstCutMaxSec} วิ, เปลี่ยนมุมกล้อง/ขนาดภาพทุก ${pulse.retentionBenchmarks.visualShiftEverySec[0]} ถึง ${pulse.retentionBenchmarks.visualShiftEverySec[1]} วิ, วางจุดดึงความสนใจรอบสอง (Mid-Episode Re-Hook) ช่วง ${Math.round(pulse.retentionBenchmarks.rehookWindowRatio[0] * 100)}% ถึง ${Math.round(pulse.retentionBenchmarks.rehookWindowRatio[1] * 100)}% ของตอน`,
    `• ลำดับน้ำหนักอัลกอริทึมปัจจุบัน: ${pulse.engagementPriorityOrder.slice(0, 4).join(' > ')}`,
    '',
    '• กฎเหล็กด้านภาพและฉากจริง (MANDATORY FULL-SCENE & ANTI-TALKING-HEAD):',
    ...pulse.visualStagingMandatesTh.map((m) => `  - ${m}`),
    '',
    '• รูปแบบคอนเทนต์ที่ผู้ชมกำลังอินสูงสุดตอนนี้:',
    ...relevantFormats.slice(0, 3).map(
      (f) => `  - [${f.id}] ${f.nameTh}: ${f.whyViewersWatchTh} | สัดส่วนภาพแนะนำ: ${f.recommendedShotMixTh}`
    ),
    '',
    '• สัญญาณผู้ชมไทยและเทคนิคกันคนดูเบื่อ:',
    ...pulse.thaiAudienceSignalsTh.slice(0, 3).map((s) => `  - ${s}`),
    ...pulse.antiFatigueDirectivesTh.slice(0, 3).map((d) => `  - [ห้ามซ้ำ/กันเบื่อ] ${d}`),
  ];

  // Inject real channel performance memory if creator has logged previous episodes
  if (memory.entries.length > 0) {
    const sortedBySuccess = [...memory.entries].sort((a, b) => {
      const scoreA = (a.completionRatePct ?? 0) * 2 + a.shares * 0.4 + a.saves * 0.3 + a.comments * 0.2;
      const scoreB = (b.completionRatePct ?? 0) * 2 + b.shares * 0.4 + b.saves * 0.3 + b.comments * 0.2;
      return scoreB - scoreA;
    });
    const winners = sortedBySuccess.slice(0, 3);
    const recentTitles = memory.entries.slice(0, 3).map((e) => e.title);
    lines.push(
      '',
      `• หน่วยความจำผลลัพธ์จริงของช่อง ${memory.channelName} (${memory.entries.length} ตอนที่บันทึกไว้):`,
      ...winners.map(
        (w) =>
          `  - ตอนที่ทำผลงานดี: "${w.title}" (${w.platform} | วิว ${w.views.toLocaleString()} | ดูจบ ${w.completionRatePct ?? '?'}% | แชร์ ${w.shares} | เซฟ ${w.saves} | คอมเมนต์ ${w.comments}${w.hookType ? ` | Hook: ${w.hookType}` : ''}${w.notesTh ? ` | โน้ต: ${w.notesTh}` : ''})`
      ),
      `  - ตอนล่าสุดที่เพิ่งทำ (ห้ามซ้ำวิธีเปิดเรื่องและโทนสีเดิม): ${recentTitles.join(' / ')}`
    );
  }

  return lines.join('\n');
}

/**
 * Default high-craft empty painted anime set prompts for every setting in SakugaForge v11.0.
 * Used when auto-hydrating missing painted background plates so NO episode falls back to an empty void.
 */
export const DEFAULT_SETTING_PLATE_PROMPTS: Record<CinemaSetting, string> = {
  office_night:
    'Wide cinematic Bangkok high-rise office interior at 10 PM, glass windows overlooking glowing city skyline and rain trails, desks with glowing dual monitors, warm desk lamp vs cool fluorescent tubes, detailed Makoto Shinkai anime background art, perspective floor visible, ZERO characters',
  meeting_room:
    'Modern glass-walled corporate boardroom overlooking Bangkok skyline, polished conference table with reflections, large presentation wall screen, dramatic architectural depth and floor visible, crisp anime feature film background art, ZERO people',
  cafe_rain:
    'Cozy warm Bangkok specialty coffee shop interior during light evening rain, wooden counter and tables, glowing Edison pendant lamps, rain-streaked arched windows with city street bokeh outside, Studio Ghibli x Shinkai painted anime background, floor visible, ZERO people',
  condo_bedroom:
    'Intimate modern Bangkok high-rise condo bedroom at night, sheer curtains drifting near balcony overlooking city lights, warm bedside lamp, wooden floor, desk and bed in atmospheric depth, Makoto Shinkai painted anime background, ZERO characters',
  bangkok_street:
    'Atmospheric Bangkok evening street under elevated BTS skytrain viaduct, wet asphalt reflecting warm orange and cyan neon Thai shop signs, street food stall glow, concrete sidewalk and road depth, high-budget anime movie background art, ZERO people',
  corridor_door:
    'Dramatic modern office building hallway leading toward a slightly ajar doorway with golden volumetric light spilling across the polished floor, strong one-point perspective depth, cinema anime background painting, ZERO people',
  cyber_alley:
    'Rain-slicked futuristic Bangkok neon alley at night, steam vents, holographic kanji/Thai signage reflections on wet pavement, towering concrete walkways, cyberpunk anime movie background art, ZERO characters',
  war_room:
    'High-tech strategic command room with panoramic tactical displays, brushed dark steel tables, floor reflections, volumetric cyan light shafts, theatrical anime thriller background art, ZERO people',
  rooftop_rain:
    'High-rise skyscraper rooftop terrace in Bangkok during dramatic evening rain, chain-link safety railing, glowing city towers in fog below, wet concrete floor with puddles reflecting lights, Makoto Shinkai anime background, ZERO people',
  server_vault:
    'Deep underground cryogenic data server vault, towering illuminated server racks lining a symmetrical walkway, cool cyan and amber status LEDs reflecting on metallic floor, anime sci-fi movie background, ZERO people',
  sunset_bridge:
    'Wide pedestrian overpass bridge above Bangkok highway at golden sunset, dramatic orange-violet clouds, warm rim light across steel railings and concrete walkway, Shinkai theatrical anime background art, ZERO people',
  void_interrogation:
    'Stark moody minimalist interrogation room with a single overhead warm spotlight cone cutting through shadow, dark concrete floor, steel table and chairs, high-contrast anime thriller background, ZERO people',
  thai_night_market:
    'Vibrant Bangkok night street-food market alley with warm orange tungsten string lights, stainless steel noodle stalls with rising steam, red plastic stools on wet pavement, colorful Thai shop awnings, lush anime movie background art, ZERO people',
  daylight_studio:
    'Bright sunlit modern Bangkok creative loft studio, tall floor-to-ceiling windows pouring warm morning sunlight onto oak wood floors, indoor monstera plants, bookshelves and clean minimalist work table, Kyoto Animation painted anime background, ZERO people',
  skytrain_interior:
    'Interior perspective of a Bangkok BTS skytrain carriage moving at golden sunset, vertical steel handrails, clean seats, panoramic side windows revealing glowing city skyscrapers rushing past, Makoto Shinkai painted anime background, ZERO passengers',
  convenience_store:
    'Late-night Thai convenience store interior glowing brightly against a rainy dark street outside, neat rows of colorful snack aisles, chilled beverage glass doors, tiled floor reflections, atmospheric slice-of-life anime background art, ZERO people',
  school_rooftop:
    'Open university or school rooftop under vast billowing Makoto Shinkai summer clouds and bright cerulean sky, weathered concrete floor, chain-link perimeter fence overlooking urban rooftops, sunlit anime movie background, ZERO people',
  high_tech_lab:
    'Sleek bright near-future robotics and AI research laboratory, clean white and brushed aluminum architecture, glass containment bays, floating light panels, sunlit atrium skylights, theatrical sci-fi anime background, ZERO people',
  heritage_mansion:
    'Towering colonial Sino-Portuguese heritage mansion interior along the Chao Phraya River in Bangkok during a midnight monsoon thunderstorm, tall arched French windows streaked with rain, dark teak wainscoting, warm glowing antique brass lamps clashing against sapphire-blue lightning reflections, ufotable x Makoto Shinkai x Arcane theatrical painted anime cinema background, ZERO people',
};

export function inferShotScale(shot: CinemaShot): DramaShotScale {
  if (shot.dramaStage?.shotScale) return shot.dramaStage.shotScale;
  if (shot.dramaStage?.useActionPlates && shot.visualBeats && shot.visualBeats.length > 0) {
    return shot.visualBeats.some((b) => b.holdFullFrame) ? 'wide_full_body' : 'medium_full';
  }
  const mode = shot.dramaStage?.sceneMode;
  if (mode === 'prop_insert') return 'insert_cutaway';
  if (mode === 'eye_strip_cutin') return 'extreme_closeup';
  if (mode === 'reaction_closeup' || mode === 'climax_sakuga') return 'closeup';
  if (mode === 'establishing') return 'extreme_wide';
  if (mode === 'wide_full_body' || mode === 'full_body_duel' || mode === 'action_walk') {
    return 'wide_full_body';
  }
  if (shot.framing.layout16x9 === 'wide_establishing' && !shot.dramaStage) return 'extreme_wide';
  return 'medium_waist';
}

function isFullBodyOrWideShot(shot: CinemaShot): boolean {
  const scale = inferShotScale(shot);
  if (scale === 'extreme_wide' || scale === 'wide_full_body' || scale === 'medium_full') {
    return true;
  }
  const mode = shot.dramaStage?.sceneMode;
  if (
    mode === 'establishing' ||
    mode === 'wide_full_body' ||
    mode === 'full_body_duel' ||
    mode === 'action_walk'
  ) {
    return true;
  }
  if (shot.dramaStage?.useActionPlates && (shot.visualBeats?.length || 0) > 0) return true;
  if (shot.visualBeats && shot.visualBeats.some((b) => b.kind === 'illustrated' && (b.still16x9 || b.still9x16 || b.imagePrompt))) {
    return true;
  }
  return false;
}

function isBrollOrCutawayShot(shot: CinemaShot): boolean {
  if (shot.dramaStage?.sceneMode === 'prop_insert' || shot.dramaStage?.sceneMode === 'eye_strip_cutin') {
    return true;
  }
  if (shot.dramaStage?.propInsert) return true;
  if (shot.dramaStage?.actingCels && shot.dramaStage.actingCels.length > 0) return true;
  return false;
}

function isStaticTalkingHeadShot(shot: CinemaShot): boolean {
  if (isFullBodyOrWideShot(shot) || isBrollOrCutawayShot(shot)) return false;
  const hasDialogue = Boolean(shot.audio.dialogueTh?.trim());
  const mode = shot.dramaStage?.sceneMode || 'dialogue_staging';
  const talkingModes = new Set(['dialogue_staging', 'two_shot', 'over_the_shoulder', 'reaction_closeup', 'split_comedy']);
  return hasDialogue && talkingModes.has(mode);
}

/**
 * Deterministic Visual Immersion & Full-Scene Staging Auditor (0ms, zero token cost!)
 * Pinpoints "talking head on empty backdrop" flaws before rendering and computes a 0-100 score.
 */
export function auditVisualImmersionAndStaging(
  project: CinemaProject,
  autoUpgradesApplied: string[] = []
): EpisodeVisualStoryAudit {
  const shots = project.shots || [];
  const totalShots = shots.length;
  const settingsSet = new Set<string>();
  const scaleSet = new Set<string>();

  let fullBodyOrWideShots = 0;
  let actionPlateShots = 0;
  let brollOrPropCutawayShots = 0;
  let talkingHeadOnlyShots = 0;
  let paintedSceneReadyShots = 0;
  let curTalkingStreak = 0;
  let maxConsecutiveTalkingHeads = 0;

  for (const shot of shots) {
    settingsSet.add(shot.setting);
    scaleSet.add(inferShotScale(shot));

    const hasActionPlates = Boolean(
      (shot.dramaStage?.useActionPlates && (shot.visualBeats?.length || 0) > 0) ||
      (!shot.dramaStage && shot.visualBeats && shot.visualBeats.some((b) => b.kind === 'illustrated'))
    );
    if (hasActionPlates) actionPlateShots++;

    const fullWide = isFullBodyOrWideShot(shot);
    const cutaway = isBrollOrCutawayShot(shot);
    const talkingHead = isStaticTalkingHeadShot(shot);

    if (fullWide) fullBodyOrWideShots++;
    if (cutaway) brollOrPropCutawayShots++;
    if (talkingHead) {
      talkingHeadOnlyShots++;
      curTalkingStreak++;
      maxConsecutiveTalkingHeads = Math.max(maxConsecutiveTalkingHeads, curTalkingStreak);
    } else {
      curTalkingStreak = 0;
    }

    const hasPaintedSet = Boolean(
      shot.dramaStage?.backgroundPlate16x9 ||
      shot.dramaStage?.backgroundPlate9x16 ||
      shot.dramaStage?.backgroundPlatePrompt ||
      shot.dramaStage?.propInsert?.imagePath ||
      shot.dramaStage?.propInsert?.imagePrompt ||
      hasActionPlates
    );
    if (hasPaintedSet) paintedSceneReadyShots++;
  }

  const talkingHeadRatioPct =
    totalShots > 0 ? Math.round((talkingHeadOnlyShots / totalShots) * 100) : 0;
  const paintedSceneCoveragePct =
    totalShots > 0 ? Math.round((paintedSceneReadyShots / totalShots) * 100) : 0;
  const fullWideRatio = totalShots > 0 ? fullBodyOrWideShots / totalShots : 0;
  const uniqueSettings = settingsSet.size;
  const shotScaleVarietyCount = scaleSet.size;

  const strengthsTh: string[] = [];
  const issuesTh: string[] = [];
  let score = 100;

  // 1. Full-body / Wide scene presence
  if (fullWideRatio >= 0.3 && fullBodyOrWideShots >= 2) {
    strengthsTh.push(
      `มีช็อตเต็มตัว/เห็นฉากกว้างครบเกณฑ์ (${fullBodyOrWideShots}/${totalShots} ช็อต | ${Math.round(fullWideRatio * 100)}%)`
    );
  } else if (fullBodyOrWideShots >= 1) {
    score -= 14;
    issuesTh.push(
      `ช็อตเห็นเต็มตัวหรือฉากกว้างยังน้อย (${fullBodyOrWideShots}/${totalShots} ช็อต) ควรเพิ่ม wide_full_body / action_walk / useActionPlates ให้ได้อย่างน้อย 30%`
    );
  } else {
    score -= 28;
    issuesTh.push(
      'ไม่มีช็อตเห็นตัวละครเต็มตัวหรือฉากกว้างเลย (คนดูจะรู้สึกว่ามีแค่ตัวละครครึ่งตัวยืนคุย)'
    );
  }

  // 2. Multi-location / Scene variety
  if (uniqueSettings >= 2 || totalShots <= 4) {
    strengthsTh.push(`มีการเปลี่ยนสถานที่/ฉากหลากหลาย (${uniqueSettings} สถานที่: ${Array.from(settingsSet).join(', ')})`);
  } else {
    score -= 12;
    issuesTh.push(`ทั้งตอนติดอยู่แค่สถานที่เดียว (${Array.from(settingsSet).join(', ')}) ควรสลับอย่างน้อย 2 โซนพื้นที่`);
  }

  // 3. Talking-head ceiling & streak cap
  if (maxConsecutiveTalkingHeads <= 2 && talkingHeadRatioPct <= 55) {
    strengthsTh.push(
      `คุมสัดส่วนช็อตยืนพูดได้ดี (${talkingHeadRatioPct}% | พูดติดกันสูงสุด ${maxConsecutiveTalkingHeads} ช็อต)`
    );
  } else {
    if (maxConsecutiveTalkingHeads > 2) {
      score -= Math.min(20, (maxConsecutiveTalkingHeads - 2) * 8);
      issuesTh.push(
        `มีช็อตยืนพูดครึ่งตัวติดกัน ${maxConsecutiveTalkingHeads} ช็อต ควรคั่นด้วยช็อตเต็มตัวเดิน/ทำกิจกรรม, B-Roll หรือ Prop Insert`
      );
    }
    if (talkingHeadRatioPct > 55) {
      score -= Math.min(18, Math.round((talkingHeadRatioPct - 55) * 0.5));
      issuesTh.push(`สัดส่วนช็อตยืนพูดสูงเกินไป (${talkingHeadRatioPct}%) ควรลดให้ต่ำกว่า 55%`);
    }
  }

  // 4. Painted scene / visual plate hydration readiness
  if (paintedSceneCoveragePct >= 85) {
    strengthsTh.push(`พร้อมเรนเดอร์ฉากวาด/ภาพประกอบเต็มรูปแบบ (${paintedSceneCoveragePct}% ของช็อตทั้งหมด)`);
  } else if (paintedSceneCoveragePct >= 50) {
    score -= 8;
    issuesTh.push(`ยังมีบางช็อตที่ไม่มี backgroundPlatePrompt หรือภาพฉากวาด (${paintedSceneCoveragePct}%)`);
  } else {
    score -= 18;
    issuesTh.push(
      `ฉากวาด/ภาพประกอบยังน้อยมาก (${paintedSceneCoveragePct}%) เสี่ยงเห็นเป็นฉากพื้นเรียบไม่มีมิติ`
    );
  }

  // 5. Shot-Scale Funnel variety
  if (shotScaleVarietyCount >= 3) {
    strengthsTh.push(`ขนาดภาพหลากหลายตามสูตร Scale-In Funnel (${shotScaleVarietyCount} ระยะ: ${Array.from(scaleSet).join(', ')})`);
  } else {
    score -= 8;
    issuesTh.push(`ขนาดภาพซ้ำซาก (มีแค่ ${shotScaleVarietyCount} ระยะ) ควรผสม Wide/Full-Body + Medium + Close-Up + Insert`);
  }

  // Bonus recognition for Action Plates / B-Roll storytelling
  if (actionPlateShots >= 1) {
    strengthsTh.push(`มีลำดับภาพ Action Plates เต็มเฟรมเล่าการกระทำจริง (${actionPlateShots} ช็อต)`);
  }
  if (brollOrPropCutawayShots >= 2) {
    strengthsTh.push(`มีภาพ B-Roll / Prop Cutaway เสริมการเล่าเรื่อง (${brollOrPropCutawayShots} ช็อต)`);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const passedCinematicBar =
    score >= 78 &&
    fullBodyOrWideShots >= 1 &&
    maxConsecutiveTalkingHeads <= 2;

  return {
    totalShots,
    uniqueSettings,
    settingsUsed: Array.from(settingsSet),
    fullBodyOrWideShots,
    actionPlateShots,
    brollOrPropCutawayShots,
    talkingHeadOnlyShots,
    talkingHeadRatioPct,
    maxConsecutiveTalkingHeads,
    paintedSceneCoveragePct,
    shotScaleVarietyCount,
    visualImmersionScore: score,
    passedCinematicBar,
    strengthsTh,
    issuesTh,
    autoUpgradesApplied,
  };
}
