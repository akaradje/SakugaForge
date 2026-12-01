import React from 'react';
import { Composition, Still } from 'remotion';
import {
  getCinemaDurationInFrames,
  getCinemaShotDurationInFrames,
  type CinemaProject,
} from '../shared/cinema-schema';
import {
  getChapterDurationInFrames,
  getEpisodeDurationInFrames,
  type EpisodeScript,
} from '../shared/schema';
import {
  CinemaFullPreviewComp,
  CinemaShotComp,
  type CinemaFullPreviewProps,
  type CinemaShotCompProps,
} from './cinema/CinemaShotComp';
import { CinemaThumbnail, type CinemaThumbnailProps } from './cinema/CinemaThumbnail';
import { Thumbnail } from './components/Thumbnail';
import {
  ChapterVideo,
  EpisodeVideo,
  type ChapterVideoProps,
  type EpisodeVideoProps,
} from './EpisodeVideo';

const DEFAULT_SCRIPT: EpisodeScript = {
  title: 'ตัวอย่าง AutoCartoon Studio',
  subtitle: 'ระบบผลิตการ์ตูน 2D Vector อัตโนมัติ',
  format: '16:9',
  fps: 30,
  voice: 'th-TH-NiwatNeural',
  theme: {
    primaryColor: '#FF6B35',
    accentColor: '#FFD166',
    inkColor: '#1A1A2E',
    bgmTrack: 'upbeat',
  },
  hudConfig: {
    enabled: true,
    dayLabel: 'DAY',
    metricLabel: 'เงินคงเหลือ',
    currencySymbol: '฿',
    initialDay: 1,
    initialValue: 500,
  },
  thumbnail: {
    headline: 'รอดด้วยเงิน 500฿?!',
    badge: 'EP.1 DEMO',
    expression: 'shock',
    prop: 'cash',
    background: 'abstract',
  },
  chapters: [
    {
      id: 'ch1',
      title: 'บทที่ 1: จุดเริ่มต้น',
      scenes: [
        {
          id: 'ch1-s1',
          narration: 'ยินดีต้อนรับสู่ AutoCartoon Studio ระบบสร้างการ์ตูน 2D อัตโนมัติ!',
          delivery: 'hook_intense',
          background: 'lab',
          timeOfDay: 'night',
          camera: 'zoom_in',
          characters: [
            {
              id: 'neo',
              name: 'นีโอ',
              role: 'main',
              archetype: 'tech_host',
              voiceProfile: 'young_male_tech',
              position: 'center',
              flip: false,
              expression: 'happy',
              pose: 'point',
              prop: 'ai_orb',
              shirtColor: '#1E293B',
              accentColor: '#06B6D4',
              hairColor: '#111827',
              speaking: true,
            },
          ],
          callout: {
            text: 'เริ่มเลย!',
            style: 'shout',
            position: 'top',
          },
          infoCard: null,
          hudUpdate: { day: 1, value: 500, delta: 0 },
          sfx: 'boom',
          buildSfx: 'none',
          bgmMode: 'normal',
          fx: 'speed_lines',
          colorGrade: 'normal',
          viewfinder: 'none',
          lowerThird: null,
          titleCard: null,
          cinemaBars: false,
          hideSpeakerTag: false,
          audioPath: '',
          captions: [],
          voiceEnvelope: [],
          durationInFrames: 120,
        },
      ],
    },
  ],
};

