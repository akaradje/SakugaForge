import { cancelRender, continueRender, delayRender, staticFile } from 'remotion';

const faces = [
  ['Kanit', '500', 'Medium'], ['Kanit', '700', 'Bold'], ['Kanit', '800', 'ExtraBold'],
  ['Sarabun', '400', 'Regular'], ['Sarabun', '600', 'SemiBold'], ['Sarabun', '700', 'Bold'],
];

if (typeof document !== 'undefined') {
  const handle = delayRender('Loading bundled Thai fonts');
  Promise.all(faces.map(async ([family, weight, style]) => {
    const src = staticFile(`fonts/${family.toLowerCase()}/${family}-${style}.ttf`);
    const face = new FontFace(family, `url("${src}")`, { weight });
    document.fonts.add(await face.load());
  })).then(() => continueRender(handle)).catch(cancelRender);
}

export const FONT_HEADING =
  '"Kanit", "Sarabun", "Noto Sans JP", "Yu Gothic UI", "Meiryo UI", "Malgun Gothic", "Microsoft YaHei", "Segoe UI", sans-serif';
export const FONT_BODY =
  '"Sarabun", "Kanit", "Noto Sans JP", "Yu Gothic UI", "Meiryo UI", "Malgun Gothic", "Microsoft YaHei", "Segoe UI", sans-serif';
