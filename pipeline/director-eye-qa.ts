import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { resolveLLMConfig, type LLMConfig } from '../connectors/llm';
import { resolvePythonExecutable } from '../connectors/tts';
import {
  DirectorEyeReportSchema,
  type CinemaProject,
  type DepthCameraMotionPreset,
  type DirectorEyeAutoFixPatch,
  type DirectorEyeReport,
} from '../shared/cinema-schema';

const execFileAsync = promisify(execFile);

interface MotionTelemetryResult {
  videoPath: string;
  contactSheetPath: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  meanMotionEnergy: number;
  deadZones: Array<{
    startSec: number;
    endSec: number;
    durationSec: number;
    meanMotion: number;
    noteTh: string;
  }>;
  shots: Array<{
    shotId: string;
    startSec: number;
    endSec: number;
    midSec: number;
    sceneMode: string;
    meanMotion: number;
  }>;
}

export interface RunDirectorEyeOptions {
  videoPath: string;
  cinemaJsonPath?: string;
  outSheetPath?: string;
  outReportPath?: string;
  llm?: Partial<LLMConfig>;
  onProgress?: (msg: string) => void;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const first = candidate.indexOf('{');
  const last = candidate.lastIndexOf('}');
  if (first === -1 || last === -1 || last <= first) {
    throw new Error('Vision Critic did not return valid JSON.');
  }
  return JSON.parse(candidate.slice(first, last + 1)) as Record<string, unknown>;
}

function buildDeterministicReport(telemetry: MotionTelemetryResult): DirectorEyeReport {
  const autoFixPatches: DirectorEyeAutoFixPatch[] = [];
  const retentionRisksTh: string[] = [];
  const strengthsTh: string[] = [];

  let score = 96;

  // Penalize long visual dead zones and synthesize deterministic auto-fix patches
  for (const dz of telemetry.deadZones) {
    score -= Math.min(12, Math.round(dz.durationSec * 2.2));
    retentionRisksTh.push(dz.noteTh);

    const matchingShot = telemetry.shots.find(
      (s) => s.startSec <= dz.startSec + 0.8 && s.endSec >= dz.startSec
    );
    if (matchingShot) {
      const alreadyPatched = autoFixPatches.some((p) => p.shotId === matchingShot.shotId);
      if (!alreadyPatched) {
        autoFixPatches.push({
          shotId: matchingShot.shotId,
          issueType: 'visual_dead_zone',
          severity: dz.durationSec >= 4.5 ? 'high' : 'medium',
          reasonTh: `ช็อต ${matchingShot.shotId} มีแรงเคลื่อนไหวภาพต่ำ (${dz.meanMotion}) ต่อเนื่อง ${dz.durationSec} วิ ควรเพิ่มกล้อง 2.5D Depth Parallax หรือ Camera Punch`,
          patchType:
            matchingShot.sceneMode === 'wide_full_body' || matchingShot.sceneMode === 'full_body_duel'
              ? 'enable_depth_camera'
              : 'upgrade_camera_move',
          params: {
            motionPreset: 'dolly_push_3d',
            cameraMove: 'slow_push_in',
          },
        });
      }
    }
  }

  if (telemetry.deadZones.length === 0) {
    strengthsTh.push(
      `จังหวะภาพมีชีวิตตลอดทั้งคลิป (${telemetry.durationSec.toFixed(1)}s | แรงขยับเฉลี่ย ${telemetry.meanMotionEnergy.toFixed(2)} | ไม่พบช่วงภาพนิ่งเกิน 2.8 วิ)`
    );
  }

  if (telemetry.shots.length >= 8) {
    strengthsTh.push(`มีจังหวะตัดสลับช็อตหลากหลาย (${telemetry.shots.length} ช็อต) รักษาความสนใจคนดูได้ดี`);
  }

  score = Math.max(40, Math.min(100, Math.round(score)));
  return DirectorEyeReportSchema.parse({
    version: '12.0',
    auditedAt: new Date().toISOString(),
    videoPath: telemetry.videoPath,
    contactSheetPath: telemetry.contactSheetPath,
    visionUsed: false,
    overallScore: score,
    passedDirectorBar: score >= 82 && telemetry.deadZones.length <= 1,
    deadZones: telemetry.deadZones,
    collisionAlerts: [],
    retentionRisksTh,
    strengthsTh,
    autoFixPatches,
    summaryTh:
      telemetry.deadZones.length === 0
        ? `ผ่านเกณฑ์ AI Director's Eye (${score}/100): จังหวะเคลื่อนไหวภาพสม่ำเสมอ ไม่พบ Dead-Zone ตลอด ${telemetry.durationSec.toFixed(1)} วินาที`
        : `ตรวจพบจุดภาพนิ่ง ${telemetry.deadZones.length} ช่วง (คะแนน ${score}/100) พร้อมเสนอ Auto-Fix Patch ${autoFixPatches.length} รายการ`,
  });
}

