import fs from 'node:fs';
import path from 'node:path';
import { CinemaProjectSchema, CinemaShotSchema } from '../shared/cinema-schema';

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: npm.cmd run --silent scene-brief -- episodes/<episode>.json');
// Older rendered timelines may have negative J-cut caption offsets. Captions are not part of a scene brief.
const briefSchema = CinemaProjectSchema.extend({
  shots: CinemaShotSchema.omit({ captions: true, captions9x16: true }).array().min(1),
});
const project = briefSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
const relative = (filePath: string) => path.relative(process.cwd(), filePath).split(path.sep).join('/');
const bible = project.seriesId && path.join('series', project.seriesId + '.bible.json');
const brief = {
  source: relative(file), title: project.title, seriesBible: bible && fs.existsSync(bible) ? relative(bible) : undefined,
  episode: project.episodeNumber, summary: project.episodeSummary,
  nextEpisodeThread: project.cliffhanger, assetRoot: 'public/', fps: project.fps,
  cast: project.actors.map(a => ({id: a.id, name: a.name, appearance: a.signatureVisual, voice: a.voiceProfile, spriteRig: a.spriteRig})),
  shots: project.shots.map(s => ({
    id: s.shotId, setting: s.setting, storyBeat: s.storyBeat,
    dialogue: s.audio.dialogueTh ? {actor: s.performance.actorId, line: s.audio.dialogueTh} : undefined,
    silentDurationSec: s.silentDurationSec, durationInFrames: s.durationInFrames, framing: s.framing,
    stage: s.dramaStage && {
      actors: s.dramaStage.actorsOnStage, prop: s.dramaStage.propInsert, cuts: s.dramaStage.subBeats,
      set16x9: s.dramaStage.backgroundPlate16x9, set9x16: s.dramaStage.backgroundPlate9x16,
      actingCels: s.dramaStage.actingCels, useActionPlates: s.dramaStage.useActionPlates,
    },
    visualBeats: s.visualBeats, foley: s.soundDesign?.foleyEvents,
  })),
};
process.stdout.write(JSON.stringify(brief, null, 2) + '\n');
