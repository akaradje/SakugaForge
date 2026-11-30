import { loadFont as loadKanit } from '@remotion/google-fonts/Kanit';
import { loadFont as loadSarabun } from '@remotion/google-fonts/Sarabun';

const kanit = loadKanit('normal', {
  weights: ['500', '700', '800'],
  subsets: ['thai', 'latin'],
});

const sarabun = loadSarabun('normal', {
  weights: ['400', '600', '700'],
  subsets: ['thai', 'latin'],
});

export const FONT_HEADING = `${kanit.fontFamily}, "Kanit", "Sarabun", sans-serif`;
export const FONT_BODY = `${sarabun.fontFamily}, "Sarabun", "Kanit", sans-serif`;
