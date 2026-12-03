import fs from 'node:fs';
import path from 'node:path';
import type { CinemaProject } from '../shared/cinema-schema';
import {
  SeriesBibleSchema,
  type SeriesBible,
  type SeriesEpisodeEntry,
} from '../shared/series-bible';

const SERIES_DIR = path.resolve(process.cwd(), 'series');

function ensureSeriesDir(): void {
  fs.mkdirSync(SERIES_DIR, { recursive: true });
}

export function getSeriesBiblePath(seriesId: string): string {
  const safeId = seriesId.toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!safeId) throw new Error(`Invalid seriesId: "${seriesId}"`);
  return path.join(SERIES_DIR, `${safeId}.bible.json`);
}

export function listSeriesBibles(): SeriesBible[] {
  ensureSeriesDir();
  const files = fs
    .readdirSync(SERIES_DIR)
    .filter((f) => f.endsWith('.bible.json'));

  const bibles: SeriesBible[] = [];
  for (const file of files) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(SERIES_DIR, file), 'utf-8'));
      bibles.push(SeriesBibleSchema.parse(raw));
    } catch {
      // Skip malformed files cleanly
    }
  }
  return bibles.sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
}

export function loadSeriesBible(seriesId: string): SeriesBible {
  const filePath = getSeriesBiblePath(seriesId);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Series Bible not found for "${seriesId}" at ${filePath}`);
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return SeriesBibleSchema.parse(raw);
}

export function saveSeriesBible(bible: SeriesBible): string {
  ensureSeriesDir();
  const validated = SeriesBibleSchema.parse({
    ...bible,
    updatedAt: new Date().toISOString(),
  });
  const filePath = getSeriesBiblePath(validated.seriesId);
  fs.writeFileSync(filePath, JSON.stringify(validated, null, 2), 'utf-8');
  return filePath;
}

export function deleteSeriesBible(seriesId: string): boolean {
  const filePath = getSeriesBiblePath(seriesId);
  if (!fs.existsSync(filePath)) return false;
  fs.unlinkSync(filePath);
  return true;
}

export function getNextEpisodeNumber(bible: SeriesBible): number {
  if (bible.episodes.length === 0) return 1;
  return Math.max(...bible.episodes.map((e) => e.episodeNumber)) + 1;
}

/**
 * Builds a rich, tightly structured continuity prompt block from the Series Bible
 * to inject directly into Agent 1 (Screenwriter) so EP.2/EP.3 continue seamlessly
 * from the previous Cliffhanger with 100% locked character voices, IDs & visual identity.
 */
export function buildSeriesContextPrompt(bible: SeriesBible, nextEpNumber?: number): string {
  const epNum = nextEpNumber ?? getNextEpisodeNumber(bible);
  const lastEp =
    bible.episodes.length > 0
      ? bible.episodes[bible.episodes.length - 1]
      : null;

  const castLines = bible.recurringActors
    .map((a) => {
      let line =
        `  - id="${a.id}" | ชื่อ="${a.name}" | role=${a.role} | archetype=${a.archetype} | voiceProfile=${a.voiceProfile}` +
        `${a.voiceEmotionDefault ? ` | defaultEmotion=${a.voiceEmotionDefault}` : ''}` +
        ` | สีชุด=${a.primaryColor} / แสงเน้น=${a.accentColor}` +
        `${a.signatureVisual ? ` | เอกลักษณ์=${a.signatureVisual}` : ''}`;
      if (a.psychology) {
        const p = a.psychology;
        line +=
          `\n      • Want: ${p.externalWant} | Need: ${p.internalNeed}` +
          `\n      • Ghost: ${p.ghostWound} | The Lie: ${p.theLie} | Flaw: ${p.fatalFlaw}` +
          `\n      • สไตล์การพูดไทย: ${p.speechPattern}` +
          `${p.catchphrase ? ` | วลีเด็ด: "${p.catchphrase}"` : ''}` +
          `${p.secretOrHiddenCard ? ` | ไพ่ลับ: ${p.secretOrHiddenCard}` : ''}`;
      }
      return line;
    })
    .join('\n');

  const relationshipBlock =
    bible.relationships && bible.relationships.length > 0
      ? `\nตารางความสัมพันธ์และ Subtext (Relationship Tension Matrix):\n` +
        bible.relationships
          .map(
            (r) =>
              `  - ${r.fromActorId} → ${r.toActorId} [${r.powerBalance}, trust=${r.trustLevel}]: ฉากหน้า="${r.surfaceDynamic}" | ความจริงใต้น้ำ(Subtext)="${r.hiddenSubtext}"`
          )
          .join('\n') +
        '\n'
      : '';

  const plannedEp = bible.seasonArc?.find((s) => s.episodeNumber === epNum);
  const seasonArcBlock = plannedEp
    ? `\nแผน Season Arc สำหรับ EP.${epNum} ("${plannedEp.workingTitle}" — ${plannedEp.arcFunction}):\n` +
      `  - ความขัดแย้งหลัก: ${plannedEp.coreConflict}\n` +
      `  - จุดหักมุม / Payoff: ${plannedEp.keyTwistOrPayoff}\n` +
      `  - เมล็ดพันธุ์ Cliffhanger: ${plannedEp.cliffhangerSeed}\n`
    : '';

  const fandomBlock = bible.fandomStrategy
    ? `\nกลยุทธ์สร้างแฟนคลับประจำซีรีส์ (Fandom Engine):\n` +
      `  - อารมณ์หลักที่คนดูโหยหา: ${bible.fandomStrategy.coreEmotionalFantasy}\n` +
      (bible.fandomStrategy.recurringMotifs.length > 0
        ? `  - Motif ภาพ/วัตถุซ้ำ: ${bible.fandomStrategy.recurringMotifs.join(' / ')}\n`
        : '') +
      (bible.fandomStrategy.easterEggSystem
        ? `  - ระบบ Easter Egg: ${bible.fandomStrategy.easterEggSystem}\n`
        : '')
    : '';

  const toneRuleLines =
    bible.toneRules && bible.toneRules.length > 0
      ? `\nกฎโทนเรื่องประจำซีรีส์ (Tone Rules — ห้ามละเมิด!):\n${bible.toneRules.map((r) => `  - ${r}`).join('\n')}\n`
      : '';

  const historyLines =
    bible.episodes.length > 0
      ? bible.episodes
          .slice(-3)
          .map(
            (e) =>
              `  - EP.${e.episodeNumber} "${e.title}": ${e.summary}\n    └─ Cliffhanger ทิ้งท้าย: "${e.cliffhanger}"`
          )
          .join('\n')
      : '  - (ยังไม่มีตอนก่อนหน้า — นี่คือ EP.1 ตอนเปิดซีรีส์! ปูโลกให้กระแทกใจใน 3 วินาทีแรก)';

  const openThreads =
    bible.activePlotThreads.length > 0
      ? bible.activePlotThreads.map((t) => `  - ${t}`).join('\n')
      : '  - (สร้างปมปริศนาหลักของซีรีส์ที่ดึงให้คนอยากกดติดตามดูตอนต่อไป)';

  return `
=== คัมภีร์ประจำซีรีส์ (SERIES BIBLE — บังคับปฏิบัติตาม 100%) ===
ชื่อซีรีส์: ${bible.seriesTitle} (${bible.genre})
ตอนที่กำลังเขียน: EP.${epNum}
โลกของเรื่อง (World Lore): ${bible.worldLore}
สไตล์ภาพประจำช่อง: ${bible.visualStyleGuide}
${toneRuleLines}
ตัวละครหลักที่ถูกล็อกถาวร (ห้ามเปลี่ยน id, ชื่อ, archetype, voiceProfile, หรือสีชุด!):
${castLines}
${relationshipBlock}${seasonArcBlock}${fandomBlock}
ประวัติตอนก่อนหน้า:
${historyLines}

ปมที่ยังค้างคา (Active Plot Threads):
${openThreads}

คำสั่งต่อเนื่องสำหรับ EP.${epNum}:
${
  lastEp
    ? `- วินาทีที่ 0–3 ต้องเปิดต่อทันทีจาก Cliffhanger ของ EP.${lastEp.episodeNumber}: "${lastEp.cliffhanger}" ห้ามรีเซ็ตเรื่องใหม่!`
    : `- เปิด EP.1 ด้วยเหตุการณ์ช็อกทันที และทิ้งท้ายด้วย Cliffhanger ที่บีบหัวใจจนคนดูต้องคอมเมนต์รอ EP.2!`
}
- ต้องระบุ "episodeSummary", "cliffhanger", "openPlotThreads" และ "resolvedPlotThreads" ใน JSON output เพื่อบันทึกลง Series Bible ให้ตอนต่อไป!
`.trim();
}

/**
 * Persists a finished episode's summary, cliffhanger, and updated plot threads
 * back into the Series Bible JSON so the next episode continues automatically.
 */
export function recordEpisodeIntoSeriesBible(
  seriesId: string,
  project: CinemaProject,
  slug: string
): SeriesBible {
  const bible = loadSeriesBible(seriesId);
  const epNum = project.episodeNumber ?? getNextEpisodeNumber(bible);

  const entry: SeriesEpisodeEntry = {
    episodeNumber: epNum,
    slug,
    title: project.title,
    summary:
      project.episodeSummary ||
      project.shots
        .map((s) => s.audio.dialogueTh)
        .filter(Boolean)
        .slice(0, 2)
        .join(' / ') ||
      project.title,
    cliffhanger:
      project.cliffhanger ||
      project.shots[project.shots.length - 1]?.audio.dialogueTh ||
      'ความลับเบื้องหลังโปรโตคอลเพิ่งเริ่มต้นขึ้นเท่านั้น...',
    resolvedPlotThreads: project.resolvedPlotThreads || [],
    newPlotThreads: project.openPlotThreads || [],
    createdAt: new Date().toISOString(),
  };

  // Update active plot threads (remove resolved, append new unique threads)
  const resolvedSet = new Set(entry.resolvedPlotThreads.map((t) => t.trim().toLowerCase()));
  const nextThreads = bible.activePlotThreads.filter(
    (t) => !resolvedSet.has(t.trim().toLowerCase())
  );
  for (const nt of entry.newPlotThreads) {
    if (nt.trim() && !nextThreads.some((x) => x.toLowerCase() === nt.trim().toLowerCase())) {
      nextThreads.push(nt.trim());
    }
  }

  // Replace if re-rendering same episodeNumber, otherwise append
  const existingIdx = bible.episodes.findIndex((e) => e.episodeNumber === epNum);
  const nextEpisodes = [...bible.episodes];
  if (existingIdx >= 0) {
    nextEpisodes[existingIdx] = entry;
  } else {
    nextEpisodes.push(entry);
    nextEpisodes.sort((a, b) => a.episodeNumber - b.episodeNumber);
  }

  const updated: SeriesBible = {
    ...bible,
    activePlotThreads: nextThreads.slice(-8),
    episodes: nextEpisodes,
    updatedAt: new Date().toISOString(),
  };

  saveSeriesBible(updated);
  return updated;
}
