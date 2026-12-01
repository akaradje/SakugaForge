import React from 'react';
import { RemotionRiveCanvas } from '@remotion/rive';
import { staticFile } from 'remotion';
import { CinemaActor, type CinemaActorProps } from './CinemaActor';

/**
 * Engine 2 — Unified Rive + Articulated 2D Vector Actor Stage
 * - If `actor.riveSrc` is configured (e.g. "rive/kane.riv" placed in `public/rive/`),
 *   mounts `@remotion/rive`'s `<RemotionRiveCanvas>` bound to the active RigState/Viseme
 *   animation plus procedural breathing, recoil, and directional Cinema Rim Light.
 * - Otherwise seamlessly renders our zero-asset articulated 2D SVG `<CinemaActor>` rig!
 */
export const CinemaActorStage: React.FC<CinemaActorProps> = (props) => {
  const {
    actor,
    acting,
    rigState,
    rimLightColor,
    rimLightIntensity,
    flip = false,
    scale = 1,
    silhouetteOnly = false,
  } = props;

  if (!actor.riveSrc || !actor.riveSrc.trim()) {
    return <CinemaActor {...props} />;
  }

  const riveUrl = actor.riveSrc.startsWith('http')
    ? actor.riveSrc
    : staticFile(actor.riveSrc.replace(/^\/+/, ''));

  const mappedAnimation =
    actor.riveAnimationMap?.[acting.mouthShape] ||
    actor.riveAnimationMap?.[rigState] ||
    actor.riveAnimationMap?.default ||
    undefined;

  const boxWidth = Math.round(420 * scale);
  const boxHeight = Math.round(560 * scale);

  return (
    <div
      style={{
        width: boxWidth,
        height: boxHeight,
        position: 'relative',
        transform: `translateY(${(acting.bodyOffsetY + acting.chestOffsetY * 0.6).toFixed(2)}px) ${flip ? 'scaleX(-1)' : ''} scale(${acting.recoilScale.toFixed(4)})`,
        filter: silhouetteOnly
          ? 'brightness(0.14) blur(5px)'
          : `drop-shadow(${flip ? -10 : 10}px 0px ${Math.round(14 + rimLightIntensity * 16)}px ${rimLightColor})`,
      }}
    >
      <RemotionRiveCanvas
        src={riveUrl}
        artboard={actor.riveArtboard}
        animation={mappedAnimation}
        fit="contain"
        alignment="center"
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
};
