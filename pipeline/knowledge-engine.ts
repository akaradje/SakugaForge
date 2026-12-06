import { LLMAdapter, type ChatMessage, type LLMConfig } from '../connectors/llm';
import {
  KnowledgeBlueprintSchema,
  type DirectorStyleId,
  type KnowledgeAudienceLevel,
  type KnowledgeBlueprint,
  type KnowledgeFormatId,
  type KnowledgeHookAngle,
  type NewsResearchDossier,
} from '../shared/writers-room-schema';
import type { TargetPlatform } from '../shared/audience-intelligence-schema';
import type { CinemaProject } from '../shared/cinema-schema';
import { buildAudienceIntelligencePromptBlock } from './audience-intelligence';
import { generateCinemaProjectWithAgents } from './cinema-agents';
import { getDirectorStylePlaybook } from './director-styles';
import {
  extractUrlsFromText,
  formatDossierAsCustomFacts,
  researchNewsForKnowledgeStory,
} from './news-researcher';

/**
 * SakugaForge Knowledge Auteur Engine v9.7
 * -------------------------------------------------------------------------
 * Transforms ANY complex educational/knowledge topic into a one-of-a-kind
 * 45–85s 2D Anime Knowledge-Storytelling Short (NOT a boring slideshow!).
 *
 * Stage 0 (Knowledge Alchemist): Distills raw topic + optional facts into:
 *   - Counter-Intuitive Myth vs Reality
 *   - Unforgettable Anime Visual Metaphor / Personification
 *   - 3–4 Crisp Bite-Sized Facts/Numbers
 *   - 1-Line "Aha!" Memory Formula + Save-Worthy Actionable Takeaway
 * Stages 1–5: Feeds the enriched Knowledge Blueprint into the full
 *   5-Stage Auteur Writers' Room + 8-Pillar Script Doctor + Surgical Punch-Up
 *   + Cinematographer (directing 5 kinetic animated Remotion Knowledge Inserts!).
 */

export interface KnowledgeEpisodeOptions {
  topic: string;
  knowledgeFormat?: KnowledgeFormatId;
  secondaryStyle?: DirectorStyleId;
  audienceLevel?: KnowledgeAudienceLevel;
  hookAngle?: KnowledgeHookAngle;
  customFacts?: string;
  enableResearch?: boolean;
  sourceUrls?: string[];
  prefetchedDossier?: NewsResearchDossier;
  seriesId?: string;
  episodeNumber?: number;
  targetSeconds?: number;
  targetPlatform?: TargetPlatform;
  refreshTrendsIfStale?: boolean;
  minScriptScore?: number;
  enableRewritePass?: boolean;
  voice?: string;
  llm?: Partial<LLMConfig>;
  onProgress?: (
    stage:
      | 'researcher'
      | 'alchemist'
      | 'architect'
      | 'screenwriter'
      | 'critic'
      | 'rewrite'
      | 'cinematographer'
      | 'reviewer',
    message: string
  ) => void;
}

const AUDIENCE_DESC_TH: Record<KnowledgeAudienceLevel, string> = {
  beginner: 'มือใหม่ทั่วไป (เข้าใจทันทีใน 3 วิ ห้ามใช้ศัพท์วิชาการโดยไม่เปรียบเทียบกับของรอบตัวในไทย)',
  curious: 'คนอยากรู้ลึกแบบสนุก (ย่อยง่ายสไตล์ Kurzgesagt × Veritasium แต่มีกลไกจริงและตัวเลขชวนทึ่ง)',
  pro: 'คนทำงาน/สายลึก (คม ล้ำ มีความแม่นยำเชิงหลักการ เชื่อมโยงเบื้องหลังและมุมมองระดับผู้เชี่ยวชาญ)',
};

const HOOK_ANGLE_DESC_TH: Record<KnowledgeHookAngle, string> = {
  myth_buster: 'หักล้างความเชื่อผิด (Myth-Buster) — เปิดด้วยสิ่งที่ 90% เชื่อผิดแล้วพลิกทันที',
  paradox_question: 'คำถามชวนอึ้ง (Paradox) — ตั้งคำถามย้อนแย้งที่สมองหยุดคิดไม่ได้',
  personification: 'เปลี่ยนเรื่องยากเป็นตัวละครมีชีวิต (Personification) — ให้แนวคิดนามธรรมมาแสดงละครเอง',
  stat_shock: 'กระแทกตัวเลขช็อกโลก (Stat Shock) — เปิดด้วยตัวเลข/เวลาสุดเหลือเชื่อแล้วผ่าเบื้องหลัง',
};

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Model response did not contain a valid JSON object.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

