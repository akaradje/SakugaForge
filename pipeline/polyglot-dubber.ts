import fs from 'node:fs';
import path from 'node:path';
import { LLMAdapter, type LLMConfig } from '../connectors/llm';
import type { TTSProviderName } from '../connectors/tts';
import {
  CinemaProjectSchema,
  type CinemaProject,
  type DramaPropInsert,
} from '../shared/cinema-schema';
import {
  getLanguageProfile,
  type SupportedDubLanguage,
} from '../shared/polyglot-languages';
import type { VideoFormat } from '../shared/schema';
import { buildCinemaAudioMaster, type CinemaAudioMasterResult } from './cinema-audio';
import { renderCinemaProject, type RenderCinemaResult } from './cinema-renderer';
import { hydrateCinemaVisuals } from './cinema-visuals';

export interface PolyglotUploadPack {
  language: SupportedDubLanguage;
  title: string;
  description: string;
  hashtags: string[];
  pinnedComment: string;
}

export interface TranscreationResult {
  project: CinemaProject;
  uploadPack: PolyglotUploadPack;
  modelUsed: string;
  reusedCachedScript: boolean;
}

export interface DubEpisodeOptions {
  scriptPath?: string;
  project?: CinemaProject;
  languages: SupportedDubLanguage[];
  /** When true, runs full Audio-First TTS + Prosody + Lip-Sync Retiming + Remotion Render */
  render?: boolean;
  /** When true, runs Audio-First TTS + Prosody + Lip-Sync Retiming WITHOUT full video render */
  buildAudioOnly?: boolean;
  formats?: VideoFormat[];
  /** Optional subset of shotIds (e.g. ['q04']) for rapid multi-language preview rendering */
  shotFilter?: string[];
  ttsProvider?: TTSProviderName;
  concurrency?: number;
  forceTranscreate?: boolean;
  llm?: Partial<LLMConfig>;
  onProgress?: (lang: SupportedDubLanguage, stage: string, message: string) => void;
}

export interface DubLanguageOutput {
  language: SupportedDubLanguage;
  slug: string;
  scriptPath: string;
  uploadPackPath: string;
  uploadPack: PolyglotUploadPack;
  project: CinemaProject;
  audioMaster?: CinemaAudioMasterResult;
  render?: RenderCinemaResult;
}

interface PropInsertTextPatch {
  title?: string;
  subtitle?: string;
  quoteText?: string;
  newsDate?: string;
  newsSource?: string;
  calloutTags?: string[];
  statLabel?: string;
  statValue?: string;
  statDetail?: string;
  messages?: Array<{ sender: string; text: string }>;
  points?: string[];
  cards?: Array<{ title: string; detail: string; badge?: string }>;
  options?: Array<{ label: string; detail?: string }>;
  footerNote?: string;
}

function extractPropInsertTexts(prop?: DramaPropInsert): PropInsertTextPatch | undefined {
  if (!prop) return undefined;
  const p = prop as Record<string, unknown>;
  const out: PropInsertTextPatch = {};
  const strKeys: Array<keyof PropInsertTextPatch> = [
    'title',
    'subtitle',
    'quoteText',
    'newsDate',
    'newsSource',
    'statLabel',
    'statValue',
    'statDetail',
    'footerNote',
  ];
  let any = false;
  for (const k of strKeys) {
    if (typeof p[k] === 'string' && (p[k] as string).trim()) {
      (out as Record<string, unknown>)[k] = p[k];
      any = true;
    }
  }
  if (Array.isArray(p.calloutTags) && p.calloutTags.length > 0) {
    out.calloutTags = p.calloutTags.map(String);
    any = true;
  }
  if (Array.isArray(p.points) && p.points.length > 0) {
    out.points = p.points.map(String);
    any = true;
  }
  if (Array.isArray(p.messages) && p.messages.length > 0) {
    out.messages = (p.messages as Array<{ sender?: string; text?: string }>).map((m) => ({
      sender: String(m.sender || ''),
      text: String(m.text || ''),
    }));
    any = true;
  }
  if (Array.isArray(p.cards) && p.cards.length > 0) {
    out.cards = (p.cards as Array<{ title?: string; detail?: string; badge?: string }>).map((c) => ({
      title: String(c.title || ''),
      detail: String(c.detail || ''),
      ...(c.badge ? { badge: String(c.badge) } : {}),
    }));
    any = true;
  }
  if (Array.isArray(p.options) && p.options.length > 0) {
    out.options = (p.options as Array<{ label?: string; detail?: string }>).map((o) => ({
      label: String(o.label || ''),
      ...(o.detail ? { detail: String(o.detail) } : {}),
    }));
    any = true;
  }
  return any ? out : undefined;
}

