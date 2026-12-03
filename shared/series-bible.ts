import { z } from 'zod';
import { CinemaActorSchema, CinemaBgmTrackSchema } from './cinema-schema';
import {
  DirectorStyleIdSchema,
  RelationshipEdgeSchema,
  SeasonEpisodePlanSchema,
  SeriesFandomStrategySchema,
} from './writers-room-schema';

export const SeriesEpisodeEntrySchema = z.object({
  episodeNumber: z.number().int().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  cliffhanger: z.string().min(1),
  resolvedPlotThreads: z.array(z.string()).default([]),
  newPlotThreads: z.array(z.string()).default([]),
  createdAt: z.string(),
});

/**
 * Series Bible JSON Contract — Persistent Multi-Episode World Memory
 * Keeps cast identity, voice casting, Rive assets, lore, active plot threads,
 * and previous cliffhangers 100% consistent across EP.1 -> EP.2 -> EP.3 on TikTok & YouTube.
 */
export const SeriesBibleSchema = z.object({
  seriesId: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, 'seriesId must be lowercase alphanumeric + hyphens'),
  seriesTitle: z.string().min(1),
  tagline: z.string().default(''),
  genre: z.string().default('Sci-Fi Cyber Thriller'),
  /** v9 Default Auteur Director DNA for all episodes in this series */
  directorStyle: DirectorStyleIdSchema.optional(),
  toneRules: z.array(z.string()).default([]),
  worldLore: z.string().min(1),
  visualStyleGuide: z
    .string()
    .default(
      'A24 neon noir mixed with Spider-Verse chiaroscuro lighting, high-contrast rim lights, dark cyber palettes'
    ),
  defaultFps: z.number().int().min(24).max(60).default(24),
  defaultBgmMode: z.enum(['dynamic_3act', 'single_track', 'earshot_adaptive']).default('earshot_adaptive'),
  defaultBgmTrack: CinemaBgmTrackSchema.default('cinema_thriller'),
  defaultVoice: z.string().default('th-TH-NiwatNeural'),
  recurringActors: z.array(CinemaActorSchema).min(1),
  /** v9 Dynamic Character Relationship Tension Matrix (Surface vs Hidden Subtext) */
  relationships: z.array(RelationshipEdgeSchema).optional(),
  activePlotThreads: z.array(z.string()).default([]),
  /** v9 Multi-Episode Season Master Arc */
  seasonArc: z.array(SeasonEpisodePlanSchema).optional(),
  /** v9 Viral Fandom & Community Retention Strategy */
  fandomStrategy: SeriesFandomStrategySchema.optional(),
  episodes: z.array(SeriesEpisodeEntrySchema).default([]),
  updatedAt: z.string().optional(),
});

export type SeriesEpisodeEntry = z.infer<typeof SeriesEpisodeEntrySchema>;
export type SeriesBible = z.infer<typeof SeriesBibleSchema>;