const STAGE0_ALCHEMIST_PROMPT = `คุณคือ "Knowledge Alchemist & Creative Edutainment Showrunner" ผู้สร้างสรรค์คลิปสั้นเล่าเรื่องให้ความรู้ระดับโลก (Kurzgesagt × Veritasium × Dr. Stone × LEMMiNO × GDH)
หน้าที่ของคุณคือ "แปรธาตุ" หัวข้อความรู้ดิบ ให้กลายเป็นพิมพ์เขียวการเล่าเรื่องที่แปลกใหม่ ไม่เหมือนใคร และคนดูต้องกด Save + Share ทันที!

กฎเหล็ก:
1. ห้ามคิดแบบสไลด์ "5 ข้อควรรู้" หรือเลกเชอร์น่าเบื่อเด็ดขาด!
2. ต้องหา "ความเชื่อผิดที่คนส่วนใหญ่คิด" (coreMythTh) ปะทะกับ "ความจริงที่พลิกมุมมอง" (coreRealityTh)
3. ต้องออกแบบ "อุปมาอนิเมะสุดล้ำ" (visualMetaphorTh) ที่แปลงกลไกนามธรรมให้เห็นภาพชัดเจนเหมือนฉากอนิเมะ (เช่น โดปามีน = เจ้ามือคาสิโน, อัลกอริทึม = นักมายากลจัดโต๊ะ, เงินเฟ้อ = โจรล่องหนในร้านกาแฟ)
4. ต้องสังเคราะห์ "สูตรจำ 1 ประโยค" (ahaFormulaTh) และ "อาวุธเอาไปใช้ได้จริงพรุ่งนี้" (actionableTakeawayTh)
5. ถ้าผู้ใช้ให้ข้อมูล/ข้อเท็จจริงเสริมมา ต้องเคารพและถักทอข้อมูลนั้นลงใน keyFactsTh อย่างแม่นยำ

ส่งออกเป็น JSON object ล้วนเท่านั้นตาม schema:
{
  "topic": "หัวข้อเรื่อง",
  "format": "anime_edu_mythbuster | kurzgesagt_metaphor_fable | forensic_deep_decode | thai_street_wisdom_duel",
  "audienceLevel": "beginner | curious | pro",
  "hookAngle": "myth_buster | paradox_question | personification | stat_shock",
  "coreMythTh": "ความเชื่อผิดที่คนส่วนใหญ่เชื่อ",
  "coreRealityTh": "ความจริงหรือกลไกจริงที่หักมุม",
  "visualMetaphorTh": "อุปมา/โลกจำลองอนิเมะที่จะใช้เล่าเรื่อง",
  "ahaFormulaTh": "สูตรจำ 1 ประโยคคมๆ ที่จำได้ตลอดชีวิต",
  "keyFactsTh": ["ข้อเท็จจริง/ตัวเลขที่ 1", "ข้อเท็จจริง/ตัวเลขที่ 2", "ข้อเท็จจริง/ตัวเลขที่ 3"],
  "actionableTakeawayTh": "วิธีเอาความรู้นี้ไปใช้จริงได้ทันทีพรุ่งนี้",
  "knowledgeDomainTh": "หมวดความรู้ เช่น ประสาทวิทยาศาสตร์ / การเงิน / จิตวิทยา / AI"
}`;