function applyPropInsertTexts(prop: DramaPropInsert | undefined, patch: PropInsertTextPatch | undefined) {
  if (!prop || !patch) return;
  const p = prop as Record<string, unknown>;
  const strKeys: Array<keyof PropInsertTextPatch> = [
    'title',
    'subtitle',
    'quoteText',
    'newsDate',
    'newsSource',
    'statLabel',
    'statValue',
    'statDetail',
    'footerNote',
  ];
  for (const k of strKeys) {
    if (typeof patch[k] === 'string' && (patch[k] as string).trim()) {
      p[k] = patch[k];
    }
  }
  if (Array.isArray(patch.calloutTags) && Array.isArray(p.calloutTags)) {
    p.calloutTags = patch.calloutTags.slice(0, p.calloutTags.length);
  }
  if (Array.isArray(patch.points) && Array.isArray(p.points)) {
    p.points = patch.points.slice(0, p.points.length);
  }
  if (Array.isArray(patch.messages) && Array.isArray(p.messages)) {
    const orig = p.messages as Array<Record<string, unknown>>;
    patch.messages.forEach((m, idx) => {
      if (!orig[idx]) return;
      if (m.sender) orig[idx].sender = m.sender;
      if (m.text) orig[idx].text = m.text;
    });
  }
  if (Array.isArray(patch.cards) && Array.isArray(p.cards)) {
    const orig = p.cards as Array<Record<string, unknown>>;
    patch.cards.forEach((c, idx) => {
      if (!orig[idx]) return;
      if (c.title) orig[idx].title = c.title;
      if (c.detail) orig[idx].detail = c.detail;
      if (c.badge) orig[idx].badge = c.badge;
    });
  }
  if (Array.isArray(patch.options) && Array.isArray(p.options)) {
    const orig = p.options as Array<Record<string, unknown>>;
    patch.options.forEach((o, idx) => {
      if (!orig[idx]) return;
      if (o.label) orig[idx].label = o.label;
      if (o.detail) orig[idx].detail = o.detail;
    });
  }
}

