import React from 'react';
import { AbsoluteFill, Img } from 'remotion';
import type { DramaPropInsert } from '../../shared/cinema-schema';

interface ArtworkProps {
  src: string;
  insert: DramaPropInsert;
  frame: number;
  fps: number;
  duration: number;
}

export const IllustratedArtwork: React.FC<ArtworkProps> = ({ src, insert, frame, fps, duration }) => {
  const progress = Math.min(1, frame / Math.max(1, duration));
  // Smooth ease-in-out pan-and-scan across wide editorial illustrations in 9:16 & 16:9!
  const eased = progress * progress * (3 - 2 * progress);
  const move = insert.kenBurns ?? 'zoom_in';
  const objPosX =
    move === 'pan_right'
      ? 24 + eased * 52
      : move === 'pan_left'
        ? 76 - eased * 52
        : 50;
  const objPosY =
    move === 'focus_bottom'
      ? 35 + eased * 30
      : move === 'focus_top'
        ? 65 - eased * 30
        : 48;
  const scale =
    move === 'zoom_in'
      ? 1.02 + 0.10 * eased
      : move === 'zoom_out'
        ? 1.12 - 0.10 * eased
        : 1.04 + 0.04 * eased;
  const image = (
    <Img
      src={src}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: insert.imageFit ?? 'cover',
        objectPosition: `${objPosX.toFixed(1)}% ${objPosY.toFixed(1)}%`,
        transform: insert.imageFit === 'contain' ? undefined : `scale(${scale.toFixed(4)})`,
        filter: 'contrast(1.06) saturate(1.08)',
      }}
    />
  );

  const unfoldFrames = Math.min(Math.round(fps * 1.2), Math.floor(duration * 0.45));
  if (insert.artReveal !== 'paper_unfold' || unfoldFrames < 4 || frame >= unfoldFrames) {
    return <AbsoluteFill>{image}</AbsoluteFill>;
  }

  const t = frame / unfoldFrames;
  const angle = 68 * (1 - t * t * (3 - 2 * t));
  const radians = angle * Math.PI / 180;
  const panels = 4;
  const panelWidth = 100 / panels;
  const projectedWidth = Math.cos(radians) * panelWidth;
  const ridgeDepth = Math.sin(radians) * panelWidth;
  const margin = (100 - panels * projectedWidth) / 2;

  return (
    <AbsoluteFill style={{ containerType: 'inline-size' }}>
      <AbsoluteFill style={{ perspective: '145cqw' }}>
        {Array.from({ length: panels }, (_, i) => {
          const fromRidge = i % 2 === 1;
          return (
            <div key={i} style={{
              position: 'absolute', left: `${margin + i * projectedWidth}%`, top: 0, bottom: 0,
              width: `${panelWidth}%`, overflow: 'hidden', transformOrigin: 'left center',
              transform: `translateZ(${fromRidge ? ridgeDepth : 0}cqw) rotateY(${fromRidge ? angle : -angle}deg)`,
            }}>
              <div style={{ position: 'absolute', left: `${-i * 100}%`, width: `${panels * 100}%`, height: '100%' }}>
                {image}
              </div>
              <AbsoluteFill style={{
                background: fromRidge
                  ? 'linear-gradient(90deg, #382411, #120b06)'
                  : 'linear-gradient(90deg, transparent 28%, #ffe4b0)',
                opacity: Math.sin(radians) * (fromRidge ? 0.53 : 0.23),
              }} />
            </div>
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