export async function generateKnowledgeStoryEpisode(
  options: KnowledgeEpisodeOptions
): Promise<{
  project: CinemaProject;
  blueprint: KnowledgeBlueprint;
  researchDossier?: NewsResearchDossier;
}> {
  const format: KnowledgeFormatId = options.knowledgeFormat || 'anime_edu_mythbuster';
  const audienceLevel: KnowledgeAudienceLevel = options.audienceLevel || 'curious';
  const hookAngle: KnowledgeHookAngle = options.hookAngle || 'myth_buster';
  const playbook = getDirectorStylePlaybook(format);
  const adapter = new LLMAdapter(options.llm);

  // ==================== STAGE 0-R: NEWS & DEEP WEB RESEARCHER ====================
  let researchDossier: NewsResearchDossier | undefined = options.prefetchedDossier;
  const embeddedUrls = extractUrlsFromText(options.topic);
  const shouldRunResearch =
    !researchDossier &&
    (options.enableResearch === true ||
      (options.enableResearch !== false &&
        (embeddedUrls.length > 0 || (options.sourceUrls && options.sourceUrls.length > 0))));

  if (shouldRunResearch) {
    researchDossier = await researchNewsForKnowledgeStory({
      rawInput: options.topic,
      extraUrls: options.sourceUrls,
      audienceLevel,
      llm: options.llm,
      onProgress: (msg) => options.onProgress?.('researcher', msg),
    });
    options.onProgress?.(
      'researcher',
      `Stage 0-R เสร็จสิ้น: ค้นคว้าครบ ${researchDossier.sources.length} แหล่งอ้างอิง + ${researchDossier.keyStatsAndFacts.length} ข้อเท็จจริงสำคัญ`
    );
  }

  const effectiveTopic = researchDossier?.headlineTh || options.topic.trim();
  const combinedFacts = [
    researchDossier ? formatDossierAsCustomFacts(researchDossier) : '',
    options.customFacts?.trim() || '',
  ]
    .filter(Boolean)
    .join('\n\n');

  // ==================== STAGE 0: KNOWLEDGE ALCHEMIST ====================
  options.onProgress?.(
    'alchemist',
    `Stage 0 (Knowledge Alchemist): กำลังแปรธาตุเรื่อง "${effectiveTopic.slice(0, 48)}" เป็นอุปมาอนิเมะ + โครง Myth vs Reality...`
  );

  const audienceBrief = buildAudienceIntelligencePromptBlock({
    genre: 'knowledge_explainer',
    targetPlatform: options.targetPlatform || 'dual',
    isKnowledge: true,
  });

  const stage0Messages: ChatMessage[] = [
    { role: 'system', content: STAGE0_ALCHEMIST_PROMPT },
    {
      role: 'user',
      content:
        `${audienceBrief}\n\n` +
        `หัวข้อความรู้/ข่าว: "${effectiveTopic}"\n` +
        (researchDossier ? `ข้อความข่าวต้นทางจากผู้ใช้: "${options.topic.trim().slice(0, 900)}"\n` : '') +
        `รูปแบบการเล่าเรื่อง: ${format} (${playbook.nameTh})\n` +
        `กลุ่มคนดู: ${audienceLevel} : ${AUDIENCE_DESC_TH[audienceLevel]}\n` +
        `มุมเปิดฉาก (Hook Angle): ${hookAngle} : ${HOOK_ANGLE_DESC_TH[hookAngle]}\n` +
        (combinedFacts
          ? `\nข้อมูล/ข้อเท็จจริงและผลการค้นคว้าเบื้องหลังที่ต้องถักทอลงในคลิป:\n${combinedFacts}\n`
          : '') +
        `\nกรุณาสังเคราะห์ KnowledgeBlueprint JSON ที่แปลกใหม่ ลึก แต่ย่อยง่ายระดับไวรัล!`,
    },
  ];

  let blueprint: KnowledgeBlueprint | null = null;
  let lastErr = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    const raw = await adapter.completeJSON(stage0Messages);
    try {
      const parsed = extractJsonObject(raw) as Record<string, unknown>;
      parsed.topic = String(parsed.topic || effectiveTopic);
      parsed.format = format;
      parsed.audienceLevel = audienceLevel;
      parsed.hookAngle = hookAngle;
      if (researchDossier) {
        parsed.sourceNewsExcerpt = options.topic.trim().slice(0, 600);
        parsed.researchSources = researchDossier.sources
          .slice(0, 6)
          .map((s) => ({ title: s.title, url: s.url }));
      }
      blueprint = KnowledgeBlueprintSchema.parse(parsed);
      break;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      stage0Messages.push({ role: 'assistant', content: raw.slice(0, 2500) });
      stage0Messages.push({
        role: 'user',
        content: `JSON ไม่ผ่าน Zod (${lastErr}) กรุณาแก้ให้ครบทุกฟิลด์แล้วส่งกลับเป็น JSON object ล้วนเท่านั้น`,
      });
    }
  }

  if (!blueprint) {
    throw new Error(`Stage 0 (Knowledge Alchemist) failed: ${lastErr}`);
  }

  // ==================== COMPOSE ENRICHED CONCEPT FOR 5-STAGE AUTEUR ROOM ====================
  const enrichedConcept = [
    `[โหมดคลิปสั้นเล่าเรื่องให้ความรู้แนวใหม่ : KNOWLEDGE STORYTELLING SHORT]`,
    `หัวข้อ: ${blueprint.topic} (หมวด: ${blueprint.knowledgeDomainTh || 'ความรู้ทั่วไป'})`,
    `รูปแบบเฉพาะตัว: ${playbook.nameTh}`,
    `กลุ่มคนดู: ${AUDIENCE_DESC_TH[audienceLevel]}`,
    `มุมเปิดฉาก 0-2.5 วิ: ${HOOK_ANGLE_DESC_TH[hookAngle]}`,
    researchDossier ? `แก่นข่าวต้นทาง: ${researchDossier.newsSummaryTh}` : '',
    researchDossier ? `ทำไมคนทั่วไปต้องสนใจ: ${researchDossier.whyItMattersTh}` : '',
    researchDossier ? `เบื้องหลังเชิงลึกที่ค้นคว้ามา: ${researchDossier.deepBackgroundTh}` : '',
    researchDossier && researchDossier.timelineEvents.length > 0
      ? `ไทม์ไลน์เหตุการณ์ (ใช้ในการ์ด timeline_zoom ได้):\n${researchDossier.timelineEvents.map((t) => `  - ${t.yearOrStep}: ${t.eventTh}`).join('\n')}`
      : '',
    `ความเชื่อผิด (MYTH): ${blueprint.coreMythTh}`,
    `ความจริงพลิกมุม (REALITY): ${blueprint.coreRealityTh}`,
    `อุปมาอนิเมะหลัก (VISUAL METAPHOR): ${blueprint.visualMetaphorTh}`,
    'ให้ตัวละครเข้าไปอยู่ในสถานการณ์ที่แสดงกลไกของเรื่อง: เปิดให้เห็นพื้นที่และเป้าหมาย เห็นมือหรือตัวละครลงมือ แล้วเห็นผลก่อนพูดสรุป ระบุว่าเป็นภาพจำลองเมื่อเล่าเหตุการณ์สมมติประกอบข่าว',
    `สูตรจำ 1 ประโยค (AHA! FORMULA): ${blueprint.ahaFormulaTh}`,
    `ข้อเท็จจริง/ตัวเลขสำคัญที่ต้องถักทอเข้าเรื่อง:\n${blueprint.keyFactsTh.map((f, i) => `  ${i + 1}. ${f}`).join('\n')}`,
    `อาวุธเอาไปใช้ได้จริง (SAVE-WORTHY TAKEAWAY): ${blueprint.actionableTakeawayTh}`,
    `คำสั่งบังคับด้านภาพ ฉากจริงเต็มตัว และความหลากหลาย v11.0 (CRITICAL : ห้ามมีแค่ตัวละครยืนพูด!): ใช้ genre="knowledge_explainer" และวางตัวละครให้อยู่ในฉากจริงอย่างน้อย 2 สถานที่ (เลือกจาก 18 ฉาก เช่น daylight_studio, high_tech_lab, thai_night_market, skytrain_interior, school_rooftop, convenience_store, cafe_rain, bangkok_street) พร้อมช็อตเห็นเต็มตัว (wide_full_body / full_body_duel / action_walk / useActionPlates) อย่างน้อย 30% ผสานกับ (1) ภาพจริงจากข่าว ("news_evidence" เมื่อเป็นข่าวจริง), (2) ภาพประกอบเฉพาะเนื้อหา ("illustrated_broll" อย่างน้อย 2 ถึง 3 ช็อต โดยต้องใส่ propInsert.imagePrompt ภาษาอังกฤษไว้เสมอเพื่อให้ระบบวาดภาพอัตโนมัติ!), และ (3) กราฟิกความรู้ (${(playbook.signatureVisuals || ['myth_vs_fact', 'stat_explosion', 'metaphor_diagram', 'timeline_zoom', 'aha_takeaway']).join(', ')}) พร้อม Mid-Episode Re-Hook และ Seamless Loop!`,
  ]
    .filter(Boolean)
    .join('\n');

  const project = await generateCinemaProjectWithAgents({
    concept: enrichedConcept,
    seriesId: options.seriesId,
    episodeNumber: options.episodeNumber,
    directorStyle: format,
    secondaryStyle: options.secondaryStyle,
    targetSeconds: options.targetSeconds ?? 65,
    targetPlatform: options.targetPlatform ?? 'dual',
    refreshTrendsIfStale: options.refreshTrendsIfStale,
    minScriptScore: options.minScriptScore ?? 85,
    enableRewritePass: options.enableRewritePass ?? true,
    voice: options.voice,
    llm: options.llm,
    onAgentProgress: (agent, msg) => options.onProgress?.(agent, msg),
  });

  project.genre = 'knowledge_explainer';
  project.knowledgeBlueprint = blueprint;
  if (project.thumbnail && !project.thumbnail.badge) {
    project.thumbnail.badge = 'ANIME KNOWLEDGE';
  }

  return { project, blueprint, researchDossier };
}