function formatUploadPackTxt(pack: PolyglotUploadPack, slug: string): string {
  const tagsLine = pack.hashtags
    .map((h) => (h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`))
    .join(' ');
  return [
    `==========================================================`,
    `SakugaForge Polyglot Empire v15.0 — Upload Kit (${pack.language.toUpperCase()})`,
    `Slug: ${slug}`,
    `==========================================================`,
    ``,
    `[TITLE]`,
    pack.title,
    ``,
    `[CAPTION / DESCRIPTION + HASHTAGS]`,
    pack.description,
    tagsLine,
    ``,
    `[PINNED COMMENT]`,
    pack.pinnedComment,
    ``,
  ].join('\n');
}

/**
 * Polyglot Empire™ v15.0 — Cultural Transcreation Engine
 * Translates & culturally adapts an entire SakugaForge episode (dialogue, cover, impact text,
 * prop cards, actor names, and platform Upload Kit) in ONE coherent LLM pass while locking
 * 100% of visual assets, rigs, Depth Packs, Normal Maps, Mesh Rigs, and Sakuga Bursts intact!
 */
export async function transcreateCinemaProject(
  sourceProject: CinemaProject,
  targetLanguage: SupportedDubLanguage,
  options?: { llm?: Partial<LLMConfig> }
): Promise<TranscreationResult> {
  const profile = getLanguageProfile(targetLanguage);
  const sourceSlug = sourceProject.slug || 'episode';
  const dubSlug = targetLanguage === (sourceProject.language || 'th')
    ? sourceSlug
    : `${sourceSlug}-${targetLanguage}`;

  if (targetLanguage === (sourceProject.language || 'th')) {
    const cloned = structuredClone(sourceProject);
    cloned.language = targetLanguage;
    return {
      project: cloned,
      uploadPack: {
        language: targetLanguage,
        title: cloned.title,
        description: cloned.subtitle || cloned.title,
        hashtags: ['#SakugaForge', '#AnimeExplainer'],
        pinnedComment: profile.defaultCallToAction,
      },
      modelUsed: 'passthrough',
      reusedCachedScript: true,
    };
  }

  // Build compact localization payload (ONLY human-facing text, ZERO paths or coordinates!)
  const manifest = {
    title: sourceProject.title,
    subtitle: sourceProject.subtitle,
    actors: sourceProject.actors.map((a) => ({ id: a.id, name: a.name, role: a.role })),
    thumbnail: sourceProject.thumbnail
      ? {
          headline: sourceProject.thumbnail.headline,
          badge: sourceProject.thumbnail.badge,
          kickerText: sourceProject.thumbnail.kickerText,
          highlightPhrase: sourceProject.thumbnail.highlightPhrase,
          newsSourceBadge: sourceProject.thumbnail.newsSourceBadge,
          newsQuoteCaption: sourceProject.thumbnail.newsQuoteCaption,
        }
      : undefined,
    shots: sourceProject.shots.map((s) => ({
      shotId: s.shotId,
      speakerId: s.performance.actorId,
      emotion: s.audio.voiceEmotionTag,
      dialogue: s.audio.dialogueTh || '',
      hudNote: s.hudNote || undefined,
      titleCard: s.titleCard || undefined,
      locationSlate: s.dramaStage?.locationSlate || undefined,
      impactText: s.dramaStage?.impactText || undefined,
      propInsert: extractPropInsertTexts(s.dramaStage?.propInsert),
      subBeats: s.dramaStage?.subBeats
        ?.map((sb, idx) => ({
          idx,
          impactText: sb.impactText || undefined,
          propInsert: extractPropInsertTexts(sb.propInsert),
        }))
        .filter((x) => x.impactText || x.propInsert),
    })),
  };

  const llm = new LLMAdapter({ temperature: 0.65, ...(options?.llm || {}) });

  const systemPrompt = `You are a world-class anime localization director and viral short-form transcreator.
Target Language: ${profile.nameEn} (${profile.nativeName}, BCP-47: ${profile.bcp47}).
Localization Direction: ${profile.transcreationGuide}

CRITICAL RULES:
1. TRANSCREATE — NEVER translate stiffly word-for-word. Make every line sound 100% native, sharp, funny, and high-retention in ${profile.nameEn}.
2. SYLLABLE & PACING PARITY: Keep each shot's spoken dialogue close in spoken duration (+/- 15%) to the original so the visual cut rhythm stays snappy.
3. KEEP REAL FACTS 100% ACCURATE: Preserve all numbers ($3,000, $28, 2020, 2026, BIP 360, Google Quantum AI, qubits, usernames like u/QuantumTrader19) accurately.
4. LOCALIZE ALL ON-SCREEN TEXT: Localize actor display names naturally (e.g. "ซัน" -> "Sun" in EN or "サン" in JA; "มิ้นท์" -> "Mint" in EN or "ミント" in JA), thumbnail headline/highlightPhrase (short punchy 2-6 words!), impactText (1-3 explosive words!), hudNote, locationSlate, and propInsert cards.
5. For "thumbnail.highlightPhrase", ensure it is an EXACT substring of "thumbnail.headline" so the 2-color magazine cover highlighter matches it!
6. Return STRICT valid JSON matching the exact schema requested with ZERO markdown commentary.`;

  const userPrompt = `Transcreate this SakugaForge anime episode into ${profile.nameEn} (${profile.nativeName}) and generate a native viral Upload Pack.

SOURCE MANIFEST JSON:
${JSON.stringify(manifest, null, 2)}

RETURN THIS EXACT JSON STRUCTURE:
{
  "title": "...",
  "subtitle": "...",
  "actors": [{ "id": "same_id", "name": "Localized Name" }],
  "thumbnail": {
    "headline": "Short punchy cover headline",
    "badge": "...",
    "kickerText": "...",
    "highlightPhrase": "Exact substring of headline",
    "newsSourceBadge": "...",
    "newsQuoteCaption": "..."
  },
  "shots": [
    {
      "shotId": "same_shotId",
      "dialogue": "Transcreated spoken line in ${profile.nameEn}",
      "hudNote": "optional",
      "titleCard": { "eyebrow": "...", "headline": "...", "subline": "..." },
      "locationSlate": "optional",
      "impactText": "optional short impact stamp",
      "propInsert": { ...same keys if present in source... },
      "subBeats": [{ "idx": 0, "impactText": "...", "propInsert": { ... } }]
    }
  ],
  "uploadPack": {
    "title": "Scroll-stopping native video title",
    "description": "Punchy 2-3 line native hook description for TikTok/Shorts",
    "hashtags": ["#Tag1", "#Tag2", "#Tag3", "#Tag4", "#Tag5", "#Tag6"],
    "pinnedComment": "Engaging native question to spark comments"
  }
}`;

  const rawJson = await llm.completeJSON([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ]);

  const parsed = JSON.parse(rawJson) as {
    title?: string;
    subtitle?: string;
    actors?: Array<{ id: string; name: string }>;
    thumbnail?: Record<string, string>;
    shots?: Array<{
      shotId: string;
      dialogue?: string;
      hudNote?: string;
      titleCard?: { eyebrow?: string; headline: string; subline?: string };
      locationSlate?: string;
      impactText?: string;
      propInsert?: PropInsertTextPatch;
      subBeats?: Array<{ idx: number; impactText?: string; propInsert?: PropInsertTextPatch }>;
    }>;
    uploadPack?: {
      title?: string;
      description?: string;
      hashtags?: string[];
      pinnedComment?: string;
    };
  };

  const cloned: CinemaProject = structuredClone(sourceProject);
  cloned.slug = dubSlug;
  cloned.language = targetLanguage;
  if (parsed.title?.trim()) cloned.title = parsed.title.trim();
  if (typeof parsed.subtitle === 'string') cloned.subtitle = parsed.subtitle.trim();

  // Map localized actor display names while preserving 100% of rigs, sprites & voices!
  const actorNameMap = new Map((parsed.actors || []).map((a) => [a.id, a.name]));
  for (const actor of cloned.actors) {
    const locName = actorNameMap.get(actor.id);
    if (locName?.trim()) actor.name = locName.trim();
  }

  // Localize Magazine Cover Thumbnail fields while keeping exact image paths!
  if (cloned.thumbnail && parsed.thumbnail) {
    const t = parsed.thumbnail;
    if (t.headline?.trim()) cloned.thumbnail.headline = t.headline.trim();
    if (t.badge?.trim()) cloned.thumbnail.badge = t.badge.trim();
    if (t.kickerText?.trim()) cloned.thumbnail.kickerText = t.kickerText.trim();
    if (t.highlightPhrase?.trim()) cloned.thumbnail.highlightPhrase = t.highlightPhrase.trim();
    if (t.newsSourceBadge?.trim()) cloned.thumbnail.newsSourceBadge = t.newsSourceBadge.trim();
    if (t.newsQuoteCaption?.trim()) cloned.thumbnail.newsQuoteCaption = t.newsQuoteCaption.trim();
  }

  // Apply shot-level transcreations AND clear stale source-language audio/lip-sync timelines!
  const shotPatchMap = new Map((parsed.shots || []).map((s) => [s.shotId, s]));
  for (const shot of cloned.shots) {
    const patch = shotPatchMap.get(shot.shotId);
    if (patch) {
      if (typeof patch.dialogue === 'string' && shot.audio.dialogueTh?.trim()) {
        shot.audio.dialogueTh = patch.dialogue.trim();
      }
      if (patch.hudNote?.trim() && shot.hudNote) shot.hudNote = patch.hudNote.trim();
      if (patch.titleCard?.headline && shot.titleCard) {
        shot.titleCard = {
          eyebrow: patch.titleCard.eyebrow || shot.titleCard.eyebrow,
          headline: patch.titleCard.headline,
          subline: patch.titleCard.subline || shot.titleCard.subline,
        };
      }
      if (shot.dramaStage) {
        if (patch.locationSlate?.trim() && shot.dramaStage.locationSlate) {
          shot.dramaStage.locationSlate = patch.locationSlate.trim();
        }
        if (patch.impactText?.trim() && shot.dramaStage.impactText) {
          shot.dramaStage.impactText = patch.impactText.trim();
        }
        if (patch.propInsert) {
          applyPropInsertTexts(shot.dramaStage.propInsert, patch.propInsert);
        }
        if (Array.isArray(patch.subBeats) && Array.isArray(shot.dramaStage.subBeats)) {
          for (const sbPatch of patch.subBeats) {
            const targetSb = shot.dramaStage.subBeats[sbPatch.idx];
            if (!targetSb) continue;
            if (sbPatch.impactText?.trim() && targetSb.impactText) {
              targetSb.impactText = sbPatch.impactText.trim();
            }
            if (sbPatch.propInsert) {
              applyPropInsertTexts(targetSb.propInsert, sbPatch.propInsert);
            }
          }
        }
      }
    }

    // Clear old Thai audio/lip-sync/prosody fields so Audio-First Timeline rebuilds 100% from target TTS!
    delete shot.audioPath;
    delete shot.audioDurationSec;
    delete shot.durationInFrames;
    delete shot.voiceOffsetSec;
    delete shot.captions;
    delete shot.captions9x16;
    delete shot.voiceEnvelope;
    delete shot.prosodyTrack;
  }

  const uploadPack: PolyglotUploadPack = {
    language: targetLanguage,
    title: parsed.uploadPack?.title?.trim() || cloned.title,
    description: parsed.uploadPack?.description?.trim() || cloned.subtitle || cloned.title,
    hashtags:
      Array.isArray(parsed.uploadPack?.hashtags) && parsed.uploadPack!.hashtags.length > 0
        ? parsed.uploadPack!.hashtags.slice(0, 8)
        : ['#SakugaForge', '#AnimeExplainer', `#${profile.nameEn}`],
    pinnedComment: parsed.uploadPack?.pinnedComment?.trim() || profile.defaultCallToAction,
  };

  cloned.dubMeta = {
    sourceSlug,
    sourceLanguage: sourceProject.language || 'th',
    targetLanguage,
    localizedAt: new Date().toISOString(),
    localizedTitle: cloned.title,
    uploadPackPath: `output/${dubSlug}/upload_pack_${targetLanguage}.txt`,
    transcreationModel: llm.getConfig().model,
  };

  const validated = CinemaProjectSchema.parse(cloned);
  return {
    project: validated,
    uploadPack,
    modelUsed: llm.getConfig().model,
    reusedCachedScript: false,
  };
}

/**
 * Polyglot Empire™ v15.0 — 1-Click Global Multi-Language Auto-Dubbing Orchestrator
 * Takes a single episode JSON -> transcreates into N languages -> synthesizes native multi-cast TTS ->
 * re-extracts 10ms lip-sync + 24fps prosody acting -> retimes timeline -> renders videos + localized covers + Upload Packs!
 */
export async function dubCinemaEpisode(
  options: DubEpisodeOptions
): Promise<DubLanguageOutput[]> {
  let sourceProject: CinemaProject;
  if (options.project) {
    sourceProject = CinemaProjectSchema.parse(options.project);
  } else if (options.scriptPath) {
    const raw = JSON.parse(fs.readFileSync(options.scriptPath, 'utf-8'));
    sourceProject = CinemaProjectSchema.parse(raw);
  } else {
    throw new Error('dubCinemaEpisode requires either project or scriptPath.');
  }

  const sourceSlug =
    sourceProject.slug ||
    (options.scriptPath ? path.basename(options.scriptPath, '.json') : 'episode');
  sourceProject.slug = sourceSlug;

  const formats: VideoFormat[] =
    options.formats && options.formats.length > 0 ? options.formats : ['9:16', '16:9'];
  const episodesDir = path.resolve(process.cwd(), 'episodes');
  fs.mkdirSync(episodesDir, { recursive: true });

  const outputs: DubLanguageOutput[] = [];

  for (const lang of options.languages) {
    const profile = getLanguageProfile(lang);
    const dubSlug = `${sourceSlug}-${lang}`;
    const savedScriptPath = path.join(episodesDir, `${sourceSlug}.${lang}.json`);
    const outDir = path.resolve(process.cwd(), 'output', dubSlug);
    fs.mkdirSync(outDir, { recursive: true });
    const uploadPackPath = path.join(outDir, `upload_pack_${lang}.txt`);

    let dubProject: CinemaProject;
    let uploadPack: PolyglotUploadPack;

    if (!options.forceTranscreate && fs.existsSync(savedScriptPath)) {
      options.onProgress?.(
        lang,
        'transcreate',
        `พบสคริปต์ภาษา ${profile.nameEn} แคชไว้แล้ว (${path.basename(savedScriptPath)}) — ใช้ทันที`
      );
      dubProject = CinemaProjectSchema.parse(
        JSON.parse(fs.readFileSync(savedScriptPath, 'utf-8'))
      );
      uploadPack = {
        language: lang,
        title: dubProject.title,
        description: dubProject.subtitle || dubProject.title,
        hashtags: ['#SakugaForge', `#${profile.nameEn}`],
        pinnedComment: profile.defaultCallToAction,
      };
      if (!fs.existsSync(uploadPackPath)) {
        fs.writeFileSync(uploadPackPath, formatUploadPackTxt(uploadPack, dubSlug), 'utf-8');
      }
    } else {
      options.onProgress?.(
        lang,
        'transcreate',
        `กำลัง Transcreate บท + ปก + ป้ายการ์ด + Upload Kit เป็นภาษา ${profile.nameEn} (${profile.nativeName})...`
      );
      const trans = await transcreateCinemaProject(sourceProject, lang, { llm: options.llm });
      dubProject = trans.project;
      uploadPack = trans.uploadPack;
      fs.writeFileSync(savedScriptPath, JSON.stringify(dubProject, null, 2), 'utf-8');
      fs.writeFileSync(uploadPackPath, formatUploadPackTxt(uploadPack, dubSlug), 'utf-8');
    }

    // Optional shot subset filter (for ultra-fast multi-language proofs!)
    let workingProject = dubProject;
    if (options.shotFilter && options.shotFilter.length > 0) {
      const wanted = new Set(options.shotFilter);
      const filtered = dubProject.shots.filter((s) => wanted.has(s.shotId));
      if (filtered.length > 0) {
        workingProject = { ...structuredClone(dubProject), shots: filtered };
      }
    }

    let audioMaster: CinemaAudioMasterResult | undefined;
    let renderResult: RenderCinemaResult | undefined;

    if (options.render || options.buildAudioOnly) {
      // Zero-cost visual asset binding (100% reuses original sprites, plates, Depth Packs & Sakuga Bursts!)
      const visualRes = await hydrateCinemaVisuals(workingProject, {
        slug: sourceSlug,
        formats,
        allowImageGen: false,
        onProgress: (m) => options.onProgress?.(lang, 'visuals', m),
      });
      workingProject = visualRes.project;

      options.onProgress?.(
        lang,
        'audio',
        `กำลังพากย์เสียง ${profile.nameEn} แยกตัวละคร + ซิงก์ปาก + สกัด Prosody 24fps...`
      );
      audioMaster = await buildCinemaAudioMaster(workingProject, {
        slug: dubSlug,
        provider: options.ttsProvider,
        onProgress: (stage, m) => options.onProgress?.(lang, `audio:${stage}`, m),
      });
      workingProject = audioMaster.project;

      // Save hydrated audio timings back if full episode (not filtered preview)
      if (!options.shotFilter || options.shotFilter.length === 0) {
        fs.writeFileSync(savedScriptPath, JSON.stringify(workingProject, null, 2), 'utf-8');
      }
    }

    if (options.render && audioMaster) {
      options.onProgress?.(
        lang,
        'render',
        `กำลังเรนเดอร์วิดีโอ + ปก ${profile.nameEn} (${formats.join(', ')})...`
      );
      renderResult = await renderCinemaProject({
        slug: dubSlug,
        project: workingProject,
        audioMaster,
        formats,
        concurrency: options.concurrency ?? 2,
        onProgress: (stage, m) => options.onProgress?.(lang, `render:${stage}`, m),
      });
    }

    outputs.push({
      language: lang,
      slug: dubSlug,
      scriptPath: savedScriptPath,
      uploadPackPath,
      uploadPack,
      project: workingProject,
      audioMaster,
      render: renderResult,
    });
  }

  return outputs;
}
