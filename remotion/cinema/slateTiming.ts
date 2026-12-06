export function slateFadeFrames(duration: number, fadeOutFrames: number): number[] {
  const scale = Math.min(1, (duration - 1) / 18);
  return [4 * scale, 14 * scale, Math.max(18 * scale, duration - fadeOutFrames), duration];
}