const DEFAULT_CINEMA_PROJECT: CinemaProject = {
  engine: '2d-cinema-v2',
  title: 'ZERO DAY PROTOCOL',
  subtitle: 'Full-Scale 2D Cinema Engine Demo',
  fps: 24,
  bgmMode: 'dynamic_3act',
  bgmTrack: 'cinema_thriller',
  voice: 'th-TH-NiwatNeural',
  thumbnail: {
    headline: 'เมื่อ AI ปิดไฟทั้งเมือง',
    badge: '2D CINEMA ENGINE',
    colorGradePreset: 'cyber_teal_orange',
    heroActorId: 'kane',
    setting: 'cyber_alley',
  },
  actors: [
    {
      id: 'kane',
      name: 'เคน',
      role: 'protagonist',
      archetype: 'cyber_agent',
      voiceProfile: 'young_male_tech',
      primaryColor: '#0F172A',
      accentColor: '#06B6D4',
      hairColor: '#0B1120',
      skinTone: '#F4C9A8',
    },
    {
      id: 'aria',
      name: 'อาเรีย-09',
      role: 'ai_entity',
      archetype: 'rogue_ai',
      voiceProfile: 'playful_ai',
      primaryColor: '#081826',
      accentColor: '#F43F5E',
      hairColor: '#020617',
      skinTone: '#1E3A54',
    },
  ],
  shots: [
    {
      shotId: 's01',
      actNumber: 1,
      emotionalTension: 5,
      framing: {
        layout9x16: 'full_vertical_scale',
        layout16x9: 'wide_establishing',
        cameraMove: 'slow_push_in',
        dutchAngleDeg: -3,
        motionBlurSamples: 0,
      },
      lighting: {
        colorGradePreset: 'cyber_teal_orange',
        rimLightIntensity: 0.85,
        vignetteStrength: 0.72,
      },
      performance: {
        actorId: 'kane',
        secondaryActorId: 'aria',
        rigState: 'idle_tense',
        eyeDartTarget: 'up_threat',
        prePauseSec: 0.4,
        postHoldSec: 0.8,
      },
      audio: {
        dialogueTh: 'เราตัดเน็ตเซิร์ฟเวอร์นี้ไปแล้ว... แล้วใครกำลังส่งคำสั่งอยู่?',
        voiceEmotionTag: 'whisper',
        sfxStinger: 'sub_drop',
        transition: { type: 'hard_cut', overlapSec: 0 },
        bgmIntensity: 'auto',
        hardSilenceDropSec: 0,
      },
      setting: 'server_vault',
      hudNote: 'VAULT 07 // 03:14 AM',
      durationInFrames: 96,
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Chapter Compositions (used by Chapter-based CLI Renderer) */}
      <Composition
        id="Chapter16x9"
        component={ChapterVideo as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={120}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={
          {
            script: DEFAULT_SCRIPT,
            chapterIndex: 0,
          } satisfies ChapterVideoProps as unknown as Record<string, unknown>
        }
        calculateMetadata={({ props }) => {
          const p = props as unknown as ChapterVideoProps;
          const script = p.script || DEFAULT_SCRIPT;
          const chapter =
            script.chapters[p.chapterIndex ?? 0] || script.chapters[0];
          const dur =
            p.durationInFrames || getChapterDurationInFrames(chapter);
          return {
            durationInFrames: Math.max(30, dur),
            fps: script.fps || 30,
            width: 1920,
            height: 1080,
          };
        }}
      />

      <Composition
        id="Chapter9x16"
        component={ChapterVideo as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={120}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={
          {
            script: { ...DEFAULT_SCRIPT, format: '9:16' },
            chapterIndex: 0,
          } satisfies ChapterVideoProps as unknown as Record<string, unknown>
        }
        calculateMetadata={({ props }) => {
          const p = props as unknown as ChapterVideoProps;
          const script = p.script || DEFAULT_SCRIPT;
          const chapter =
            script.chapters[p.chapterIndex ?? 0] || script.chapters[0];
          const dur =
            p.durationInFrames || getChapterDurationInFrames(chapter);
          return {
            durationInFrames: Math.max(30, dur),
            fps: script.fps || 30,
            width: 1080,
            height: 1920,
          };
        }}
      />

      {/* Full Episode Preview Compositions */}
      <Composition
        id="Episode16x9"
        component={EpisodeVideo as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={120}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={
          {
            script: DEFAULT_SCRIPT,
          } satisfies EpisodeVideoProps as unknown as Record<string, unknown>
        }
        calculateMetadata={({ props }) => {
          const p = props as unknown as EpisodeVideoProps;
          const script = p.script || DEFAULT_SCRIPT;
          return {
            durationInFrames: Math.max(30, getEpisodeDurationInFrames(script)),
            fps: script.fps || 30,
            width: 1920,
            height: 1080,
          };
        }}
      />

      <Composition
        id="Episode9x16"
        component={EpisodeVideo as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={120}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={
          {
            script: { ...DEFAULT_SCRIPT, format: '9:16' },
          } satisfies EpisodeVideoProps as unknown as Record<string, unknown>
        }
        calculateMetadata={({ props }) => {
          const p = props as unknown as EpisodeVideoProps;
          const script = p.script || DEFAULT_SCRIPT;
          return {
            durationInFrames: Math.max(30, getEpisodeDurationInFrames(script)),
            fps: script.fps || 30,
            width: 1080,
            height: 1920,
          };
        }}
      />

      {/* Auto Thumbnail Still Compositions */}
      <Still
        id="Thumbnail16x9"
        component={Thumbnail as unknown as React.FC<Record<string, unknown>>}
        width={1920}
        height={1080}
        defaultProps={{ script: DEFAULT_SCRIPT } as Record<string, unknown>}
      />

      <Still
        id="Thumbnail9x16"
        component={Thumbnail as unknown as React.FC<Record<string, unknown>>}
        width={1080}
        height={1920}
        defaultProps={
          {
            script: { ...DEFAULT_SCRIPT, format: '9:16' },
          } as Record<string, unknown>
        }
      />

      {/* ==================== FULL-SCALE 2D CINEMA ENGINE COMPOSITIONS ==================== */}
      <Composition
        id="CinemaShot9x16"
        component={CinemaShotComp as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={96}
        fps={24}
        width={1080}
        height={1920}
        defaultProps={
          {
            project: DEFAULT_CINEMA_PROJECT,
            shotIndex: 0,
            enablePreviewAudio: false,
          } satisfies CinemaShotCompProps as unknown as Record<string, unknown>
        }
        calculateMetadata={({ props }) => {
          const p = props as unknown as CinemaShotCompProps;
          const proj = p.project || DEFAULT_CINEMA_PROJECT;
          const shot = proj.shots[p.shotIndex ?? 0] || proj.shots[0];
          const fps = proj.fps || 24;
          return {
            durationInFrames: getCinemaShotDurationInFrames(shot, fps),
            fps,
            width: 1080,
            height: 1920,
          };
        }}
      />

      <Composition
        id="CinemaShot16x9"
        component={CinemaShotComp as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={96}
        fps={24}
        width={1920}
        height={1080}
        defaultProps={
          {
            project: DEFAULT_CINEMA_PROJECT,
            shotIndex: 0,
            enablePreviewAudio: false,
          } satisfies CinemaShotCompProps as unknown as Record<string, unknown>
        }
        calculateMetadata={({ props }) => {
          const p = props as unknown as CinemaShotCompProps;
          const proj = p.project || DEFAULT_CINEMA_PROJECT;
          const shot = proj.shots[p.shotIndex ?? 0] || proj.shots[0];
          const fps = proj.fps || 24;
          return {
            durationInFrames: getCinemaShotDurationInFrames(shot, fps),
            fps,
            width: 1920,
            height: 1080,
          };
        }}
      />

      <Composition
        id="CinemaPreview9x16"
        component={CinemaFullPreviewComp as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={96}
        fps={24}
        width={1080}
        height={1920}
        defaultProps={
          {
            project: DEFAULT_CINEMA_PROJECT,
          } satisfies CinemaFullPreviewProps as unknown as Record<string, unknown>
        }
        calculateMetadata={({ props }) => {
          const p = props as unknown as CinemaFullPreviewProps;
          const proj = p.project || DEFAULT_CINEMA_PROJECT;
          return {
            durationInFrames: Math.max(24, getCinemaDurationInFrames(proj)),
            fps: proj.fps || 24,
            width: 1080,
            height: 1920,
          };
        }}
      />

      <Composition
        id="CinemaPreview16x9"
        component={CinemaFullPreviewComp as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={96}
        fps={24}
        width={1920}
        height={1080}
        defaultProps={
          {
            project: DEFAULT_CINEMA_PROJECT,
          } satisfies CinemaFullPreviewProps as unknown as Record<string, unknown>
        }
        calculateMetadata={({ props }) => {
          const p = props as unknown as CinemaFullPreviewProps;
          const proj = p.project || DEFAULT_CINEMA_PROJECT;
          return {
            durationInFrames: Math.max(24, getCinemaDurationInFrames(proj)),
            fps: proj.fps || 24,
            width: 1920,
            height: 1080,
          };
        }}
      />

      <Still
        id="CinemaThumb9x16"
        component={CinemaThumbnail as unknown as React.FC<Record<string, unknown>>}
        width={1080}
        height={1920}
        defaultProps={
          {
            project: DEFAULT_CINEMA_PROJECT,
          } satisfies CinemaThumbnailProps as unknown as Record<string, unknown>
        }
      />

      <Still
        id="CinemaThumb16x9"
        component={CinemaThumbnail as unknown as React.FC<Record<string, unknown>>}
        width={1920}
        height={1080}
        defaultProps={
          {
            project: DEFAULT_CINEMA_PROJECT,
          } satisfies CinemaThumbnailProps as unknown as Record<string, unknown>
        }
      />
    </>
  );
};
