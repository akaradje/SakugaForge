import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type {
  CameraMove,
  EpisodeChapter,
  EpisodeScene,
  EpisodeScript,
} from '../shared/schema';
import { AudioMixer } from './components/AudioMixer';
import { Backgrounds } from './components/Backgrounds';
import { Callout } from './components/Callout';
import { Character } from './components/Character';
import { CinemaAtmosphere } from './components/CinemaAtmosphere';
import { DocumentaryOverlay } from './components/DocumentaryOverlay';
import { HUD } from './components/HUD';
import { InfoCard } from './components/InfoCard';
import { KineticCaptions } from './components/KineticCaptions';
import { getSuspenseShake, SuspenseFX } from './components/SuspenseFX';
import { FONT_HEADING } from './fonts';

interface SceneViewProps {
  scene: EpisodeScene;
  chapterTitle: string;
  script: EpisodeScript;
  hudDay: number;
  hudPrevValue: number;
  hudTargetValue: number;
}

function getCameraTransform(
  camera: CameraMove,
  frame: number,
  durationInFrames: number
): { scale: number; translateX: number; translateY: number } {
  // Silky cinema slider cubic ease-in-out instead of rigid linear camera motion!
  const t = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  switch (camera) {
    case 'wide':
      return { scale: 1.0, translateX: 0, translateY: 0 };
    case 'medium':
      return { scale: 1.06, translateX: 0, translateY: -12 };
    case 'closeup':
      return { scale: 1.24, translateX: 0, translateY: -45 };
    case 'zoom_in':
      return {
        scale: interpolate(t, [0, 1], [1.0, 1.18]),
        translateX: 0,
        translateY: interpolate(t, [0, 1], [0, -28]),
      };
    case 'zoom_out':
      return {
        scale: interpolate(t, [0, 1], [1.2, 1.0]),
        translateX: 0,
        translateY: interpolate(t, [0, 1], [-30, 0]),
      };
    case 'pan_left':
      return {
        scale: 1.12,
        translateX: interpolate(t, [0, 1], [45, -45]),
        translateY: -10,
      };
    case 'pan_right':
      return {
        scale: 1.12,
        translateX: interpolate(t, [0, 1], [-45, 45]),
        translateY: -10,
      };
    default:
      return { scale: 1.04, translateX: 0, translateY: 0 };
  }
}

