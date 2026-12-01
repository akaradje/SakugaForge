import React from 'react';
import { Audio, Sequence, staticFile, useVideoConfig } from 'remotion';
import type { BgmTrack, EpisodeScene } from '../../shared/schema';

interface AudioMixerProps {
  scenes: EpisodeScene[];
  bgmTrack: BgmTrack;
  totalDurationInFrames: number;
}

/**
 * World-Class 4-Layer TikTok & YouTube Audio Mixer:
 * 1. BGM loop with intelligent Auto-Ducking + "silence_drop" dramatic pauses before reveals
 * 2. Studio-mastered Thai TTS Voiceover
 * 3. Entry Impact SFX (boom, glitch, whoosh_hit, alert, ding, pop...)
 * 4. Tension Build SFX (riser aligned to peak right on the next scene cut, or rhythmic tick)
 */
export const AudioMixer: React.FC<AudioMixerProps> = ({
  scenes,
  bgmTrack,
  totalDurationInFrames,
}) => {
  const { fps } = useVideoConfig();

  const sceneTimeline: Array<{
    scene: EpisodeScene;
    from: number;
    to: number;
  }> = [];

  let cursor = 0;
  for (const scene of scenes) {
    sceneTimeline.push({
      scene,
      from: cursor,
      to: cursor + scene.durationInFrames,
    });
    cursor += scene.durationInFrames;
  }

  const bgmVolume = (f: number) => {
    const activeItem = sceneTimeline.find(
      (item) => f >= item.from && f < item.to
    );

    // Silence-Drop technique: kill BGM abruptly for maximum suspense right before the reveal!
    if (activeItem?.scene.bgmMode === 'silence_drop') {
      const localF = f - activeItem.from;
      // Quick 6-frame dip to absolute silence
      return localF < 6 ? 0.14 * (1 - localF / 6) : 0;
    }

    const activeVoice =
      activeItem &&
      Boolean(activeItem.scene.audioPath) &&
      f <= activeItem.to - Math.round(fps * 0.2);

    const fadeOutFrames = Math.min(18, totalDurationInFrames);
    const tailFactor =
      f > totalDurationInFrames - fadeOutFrames
        ? Math.max(0, (totalDurationInFrames - f) / fadeOutFrames)
        : 1;

    if (activeItem?.scene.bgmMode === 'duck') {
      return 0.06 * tailFactor;
    }

    // Punchy ducking: drop to 0.11 under voice, breathe up to 0.25 in transitions
    const base = activeVoice ? 0.11 : 0.25;
    return base * tailFactor;
  };

  return (
    <>
      {/* 1. Background Music with Auto-Ducking & Silence Drop */}
      {bgmTrack !== 'none' && (
        <Audio
          src={staticFile(`assets/bgm/${bgmTrack}.wav`)}
          loop
          volume={bgmVolume}
        />
      )}

      {/* 2, 3, 4. Per-Scene Voiceover + Entry Impact SFX + Tension Build SFX */}
      {sceneTimeline.map(({ scene, from }) => {
        const sfxVol =
          scene.sfx === 'boom'
            ? 0.72
            : scene.sfx === 'glitch' || scene.sfx === 'whoosh_hit'
              ? 0.58
              : 0.52;

        // Align 2.3s riser so its peak hits right on the final frame before next cut!
        const riserDurationFrames = Math.round(2.3 * fps);
        const riserOffset =
          scene.buildSfx === 'riser'
            ? Math.max(0, scene.durationInFrames - riserDurationFrames)
            : 0;

        return (
          <React.Fragment key={scene.id}>
            {/* Studio Mastered Voiceover (starts crisply at frame +2 for snappy TikTok energy) */}
            {scene.audioPath && (
              <Sequence
                from={from + 2}
                durationInFrames={Math.max(1, scene.durationInFrames - 2)}
              >
                <Audio src={staticFile(scene.audioPath)} volume={1.0} />
              </Sequence>
            )}

            {/* Entry Impact SFX */}
            {scene.sfx && scene.sfx !== 'none' && (
              <Sequence
                from={from}
                durationInFrames={Math.min(
                  Math.round(2.4 * fps),
                  scene.durationInFrames
                )}
              >
                <Audio
                  src={staticFile(`assets/sfx/${scene.sfx}.wav`)}
                  volume={sfxVol}
                />
              </Sequence>
            )}

            {/* Tension / Ambient Build SFX (Riser leading into cut, Tick-tock, or soft Ocean Waves) */}
            {scene.buildSfx && scene.buildSfx !== 'none' && (
              <Sequence
                from={from + riserOffset}
                durationInFrames={Math.max(
                  1,
                  scene.durationInFrames - riserOffset
                )}
              >
                <Audio
                  src={staticFile(`assets/sfx/${scene.buildSfx}.wav`)}
                  loop={scene.buildSfx === 'tick' || scene.buildSfx === 'ocean_wave'}
                  volume={
                    scene.buildSfx === 'riser'
                      ? 0.5
                      : scene.buildSfx === 'ocean_wave'
                        ? 0.24
                        : 0.34
                  }
                />
              </Sequence>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};