/**
 * SakugaForge v12.0 : AI Director's Eye Closed-Loop Vision QA
 * 1. Measures optical motion energy & builds an annotated Multi-Shot Contact Sheet via OpenCV
 * 2. Sends the real rendered frames to Gemini Multimodal Vision Critic (when API key available)
 * 3. Outputs DirectorEyeReport + deterministic AutoFixPatch[] ready to heal weak shots via SHA-256 Cache!
 */
export async function runDirectorEyeQA(options: RunDirectorEyeOptions): Promise<DirectorEyeReport> {
  const absVideo = path.resolve(options.videoPath);
  if (!fs.existsSync(absVideo)) {
    throw new Error(`Rendered video not found: ${absVideo}`);
  }

  const outDir = path.dirname(absVideo);
  const absSheet = path.resolve(options.outSheetPath || path.join(outDir, 'director_contact_sheet.jpg'));
  const absMeta = options.cinemaJsonPath
    ? path.resolve(options.cinemaJsonPath)
    : fs.existsSync(path.join(outDir, 'cinema.json'))
      ? path.join(outDir, 'cinema.json')
      : undefined;

  options.onProgress?.('AI Director Eye: กำลังวัดแรงเคลื่อนไหวรายวินาทีและสร้าง Contact Sheet จากวิดีโอจริง...');

  const pyExe = resolvePythonExecutable();
  const analyzerScript = path.resolve(process.cwd(), 'scripts', 'motion_entropy_analyzer.py');
  const args = [analyzerScript, '--video', absVideo, '--out-sheet', absSheet];
  if (absMeta && fs.existsSync(absMeta)) {
    args.push('--meta', absMeta);
  }

  const { stdout } = await execFileAsync(pyExe, args, {
    cwd: process.cwd(),
    timeout: 120_000,
    maxBuffer: 15 * 1024 * 1024,
  });

  const jsonLine = stdout
    .split(/\r?\n/)
    .reverse()
    .find((line) => line.startsWith('JSON_RESULT:'));
  if (!jsonLine) {
    throw new Error('motion_entropy_analyzer.py did not emit JSON_RESULT.');
  }
  const telemetry = JSON.parse(jsonLine.slice('JSON_RESULT:'.length)) as MotionTelemetryResult;

  // Deterministic baseline first (guaranteed reliable even offline)
  let report = buildDeterministicReport(telemetry);

  // Upgrade with Gemini Multimodal Vision Critic inspecting the REAL rendered contact sheet!
  const llmConfig = resolveLLMConfig(options.llm);
  if (llmConfig.provider === 'gemini' && llmConfig.apiKey && fs.existsSync(absSheet)) {
    options.onProgress?.('AI Director Eye: ส่ง Contact Sheet ให้ผู้กำกับ Multimodal Vision ตรวจเฟรมจริง...');
    const imgB64 = fs.readFileSync(absSheet).toString('base64');
    const candidateModels = Array.from(
      new Set([llmConfig.model, 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash-lite'])
    );

    const promptText = [
      'คุณคือ Chief Anime Film Director & Retention Editor ของ SakugaForge v12.0',
      'ดูภาพ Contact Sheet จากวิดีโอที่เรนเดอร์จริงด้านบน (แต่ละช่องระบุ shotId, วินาที, และค่าแรงเคลื่อนไหว M)',
      `ข้อมูลเทเลเมทรีจริง: ความยาว ${telemetry.durationSec}s | ความละเอียด ${telemetry.width}x${telemetry.height} | แรงขยับเฉลี่ย ${telemetry.meanMotionEnergy} | ช่วงภาพนิ่ง: ${JSON.stringify(telemetry.deadZones)}`,
      `รายการช็อต: ${JSON.stringify(telemetry.shots)}`,
      'ตรวจสอบภาพจริงอย่างเข้มงวดใน 4 ด้าน:',
      '1. UI/Text Collision: ซับไตเติ้ล ป้ายมุมซ้ายบน ลายน้ำช่อง หรือกรอบข่าว ทับหน้าตัวละครหรือชนกันเองไหม?',
      '2. Visual Framing & Immersion: เห็นตัวละครเต็มตัวและฉากจริงชัดเจนไหม มีช็อตไหนดูแบนหรือขาดมิติควรเปิด SakugaDepth 3D Parallax ไหม?',
      '3. Retention & Pacing: จุดไหนเสี่ยงทำให้คนดู TikTok ปัดหนี (เช่น ภาพนิ่งเกินไปหรือข้อความแน่นเกินไป)?',
      '4. เสนอ autoFixPatches เฉพาะช็อตที่ควรปรับจริง (ถ้าภาพดีอยู่แล้วไม่ต้องสร้าง patch เกินจำเป็น)',
      'ตอบเป็น JSON Object ล้วนตามโครงสร้างนี้ ห้ามใช้เครื่องหมาย em dash ในภาษาไทย:',
      '{',
      '  "overallScore": 0-100,',
      '  "collisionAlerts": ["..."],',
      '  "retentionRisksTh": ["..."],',
      '  "strengthsTh": ["..."],',
      '  "autoFixPatches": [{ "shotId": "q01", "issueType": "visual_dead_zone|ui_collision|flat_staging|framing_crop|pacing_drag", "severity": "low|medium|high", "reasonTh": "...", "patchType": "enable_depth_camera|add_camera_punch_subbeat|adjust_focal_point|upgrade_camera_move", "params": {} }],',
      '  "summaryTh": "สรุปสั้นกระชับ 1-2 ประโยค"',
      '}',
    ].join('\n');

    for (const model of candidateModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        const res = await fetch(endpoint, {
          method: 'POST',
          signal: AbortSignal.timeout(45_000),
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': llmConfig.apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType: 'image/jpeg', data: imgB64 } },
                  { text: promptText },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          }),
        });
        if (!res.ok) continue;

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('\n').trim();
        if (!text) continue;

        const parsed = extractJsonObject(text);
        const rawScore = Number(parsed.overallScore ?? report.overallScore);
        const boundedScore = Math.max(0, Math.min(100, Math.round(Number.isFinite(rawScore) ? rawScore : report.overallScore)));

        report = DirectorEyeReportSchema.parse({
          version: '12.0',
          auditedAt: new Date().toISOString(),
          videoPath: telemetry.videoPath,
          contactSheetPath: telemetry.contactSheetPath,
          visionUsed: true,
          overallScore: boundedScore,
          passedDirectorBar: boundedScore >= 82,
          deadZones: telemetry.deadZones,
          collisionAlerts: Array.isArray(parsed.collisionAlerts) ? parsed.collisionAlerts.map(String) : [],
          retentionRisksTh: Array.isArray(parsed.retentionRisksTh) ? parsed.retentionRisksTh.map(String) : report.retentionRisksTh,
          strengthsTh: Array.isArray(parsed.strengthsTh) ? parsed.strengthsTh.map(String) : report.strengthsTh,
          autoFixPatches: Array.isArray(parsed.autoFixPatches) ? parsed.autoFixPatches : report.autoFixPatches,
          summaryTh: String(parsed.summaryTh || report.summaryTh),
        });
        break;
      } catch {
        // Fallback to next candidate model or deterministic report
      }
    }
  }

  const reportFile = path.resolve(options.outReportPath || path.join(outDir, 'director_eye_report.json'));
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2), 'utf-8');
  return report;
}