const SceneView: React.FC<SceneViewProps> = ({
  scene,
  chapterTitle,
  script,
  hudDay,
  hudPrevValue,
  hudTargetValue,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const isVertical = height > width;

  const primaryColor = script.theme?.primaryColor || '#06B6D4';
  const accentColor = script.theme?.accentColor || '#FACC15';

  const cam = getCameraTransform(scene.camera, frame, scene.durationInFrames);
  const shake = getSuspenseShake(scene.fx, frame);
  const hasInfoCard = Boolean(scene.infoCard);

  // Smooth cinema cross-fade in & out
  const fadeInFrames = scene.cinemaBars ? 12 : 4;
  const fadeOutFrames = scene.cinemaBars ? 10 : 0;
  const enterOp = interpolate(frame, [0, fadeInFrames], [scene.cinemaBars ? 0 : 0.82, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });
  const exitOp =
    fadeOutFrames > 0
      ? interpolate(
          frame,
          [scene.durationInFrames - fadeOutFrames, scene.durationInFrames],
          [1, 0.15],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
        )
      : 1;
  const sceneOpacity = Math.min(enterOp, exitOp);

  // Real 30fps vocal amplitude for TRUE audio-reactive lip-sync (aligned to frame +2 audio start)
  const audioFrame = Math.max(0, frame - 2);
  const voiceAmp =
    scene.voiceEnvelope && scene.voiceEnvelope.length > 0
      ? scene.voiceEnvelope[Math.min(audioFrame, scene.voiceEnvelope.length - 1)]
      : undefined;

  const getCharXPercent = (
    pos: 'left' | 'center_left' | 'center' | 'center_right' | 'right',
    totalChars: number
  ): number => {
    if (!isVertical && hasInfoCard && totalChars === 1 && pos === 'center') {
      return 74;
    }
    if (isVertical) {
      // TikTok 9:16 Safe Zone: keep right character clear of right 185px button rail!
      if (pos === 'left') return 26;
      if (pos === 'center_left') return 36;
      if (pos === 'center_right') return 58;
      if (pos === 'right') return 66;
      return 45;
    }
    if (pos === 'left') return 26;
    if (pos === 'center_left') return 42.5;
    if (pos === 'center_right') return 57.5;
    if (pos === 'right') return 74;
    return 50;
  };

  // Elevate characters cleanly above 1-2 line cinema subtitles (bottom 198px in cinemaBars 16:9!)
  // so legs & shoes are NEVER covered by subtitles!
  const charBottomPx = isVertical
    ? hasInfoCard
      ? 620
      : 700
    : scene.cinemaBars
      ? 202
      : 155;
  const speaker = scene.characters.find((c) => c.speaking !== false);
  const hasHoldingHandsCouple =
    scene.characters.filter((c) => c.pose === 'hold_hands').length >= 2;

  return (
    <AbsoluteFill style={{ overflow: 'hidden', opacity: sceneOpacity }}>
      {/* Animated Camera + Impact Shake Layer */}
      <AbsoluteFill
        style={{
          transform: `scale(${cam.scale}) translate(${cam.translateX + shake.x}px, ${cam.translateY + shake.y}px)`,
          transformOrigin: 'center center',
        }}
      >
        <Backgrounds
          background={scene.background}
          timeOfDay={scene.timeOfDay}
          primaryColor={primaryColor}
          accentColor={accentColor}
        />

        {/* Characters Stage */}
        {scene.characters.map((char) => {
          const leftPct = getCharXPercent(
            char.position,
            scene.characters.length
          );
          const charScale = isVertical
            ? hasInfoCard
              ? 0.96
              : scene.characters.length > 1
                ? 1.06
                : 1.32
            : scene.characters.length > 1
              ? 1.05
              : 1.22;

          return (
            <div
              key={char.id}
              style={{
                position: 'absolute',
                left: `${leftPct}%`,
                bottom: charBottomPx,
                // Subtle foreground parallax lift relative to background pan!
                transform: `translateX(calc(-50% + ${(cam.translateX * 0.12).toFixed(1)}px))`,
                zIndex: char.role === 'main' ? 18 : 14,
              }}
            >
              <Character character={char} scale={charScale} voiceAmp={voiceAmp} />
            </div>
          );
        })}

        {/* Warm Golden Heart Glow when a couple stands close holding hands */}
        {hasHoldingHandsCouple && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: charBottomPx + 315,
              transform: `translateX(-50%) translateY(${Math.sin(frame * 0.08) * -8}px)`,
              zIndex: 24,
              pointerEvents: 'none',
            }}
          >
            <svg width="74" height="68" viewBox="0 0 74 68">
              <circle cx="37" cy="34" r="32" fill="#FDE047" opacity="0.24" />
              <path
                d="M37,56 C37,56 12,41 12,24 C12,15 19,9 27,9 C32,9 35,12 37,16 C39,12 42,9 47,9 C55,9 62,15 62,24 C62,41 37,56 37,56 Z"
                fill="#FB7185"
                stroke="#0F172A"
                strokeWidth="3.5"
                opacity="0.92"
              />
            </svg>
          </div>
        )}
      </AbsoluteFill>

      {/* Subtle Atmospheric Cinema Particles (Golden Bokeh / Stardust / Cyber Motes) */}
      <CinemaAtmosphere
        background={scene.background}
        timeOfDay={scene.timeOfDay}
        primaryColor={primaryColor}
        accentColor={accentColor}
      />

      {/* Cinematic Visual Suspense & Pattern-Interrupt VFX */}
      <SuspenseFX
        fx={scene.fx}
        primaryColor={primaryColor}
        accentColor={accentColor}
      />

      {/* Cinematic Documentary Overlays (S-Log3 Color Wipe, Viewfinder, Lower Third, Title Card, Cinema Bars) */}
      <DocumentaryOverlay
        colorGrade={scene.colorGrade}
        viewfinder={scene.viewfinder}
        lowerThird={scene.lowerThird}
        titleCard={scene.titleCard}
        cinemaBars={scene.cinemaBars}
        sceneDurationInFrames={scene.durationInFrames}
      />

      {/* Top-Left Chapter Pill (hidden during fullscreen Title Cards or Viewfinder HUD for clean cinema) */}
      {!scene.titleCard && !scene.cinemaBars && (
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 236 : 34,
          left: isVertical ? 44 : 42,
          backgroundColor: 'rgba(15, 23, 42, 0.94)',
          border: `3.5px solid ${primaryColor}`,
          borderRadius: 18,
          padding: isVertical ? '10px 18px' : '10px 24px',
          boxShadow: `5px 5px 0px #0F172A`,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          zIndex: 40,
          maxWidth: isVertical ? 480 : 680,
        }}
      >
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: '50%',
            backgroundColor: accentColor,
            boxShadow: `0 0 10px ${accentColor}`,
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontFamily: FONT_HEADING,
            fontSize: isVertical ? 21 : 25,
            fontWeight: 700,
            color: '#F8FAFC',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {chapterTitle}
        </span>
      </div>
      )}

      {/* Top-Right HUD */}
      <HUD
        config={script.hudConfig}
        day={hudDay}
        prevValue={hudPrevValue}
        targetValue={hudTargetValue}
        delta={scene.hudUpdate?.delta}
        deltaText={scene.hudUpdate?.deltaText}
        sceneFrame={frame}
      />

      {/* InfoCard Overlay */}
      {scene.infoCard && (
        <InfoCard
          card={scene.infoCard}
          primaryColor={primaryColor}
          accentColor={accentColor}
        />
      )}

      {/* Callout Overlay */}
      {scene.callout && (
        <Callout
          callout={scene.callout}
          primaryColor={primaryColor}
          accentColor={accentColor}
        />
      )}

      {/* Synchronized Kinetic TikTok Captions (9:16) / Widescreen Highlight Subtitles (16:9) */}
      {!scene.titleCard && (
        <KineticCaptions
          narration={scene.narration}
          captions={scene.captions}
          speakerName={scene.hideSpeakerTag ? undefined : speaker?.name}
          primaryColor={primaryColor}
          accentColor={accentColor}
          cinemaBars={scene.cinemaBars}
        />
      )}
    </AbsoluteFill>
  );
};

