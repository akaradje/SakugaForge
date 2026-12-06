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
  const progress = Math.min(1, frame / duration);
  const move = insert.kenBurns ?? 'zoom_in';
  const travel = 2.4 * (2 * progress - 1);
  const x = move === 'pan_right' ? travel : move === 'pan_left' ? -travel : 0;
  const y = move === 'focus_bottom' ? -2.2 + 4 * progress : move === 'focus_top' ? 2.2 - 4 * progress : 0;
  const scale = move === 'zoom_in' ? 1.01 + 0.10 * progress : move === 'zoom_out' ? 1.12 - 0.11 * progress : 1.06;
  const image = (
    <Img src={src} style={{
      display: 'block', width: '100%', height: '100%', objectFit: insert.imageFit ?? 'cover',
      transform: insert.imageFit === 'contain' ? undefined
        : `scale(${scale.toFixed(3)}) translate(${x.toFixed(2)}%, ${y.toFixed(2)}%)`,
      filter: 'contrast(1.06) saturate(1.08)',
    }} />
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