const VALID_DEPTH_PRESETS = new Set<DepthCameraMotionPreset>([
  'dolly_push_3d',
  'truck_left',
  'truck_right',
  'orbit_subtle',
  'vertigo_dolly_zoom',
  'rack_focus_fg_to_bg',
  'rack_focus_bg_to_fg',
]);

/**
 * Deterministically applies Director's Eye Auto-Fix Patches onto a CinemaProject JSON
 * without ever breaking locked spriteRigs or painted background sets.
 */
export function applyDirectorEyePatches(
  project: CinemaProject,
  report: DirectorEyeReport
): { project: CinemaProject; applied: string[] } {
  const next: CinemaProject = structuredClone(project);
  const applied: string[] = [];

  for (const patch of report.autoFixPatches) {
    const shot = next.shots.find((s) => s.shotId === patch.shotId);
    if (!shot) continue;

    if (patch.patchType === 'enable_depth_camera' && shot.visualBeats && shot.visualBeats.length > 0) {
      const beat = shot.visualBeats[0];
      const requestedPreset = String(patch.params?.motionPreset || 'dolly_push_3d') as DepthCameraMotionPreset;
      const preset: DepthCameraMotionPreset = VALID_DEPTH_PRESETS.has(requestedPreset)
        ? requestedPreset
        : 'dolly_push_3d';
      beat.depthCamera = {
        enabled: true,
        motionPreset: preset,
        parallaxStrength: Number(patch.params?.parallaxStrength ?? 1.15),
        apertureBlurPx: Number(patch.params?.apertureBlurPx ?? 6.5),
        dollyZoomStrength: Number(patch.params?.dollyZoomStrength ?? 1.0),
        ...(beat.depthCamera || {}),
      };
      applied.push(`${shot.shotId}: enabled SakugaDepth (${preset})`);
    } else if (patch.patchType === 'adjust_focal_point' && shot.visualBeats && shot.visualBeats.length > 0) {
      const fx = Number(patch.params?.fx ?? 0.5);
      const fy = Number(patch.params?.fy ?? 0.44);
      shot.visualBeats[0].focalPoint = [
        Math.max(0.1, Math.min(0.9, fx)),
        Math.max(0.1, Math.min(0.9, fy)),
      ];
      applied.push(`${shot.shotId}: adjusted focalPoint=[${fx.toFixed(2)}, ${fy.toFixed(2)}]`);
    } else if (patch.patchType === 'upgrade_camera_move') {
      if (shot.framing.cameraMove === 'static_hold') {
        shot.framing.cameraMove = 'slow_push_in';
        applied.push(`${shot.shotId}: upgraded cameraMove static_hold -> slow_push_in`);
      }
    } else if (patch.patchType === 'add_camera_punch_subbeat' && shot.dramaStage) {
      const existing = shot.dramaStage.subBeats || [];
      if (existing.length === 0) {
        shot.dramaStage.subBeats = [
          {
            beatId: `${shot.shotId}_eye_punch`,
            atRatio: 0.52,
            cutType: 'camera_punch',
            targetActorId: shot.performance.actorId,
            zoomMultiplier: 1.22,
            transition: 'hard_cut',
          },
        ];
        applied.push(`${shot.shotId}: injected mid-shot camera_punch subBeat`);
      }
    }
  }

  next.directorEyeReport = report;
  return { project: next, applied };
}
