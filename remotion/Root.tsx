import React from 'react';
import { Composition, Still } from 'remotion';
import {
  getChapterDurationInFrames,
  getEpisodeDurationInFrames,
  type EpisodeScript,
} from '../shared/schema';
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
    </>
  );
};