export interface ChapterVideoProps {
  script: EpisodeScript;
  chapterIndex: number;
  startDay?: number;
  startValue?: number;
  durationInFrames?: number;
}

export const ChapterVideo: React.FC<ChapterVideoProps> = ({
  script,
  chapterIndex,
  startDay,
  startValue,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const isVertical = height > width;
  const chapter: EpisodeChapter =
    script.chapters[chapterIndex] || script.chapters[0];

  const primaryColor = script.theme?.primaryColor || '#06B6D4';
  const accentColor = script.theme?.accentColor || '#FACC15';

  let currentDay = startDay ?? script.hudConfig.initialDay;
  let currentValue = startValue ?? script.hudConfig.initialValue;
  let frameCursor = 0;

  const sceneEntries = chapter.scenes.map((scene) => {
    const prevValue = currentValue;
    if (scene.hudUpdate) {
      if (typeof scene.hudUpdate.day === 'number') {
        currentDay = scene.hudUpdate.day;
      }
      if (typeof scene.hudUpdate.value === 'number') {
        currentValue = scene.hudUpdate.value;
      } else if (typeof scene.hudUpdate.delta === 'number') {
        currentValue += scene.hudUpdate.delta;
      }
    }
    const entry = {
      scene,
      from: frameCursor,
      hudDay: currentDay,
      hudPrevValue: prevValue,
      hudTargetValue: currentValue,
    };
    frameCursor += scene.durationInFrames;
    return entry;
  });

  // Retention progress bar across whole episode
  const totalEpFrames = Math.max(
    1,
    script.chapters.reduce(
      (sum, ch) => sum + ch.scenes.reduce((s, sc) => s + sc.durationInFrames, 0),
      0
    )
  );
  const priorFrames = script.chapters
    .slice(0, chapterIndex)
    .reduce(
      (sum, ch) => sum + ch.scenes.reduce((s, sc) => s + sc.durationInFrames, 0),
      0
    );
  const progressPct = Math.min(
    100,
    ((priorFrames + frame) / totalEpFrames) * 100
  );

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B1120' }}>
      {sceneEntries.map((entry) => (
        <Sequence
          key={entry.scene.id}
          from={entry.from}
          durationInFrames={entry.scene.durationInFrames}
        >
          <SceneView
            scene={entry.scene}
            chapterTitle={chapter.title}
            script={script}
            hudDay={entry.hudDay}
            hudPrevValue={entry.hudPrevValue}
            hudTargetValue={entry.hudTargetValue}
          />
        </Sequence>
      ))}

      {/* Subtle Retention Progress Bar (hidden in A24/Netflix cinemaBars mode for pure letterbox) */}
      {!chapter.scenes[0]?.cinemaBars && (
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 214 : 0,
          left: isVertical ? 44 : 0,
          right: isVertical ? 44 : 0,
          height: isVertical ? 8 : 6,
          backgroundColor: 'rgba(255,255,255,0.14)',
          borderRadius: isVertical ? 99 : 0,
          overflow: 'hidden',
          zIndex: 55,
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            background: `linear-gradient(90deg, ${primaryColor}, ${accentColor})`,
          }}
        />
      </div>
      )}

      <AudioMixer
        scenes={chapter.scenes}
        bgmTrack={script.theme?.bgmTrack || 'cyber_beat'}
        totalDurationInFrames={frameCursor}
      />
    </AbsoluteFill>
  );
};

export interface EpisodeVideoProps {
  script: EpisodeScript;
}

export const EpisodeVideo: React.FC<EpisodeVideoProps> = ({ script }) => {
  let cursor = 0;
  let runningDay = script.hudConfig.initialDay;
  let runningValue = script.hudConfig.initialValue;

  const chapterBlocks = script.chapters.map((chapter, idx) => {
    const from = cursor;
    const startDay = runningDay;
    const startValue = runningValue;
    const dur = chapter.scenes.reduce((s, sc) => s + sc.durationInFrames, 0);

    for (const sc of chapter.scenes) {
      if (sc.hudUpdate) {
        if (typeof sc.hudUpdate.day === 'number') runningDay = sc.hudUpdate.day;
        if (typeof sc.hudUpdate.value === 'number') {
          runningValue = sc.hudUpdate.value;
        } else if (typeof sc.hudUpdate.delta === 'number') {
          runningValue += sc.hudUpdate.delta;
        }
      }
    }

    cursor += dur;
    return { idx, from, durationInFrames: dur, startDay, startValue };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B1120' }}>
      {chapterBlocks.map((b) => (
        <Sequence
          key={b.idx}
          from={b.from}
          durationInFrames={b.durationInFrames}
        >
          <ChapterVideo
            script={script}
            chapterIndex={b.idx}
            startDay={b.startDay}
            startValue={b.startValue}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
