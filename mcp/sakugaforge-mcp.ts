// IMPORTANT: Protect stdio JSON-RPC framing — redirect all console.log to stderr BEFORE importing pipeline modules!
console.log = (...args: unknown[]) => {
  console.error(...args);
};

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Ensure cwd always resolves to SakugaForge workspace root regardless of where Antigravity spawns the server
const WORKSPACE_ROOT = path.resolve(
  process.env.SAKUGAFORGE_ROOT || process.env.AUTOCARTOON_ROOT || path.resolve(__dirname, '..')
);
process.chdir(WORKSPACE_ROOT);

import 'dotenv/config';
import {
  auditVisualImmersionAndStaging,
  loadAudienceMemory,
  loadAudiencePulse,
  recordAudienceFeedback,
  refreshAudiencePulse,
} from '../pipeline/audience-intelligence';
import {
  generateCinemaProjectWithAgents,
  punchUpCinemaProjectEndToEnd,
} from '../pipeline/cinema-agents';
import { auditionCinemaLine } from '../pipeline/cinema-audio';
import { runCinemaPipeline } from '../pipeline/cinema-index';
import { listDirectorStyles } from '../pipeline/director-styles';
import {
  getNextEpisodeNumber,
  listSeriesBibles,
  loadSeriesBible,
} from '../pipeline/series-manager';
import { loadStudioSettings } from '../pipeline/studio-settings';
import {
  auditExistingCinemaProject,
  forgeSeriesUniverseWithWritersRoom,
} from '../pipeline/writers-room';
import type { TargetPlatform } from '../shared/audience-intelligence-schema';
import {
  CinemaProjectSchema,
  type AcousticSpace,
  type VoiceEmotionTag,
} from '../shared/cinema-schema';
import type { VideoFormat, VoiceProfile } from '../shared/schema';
import type { DirectorStyleId } from '../shared/writers-room-schema';

const APP_URI = 'ui://sakugaforge/studio.html';
const WEB_STUDIO_PORT = Number(process.env.PORT || 3456);
const WEB_STUDIO_URL = `http://localhost:${WEB_STUDIO_PORT}`;
const EPISODES_DIR = path.join(WORKSPACE_ROOT, 'episodes');
const OUTPUT_DIR = path.join(WORKSPACE_ROOT, 'output');
const PUBLIC_CINEMA_DIR = path.join(WORKSPACE_ROOT, 'public', 'cinema');

function sanitizeScriptFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '-');
  if (!base || base.includes('..')) throw new Error(`Invalid script filename: "${name}"`);
  return base.endsWith('.json') ? base : `${base}.json`;
}

async function isWebStudioRunning(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${WEB_STUDIO_URL}/api/config`, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureWebStudioStarted(): Promise<{ running: boolean; startedNow: boolean; url: string }> {
  if (await isWebStudioRunning()) {
    return { running: true, startedNow: false, url: WEB_STUDIO_URL };
  }
  const tsxCli = path.join(WORKSPACE_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const serverEntry = path.join(WORKSPACE_ROOT, 'dashboard', 'server.ts');
  const child = spawn(process.execPath, [tsxCli, serverEntry], {
    cwd: WORKSPACE_ROOT,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();

  for (let i = 0; i < 14; i++) {
    await new Promise((r) => setTimeout(r, 350));
    if (await isWebStudioRunning()) {
      return { running: true, startedNow: true, url: WEB_STUDIO_URL };
    }
  }
  return { running: false, startedNow: true, url: WEB_STUDIO_URL };
}

function listScriptsMeta() {
  if (!fs.existsSync(EPISODES_DIR)) return [];
  return fs
    .readdirSync(EPISODES_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((filename) => {
      const absPath = path.join(EPISODES_DIR, filename);
      try {
        const raw = JSON.parse(fs.readFileSync(absPath, 'utf-8')) as Record<string, unknown>;
        if (!Array.isArray(raw.shots)) return null;
        const stat = fs.statSync(absPath);
        const sc = raw.scriptScorecard as
          | { overallScore?: number; grade?: string }
          | undefined;
        return {
          filename,
          absPath,
          title: String(raw.title || filename),
          seriesId: raw.seriesId ? String(raw.seriesId) : null,
          episodeNumber: typeof raw.episodeNumber === 'number' ? raw.episodeNumber : null,
          shotsCount: raw.shots.length,
          score: sc?.overallScore ?? null,
          grade: sc?.grade ?? null,
          directorStyle: raw.directorStyle ? String(raw.directorStyle) : null,
          updatedAt: stat.mtime.toISOString(),
        };
      } catch {
        return null;
      }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function listRenderedEpisodesMeta() {
  if (!fs.existsSync(OUTPUT_DIR)) return [];
  return fs
    .readdirSync(OUTPUT_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
    .map((dir) => {
      const epDir = path.join(OUTPUT_DIR, dir.name);
      const finalPath = path.join(epDir, 'final.mp4');
      const v9 = path.join(epDir, 'final_9x16.mp4');
      const v16 = path.join(epDir, 'final_16x9.mp4');
      const primary = fs.existsSync(finalPath)
        ? finalPath
        : fs.existsSync(v9)
          ? v9
          : fs.existsSync(v16)
            ? v16
            : null;
      if (!primary) return null;
      let title = dir.name;
      let format = fs.existsSync(v9) ? '9:16' : '16:9';
      const metaPath = path.join(epDir, 'meta.json');
      if (fs.existsSync(metaPath)) {
        try {
          const m = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as Record<string, unknown>;
          if (m.title) title = String(m.title);
          if (m.format) format = String(m.format);
        } catch {
          // ignore
        }
      }
      const stat = fs.statSync(primary);
      return {
        slug: dir.name,
        title,
        format,
        has9x16: fs.existsSync(v9),
        has16x9: fs.existsSync(v16),
        sizeMB: Math.round((stat.size / (1024 * 1024)) * 100) / 100,
        createdAt: stat.mtime.toISOString(),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function countPaintedAssets() {
  let sprites = 0;
  let sets = 0;
  if (!fs.existsSync(PUBLIC_CINEMA_DIR)) return { sprites, sets };
  for (const dir of fs.readdirSync(PUBLIC_CINEMA_DIR, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const spDir = path.join(PUBLIC_CINEMA_DIR, dir.name, 'sprites');
    const stDir = path.join(PUBLIC_CINEMA_DIR, dir.name, 'sets');
    if (fs.existsSync(spDir)) {
      sprites += fs.readdirSync(spDir).filter((f) => /\.(png|webp)$/i.test(f)).length;
    }
    if (fs.existsSync(stDir)) {
      sets += fs.readdirSync(stDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)).length;
    }
  }
  return { sprites, sets };
}

async function buildStudioSnapshot() {
  const bibles = listSeriesBibles().map((b) => ({
    seriesId: b.seriesId,
    seriesTitle: b.seriesTitle,
    tagline: b.tagline,
    directorStyle: b.directorStyle,
    nextEpisodeNumber: getNextEpisodeNumber(b),
    worldLore: b.worldLore,
    recurringActors: b.recurringActors.map((a) => ({
      id: a.id,
      name: a.name,
      role: a.role,
      voiceProfile: a.voiceProfile,
      psychology: a.psychology,
    })),
    seasonArc: b.seasonArc,
  }));
  const scripts = listScriptsMeta();
  const episodes = listRenderedEpisodesMeta();
  const assets = countPaintedAssets();
  const webStudioRunning = await isWebStudioRunning();

  return {
    workspaceRoot: WORKSPACE_ROOT,
    webStudioUrl: WEB_STUDIO_URL,
    webStudioRunning,
    counts: {
      series: bibles.length,
      scripts: scripts.length,
      episodes: episodes.length,
      sprites: assets.sprites,
      sets: assets.sets,
    },
    directorStyles: listDirectorStyles(),
    series: bibles,
    scripts,
    episodes,
  };
}

const PANE_META = {
  ui: { resourceUri: APP_URI },
  'com.google.antigravity/ui': {
    entrypoints: [
      { type: 'aux_pane', title: 'SakugaForge Studio' },
      { type: 'global', title: 'SakugaForge Studio' },
    ],
  },
};

const INLINE_META = {
  ui: { resourceUri: APP_URI },
};

const APP_ONLY_META = {
  ui: { visibility: ['app'] },
};

const server = new Server(
  { name: 'sakugaforge-studio-mcp', version: '11.0.0' },
  { capabilities: { tools: {}, resources: {} } }
);

server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    {
      uri: APP_URI,
      name: 'SakugaForge Studio Command Center UI',
      description:
        'Interactive SakugaForge Studio UI embedded natively inside Antigravity sidebar, side pane, and chat.',
      mimeType: 'text/html;profile=mcp-app',
      _meta: { ui: { prefersBorder: false } },
    },
  ],
}));

server.setRequestHandler(ReadResourceRequestSchema, async (req) => {
  if (req.params.uri !== APP_URI) {
    throw new Error(`Unknown resource URI: ${req.params.uri}`);
  }
  const htmlPath =
    process.env.SAKUGAFORGE_APP_HTML ||
    process.env.AUTOCARTOON_APP_HTML ||
    path.join(WORKSPACE_ROOT, 'mcp', 'dist', 'studio-app.html');
  if (!fs.existsSync(htmlPath)) {
    throw new Error(
      `MCP App bundle not found at ${htmlPath}. Run "npm run build:mcp-app" inside SakugaForge.`
    );
  }
  return {
    contents: [
      {
        uri: APP_URI,
        mimeType: 'text/html;profile=mcp-app',
        text: fs.readFileSync(htmlPath, 'utf-8'),
        _meta: { ui: { prefersBorder: false } },
      },
    ],
  };
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'sakugaforge_open_studio',
      title: 'SakugaForge Studio',
      description:
        'Open the interactive SakugaForge Studio Command Center UI inside Antigravity (side pane, full-page sidebar, or inline). All arguments are optional.',
      inputSchema: {
        type: 'object',
        properties: {
          tab: {
            type: 'string',
            enum: ['overview', 'scripts', 'series', 'outputs'],
            description: 'Optional initial tab to open.',
          },
          scriptFilename: {
            type: 'string',
            description: 'Optional episode script filename in episodes/ to open immediately.',
          },
        },
      },
      _meta: PANE_META,
    },
    {
      name: 'sakugaforge_studio_status',
      description:
        'Get live status of SakugaForge Studio: Series Bibles, saved CinemaProject scripts, rendered episodes, painted assets, and whether the Web Studio (http://localhost:3456) is online.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'sakugaforge_list_series',
      description: 'List all SakugaForge Series Bibles with cast psychology and next episode numbers.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'sakugaforge_get_series',
      description: 'Read a complete Series Bible JSON including Character Psychology, Relationship Matrix, and Season 1 Arc.',
      inputSchema: {
        type: 'object',
        required: ['seriesId'],
        properties: {
          seriesId: { type: 'string', description: 'Series Bible ID, e.g. office-family-chronicles' },
        },
      },
    },
    {
      name: 'sakugaforge_forge_series',
      description:
        'Run the SakugaForge Writers Room Series Universe Forge to turn a 1-sentence premise into a complete Series Bible (World Lore, 3 deep psychological characters, Relationship Matrix, 5-EP Season Arc, Viral Fandom Strategy) and save it to series/.',
      inputSchema: {
        type: 'object',
        required: ['premise'],
        properties: {
          premise: { type: 'string', description: '1-2 sentence Thai or English series concept.' },
          directorStyle: {
            type: 'string',
            enum: [
              'hybrid_viral_auteur',
              'hollywood_pixar_prestige',
              'bong_parasite_satire',
              'a24_indie_subtext',
              'sorkin_verbal_duel',
              'satoshi_kon_mindbender',
              'microdrama_retention_max',
            ],
          },
          secondaryStyle: { type: 'string' },
        },
      },
      _meta: INLINE_META,
    },
    {
      name: 'sakugaforge_list_scripts',
      description: 'List all saved CinemaProject episode scripts in episodes/ with Script Doctor scores and shot counts.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'sakugaforge_get_script',
      description: 'Read an episode script from episodes/<filename> including all shots, Thai dialogue, Story Architecture, and Scorecard.',
      inputSchema: {
        type: 'object',
        required: ['filename'],
        properties: {
          filename: { type: 'string', description: 'Filename inside episodes/, e.g. thai-office-ot-drama-ep3.json' },
        },
      },
    },
    {
      name: 'sakugaforge_write_episode',
      description:
        'Run the full v11.0 SakugaForge Audience-Aware & Full-Scene Writers Room (Live Audience Pulse -> Story Architect -> Scene-First Screenwriter -> 10-Pillar Script Doctor -> Auto Surgical Punch-Up -> Full-Body Blocking Cinematographer & Anti-Talking-Head Continuity) and save the ready-to-render CinemaProject JSON to episodes/.',
      inputSchema: {
        type: 'object',
        required: ['concept'],
        properties: {
          concept: { type: 'string', description: 'Episode plot or dramatic premise.' },
          seriesId: { type: 'string', description: 'Optional Series Bible ID to inherit locked cast, psychology & continuity.' },
          episodeNumber: { type: 'number', description: 'Optional episode number override.' },
          directorStyle: {
            type: 'string',
            enum: [
              'hybrid_viral_auteur',
              'hollywood_pixar_prestige',
              'bong_parasite_satire',
              'a24_indie_subtext',
              'sorkin_verbal_duel',
              'satoshi_kon_mindbender',
              'microdrama_retention_max',
              'anime_edu_mythbuster',
              'kurzgesagt_metaphor_fable',
              'forensic_deep_decode',
              'thai_street_wisdom_duel',
            ],
          },
          secondaryStyle: { type: 'string' },
          targetPlatform: {
            type: 'string',
            enum: ['dual', 'tiktok_9x16', 'youtube_shorts', 'youtube_16x9'],
            description: 'Target distribution platform for retention pacing (default dual).',
          },
          refreshTrendsIfStale: {
            type: 'boolean',
            description: 'Automatically run live web search refresh if cached Audience Pulse is older than 7 days.',
          },
          targetSeconds: { type: 'number', description: 'Target runtime in seconds (default 65).' },
          filename: { type: 'string', description: 'Optional output filename inside episodes/.' },
        },
      },
      _meta: INLINE_META,
    },
    {
      name: 'sakugaforge_audience_pulse',
      description:
        'Inspect or live-refresh the SakugaForge v11.0 Audience Intelligence & Trend Pulse (latest TikTok/YouTube Shorts viewer retention benchmarks, viral anime/edutainment formats, Thai audience signals, and channel performance memory).',
      inputSchema: {
        type: 'object',
        properties: {
          refresh: {
            type: 'boolean',
            description: 'Set true to run live Google Search grounding and refresh series/_audience_pulse.json.',
          },
          focusNiche: { type: 'string', description: 'Optional niche focus for live trend refresh.' },
        },
      },
    },
    {
      name: 'sakugaforge_log_audience_feedback',
      description:
        'Record real viewer performance metrics (views, completion %, shares, saves, comments, follows) for a published episode so SakugaForge learns what this channel audience responds to best.',
      inputSchema: {
        type: 'object',
        required: ['slug', 'title'],
        properties: {
          slug: { type: 'string' },
          title: { type: 'string' },
          platform: { type: 'string', enum: ['tiktok_9x16', 'youtube_shorts', 'youtube_16x9', 'dual'] },
          views: { type: 'number' },
          completionRatePct: { type: 'number' },
          shares: { type: 'number' },
          saves: { type: 'number' },
          comments: { type: 'number' },
          followsGained: { type: 'number' },
          hookType: { type: 'string' },
          notesTh: { type: 'string' },
        },
      },
    },
    {
      name: 'sakugaforge_audit_visual_staging',
      description:
        'Run a deterministic Full-Scene & Full-Body Visual Immersion Audit on any episode script in episodes/ (checks wide/full-body ratio, setting variety, talking-head streak ceiling, and painted scene readiness).',
      inputSchema: {
        type: 'object',
        required: ['filename'],
        properties: {
          filename: { type: 'string', description: 'Script filename in episodes/' },
        },
      },
    },
    {
      name: 'sakugaforge_audit_script',
      description:
        'Audit any saved episode JSON in episodes/ with the 8-Pillar Festival & Viral Script Doctor and display the interactive Scorecard.',
      inputSchema: {
        type: 'object',
        required: ['filename'],
        properties: {
          filename: { type: 'string', description: 'Script filename in episodes/' },
          directorStyle: { type: 'string' },
        },
      },
      _meta: INLINE_META,
    },
    {
      name: 'sakugaforge_punchup_script',
      description:
        'Run 1-click AI Surgical Punch-Up Rewrite on an existing episode JSON in episodes/ to elevate weak hooks, dialogue, or cliffhangers to Grade S/A while preserving spriteRig & painted sets.',
      inputSchema: {
        type: 'object',
        required: ['filename'],
        properties: {
          filename: { type: 'string', description: 'Script filename in episodes/' },
          directorStyle: { type: 'string' },
          secondaryStyle: { type: 'string' },
          saveBack: { type: 'boolean', description: 'Overwrite episodes/<filename> with upgraded script (default true).' },
        },
      },
      _meta: INLINE_META,
    },
    {
      name: 'sakugaforge_render_episode',
      description:
        'Render a saved CinemaProject JSON from episodes/ into full 2D Studio Anime MP4 videos (Dual 9:16 TikTok/Shorts + 16:9 YouTube/Cinema) with Audio-First TTS, Earshot Foley, and thumbnails.',
      inputSchema: {
        type: 'object',
        required: ['filename'],
        properties: {
          filename: { type: 'string', description: 'Script filename inside episodes/' },
          formats: {
            type: 'array',
            items: { type: 'string', enum: ['9:16', '16:9'] },
            description: 'Aspect ratios to render (default ["9:16", "16:9"]).',
          },
          voice: { type: 'string', description: 'Optional Thai voice override.' },
        },
      },
    },
    // ==================== APP-ONLY TOOLS (visible only to embedded MCP App UI) ====================
    {
      name: 'sakugaforge_app_snapshot',
      description: 'Internal app tool: fetch live Studio snapshot.',
      inputSchema: { type: 'object', properties: {} },
      _meta: APP_ONLY_META,
    },
    {
      name: 'sakugaforge_app_get_script',
      description: 'Internal app tool: load full script JSON.',
      inputSchema: {
        type: 'object',
        required: ['filename'],
        properties: { filename: { type: 'string' } },
      },
      _meta: APP_ONLY_META,
    },
    {
      name: 'sakugaforge_app_save_script',
      description: 'Internal app tool: validate and save edited CinemaProject JSON.',
      inputSchema: {
        type: 'object',
        required: ['filename', 'project'],
        properties: {
          filename: { type: 'string' },
          project: { type: 'object' },
        },
      },
      _meta: APP_ONLY_META,
    },
    {
      name: 'sakugaforge_app_audition_line',
      description: 'Internal app tool: synthesize single Thai line and return base64 audio data URL.',
      inputSchema: {
        type: 'object',
        required: ['text'],
        properties: {
          text: { type: 'string' },
          voiceProfile: { type: 'string' },
          voiceEmotionTag: { type: 'string' },
          acousticSpace: { type: 'string' },
        },
      },
      _meta: APP_ONLY_META,
    },
    {
      name: 'sakugaforge_app_start_web_studio',
      description: 'Internal app tool: ensure http://localhost:3456 Web Studio server is running.',
      inputSchema: { type: 'object', properties: {} },
      _meta: APP_ONLY_META,
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: rawArgs } = req.params;
  const args = (rawArgs || {}) as Record<string, unknown>;
  const settings = loadStudioSettings();

  try {
    if (name === 'sakugaforge_open_studio') {
      const snapshot = await buildStudioSnapshot();
      let activeScript: Record<string, unknown> | undefined;
      if (typeof args.scriptFilename === 'string' && args.scriptFilename.trim()) {
        const safe = sanitizeScriptFilename(args.scriptFilename);
        const absPath = path.join(EPISODES_DIR, safe);
        if (fs.existsSync(absPath)) {
          activeScript = {
            filename: safe,
            absPath,
            project: JSON.parse(fs.readFileSync(absPath, 'utf-8')),
          };
        }
      }
      return {
        content: [
          {
            type: 'text',
            text: `เปิด SakugaForge Studio Command Center แล้ว (${snapshot.counts.series} ซีรีส์, ${snapshot.counts.scripts} บท, ${snapshot.counts.episodes} วิดีโอ | Web Studio: ${snapshot.webStudioUrl} [${snapshot.webStudioRunning ? 'online' : 'stopped'}])`,
          },
        ],
        structuredContent: {
          tab: typeof args.tab === 'string' ? args.tab : activeScript ? 'scripts' : 'overview',
          snapshot,
          activeScript,
        },
      };
    }

    if (name === 'sakugaforge_studio_status') {
      const snapshot = await buildStudioSnapshot();
      return {
        content: [{ type: 'text', text: JSON.stringify(snapshot, null, 2) }],
        structuredContent: snapshot,
      };
    }

    if (name === 'sakugaforge_list_series') {
      const series = listSeriesBibles().map((b) => ({
        seriesId: b.seriesId,
        seriesTitle: b.seriesTitle,
        genre: b.genre,
        directorStyle: b.directorStyle,
        nextEpisodeNumber: getNextEpisodeNumber(b),
        cast: b.recurringActors.map((a) => `${a.name} (${a.id})`),
      }));
      return {
        content: [{ type: 'text', text: JSON.stringify(series, null, 2) }],
        structuredContent: { series },
      };
    }

    if (name === 'sakugaforge_get_series') {
      const bible = loadSeriesBible(String(args.seriesId));
      return {
        content: [{ type: 'text', text: JSON.stringify(bible, null, 2) }],
        structuredContent: { bible, nextEpisodeNumber: getNextEpisodeNumber(bible) },
      };
    }

    if (name === 'sakugaforge_forge_series') {
      const result = await forgeSeriesUniverseWithWritersRoom({
        premise: String(args.premise),
        directorStyle: (args.directorStyle as DirectorStyleId) || settings.defaultDirectorStyle,
        secondaryStyle: (args.secondaryStyle as DirectorStyleId) || undefined,
        saveToDisk: true,
      });
      const snapshot = await buildStudioSnapshot();
      return {
        content: [
          {
            type: 'text',
            text: `สร้างคัมภีร์ซีรีส์ใหม่ "${result.bible.seriesTitle}" (${result.bible.seriesId}) บันทึกที่ ${result.savedPath} แล้ว (${result.bible.recurringActors.length} ตัวละคร, ${result.bible.seasonArc?.length || 0} ตอนในซีซั่น 1)`,
          },
        ],
        structuredContent: { tab: 'series', bible: result.bible, savedPath: result.savedPath, snapshot },
      };
    }

    if (name === 'sakugaforge_list_scripts') {
      const scripts = listScriptsMeta();
      return {
        content: [{ type: 'text', text: JSON.stringify(scripts, null, 2) }],
        structuredContent: { scripts },
      };
    }

    if (name === 'sakugaforge_get_script') {
      const safe = sanitizeScriptFilename(String(args.filename));
      const absPath = path.join(EPISODES_DIR, safe);
      if (!fs.existsSync(absPath)) throw new Error(`Script not found: episodes/${safe}`);
      const project = JSON.parse(fs.readFileSync(absPath, 'utf-8'));
      return {
        content: [{ type: 'text', text: JSON.stringify(project, null, 2) }],
        structuredContent: { filename: safe, absPath, project },
      };
    }

    if (name === 'sakugaforge_write_episode') {
      const project = await generateCinemaProjectWithAgents({
        concept: String(args.concept),
        seriesId: args.seriesId ? String(args.seriesId) : undefined,
        episodeNumber: args.episodeNumber ? Number(args.episodeNumber) : undefined,
        directorStyle: (args.directorStyle as DirectorStyleId) || settings.defaultDirectorStyle,
        secondaryStyle: (args.secondaryStyle as DirectorStyleId) || undefined,
        targetPlatform: (args.targetPlatform as TargetPlatform) || 'dual',
        refreshTrendsIfStale: Boolean(args.refreshTrendsIfStale),
        targetSeconds: args.targetSeconds ? Number(args.targetSeconds) : settings.defaultTargetSeconds,
        enableRewritePass: settings.autoRewritePass,
        minScriptScore: settings.minGreenlightScore,
        voice: settings.defaultVoice,
      });

      const filename = args.filename
        ? sanitizeScriptFilename(String(args.filename))
        : sanitizeScriptFilename(
            project.seriesId
              ? `${project.seriesId}-ep${project.episodeNumber || 'new'}.json`
              : `ep-${Date.now().toString().slice(-6)}.json`
          );
      const absPath = path.join(EPISODES_DIR, filename);
      fs.mkdirSync(EPISODES_DIR, { recursive: true });
      fs.writeFileSync(absPath, JSON.stringify(project, null, 2), 'utf-8');

      const snapshot = await buildStudioSnapshot();
      const sc = project.scriptScorecard;
      return {
        content: [
          {
            type: 'text',
            text: `สร้างบท "${project.title}" สำเร็จ! คะแนน Script Doctor: ${sc?.overallScore ?? '?'}/100 (Grade ${sc?.grade ?? '-'}) • ${project.shots.length} ช็อต • บันทึกที่ episodes/${filename}`,
          },
        ],
        structuredContent: {
          tab: 'scripts',
          snapshot,
          activeScript: { filename, absPath, project },
          scorecard: sc,
          title: project.title,
        },
      };
    }

    if (name === 'sakugaforge_audience_pulse') {
      if (args.refresh === true) {
        const refreshed = await refreshAudiencePulse({
          focusNiche: args.focusNiche ? String(args.focusNiche) : undefined,
        });
        const memory = loadAudienceMemory();
        return {
          content: [
            {
              type: 'text',
              text: `อัปเดต Audience Intelligence Pulse สำเร็จ (${refreshed.pulse.sourceMethod} | แหล่งอ้างอิง ${refreshed.pulse.sources.length} | บันทึกที่ ${refreshed.savedPath})`,
            },
          ],
          structuredContent: {
            pulse: refreshed.pulse,
            liveSearchUsed: refreshed.liveSearchUsed,
            savedPath: refreshed.savedPath,
            memoryCount: memory.entries.length,
          },
        };
      }
      const status = loadAudiencePulse();
      const memory = loadAudienceMemory();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ ...status, channelMemoryCount: memory.entries.length, recentMemory: memory.entries.slice(0, 5) }, null, 2),
          },
        ],
        structuredContent: { ...status, memory },
      };
    }

    if (name === 'sakugaforge_log_audience_feedback') {
      const res = recordAudienceFeedback({
        slug: String(args.slug),
        title: String(args.title),
        platform: (args.platform as TargetPlatform) || 'tiktok_9x16',
        views: args.views ? Number(args.views) : 0,
        completionRatePct: args.completionRatePct !== undefined ? Number(args.completionRatePct) : undefined,
        shares: args.shares ? Number(args.shares) : 0,
        saves: args.saves ? Number(args.saves) : 0,
        comments: args.comments ? Number(args.comments) : 0,
        followsGained: args.followsGained ? Number(args.followsGained) : 0,
        hookType: args.hookType ? String(args.hookType) : undefined,
        notesTh: args.notesTh ? String(args.notesTh) : undefined,
      });
      return {
        content: [
          {
            type: 'text',
            text: `บันทึกผลลัพธ์ผู้ชมของ "${res.entry.title}" ลงหน่วยความจำช่องแล้ว (รวม ${res.store.entries.length} ตอน)`,
          },
        ],
        structuredContent: { ok: true, entry: res.entry, totalLogged: res.store.entries.length },
      };
    }

    if (name === 'sakugaforge_audit_visual_staging') {
      const safe = sanitizeScriptFilename(String(args.filename));
      const absPath = path.join(EPISODES_DIR, safe);
      if (!fs.existsSync(absPath)) throw new Error(`Script not found: episodes/${safe}`);
      const project = CinemaProjectSchema.parse(JSON.parse(fs.readFileSync(absPath, 'utf-8')));
      const audit = auditVisualImmersionAndStaging(project);
      return {
        content: [
          {
            type: 'text',
            text: `Visual Immersion Audit "${project.title}": ${audit.visualImmersionScore}/100 (${audit.passedCinematicBar ? 'PASS' : 'NEEDS MORE FULL-BODY/SCENES'}) | ${audit.uniqueSettings} ฉาก | เต็มตัว/กว้าง ${audit.fullBodyOrWideShots}/${audit.totalShots} ช็อต | ยืนพูด ${audit.talkingHeadRatioPct}%`,
          },
        ],
        structuredContent: { filename: safe, title: project.title, audit },
      };
    }

    if (name === 'sakugaforge_audit_script') {
      const safe = sanitizeScriptFilename(String(args.filename));
      const absPath = path.join(EPISODES_DIR, safe);
      if (!fs.existsSync(absPath)) throw new Error(`Script not found: episodes/${safe}`);
      const project = CinemaProjectSchema.parse(JSON.parse(fs.readFileSync(absPath, 'utf-8')));
      const scorecard = await auditExistingCinemaProject(project, {
        directorStyle: (args.directorStyle as DirectorStyleId) || undefined,
      });
      const snapshot = await buildStudioSnapshot();
      return {
        content: [
          {
            type: 'text',
            text: `ผลตรวจบท "${project.title}": ${scorecard.overallScore}/100 (Grade ${scorecard.grade}) — ${scorecard.verdictTh}`,
          },
        ],
        structuredContent: {
          tab: 'overview',
          snapshot,
          scorecard,
          title: project.title,
        },
      };
    }

    if (name === 'sakugaforge_punchup_script') {
      const safe = sanitizeScriptFilename(String(args.filename));
      const absPath = path.join(EPISODES_DIR, safe);
      if (!fs.existsSync(absPath)) throw new Error(`Script not found: episodes/${safe}`);
      const existing = CinemaProjectSchema.parse(JSON.parse(fs.readFileSync(absPath, 'utf-8')));
      const result = await punchUpCinemaProjectEndToEnd(existing, {
        directorStyle: (args.directorStyle as DirectorStyleId) || existing.directorStyle,
        secondaryStyle: (args.secondaryStyle as DirectorStyleId) || undefined,
        minScriptScore: settings.minGreenlightScore,
      });
      if (args.saveBack !== false) {
        fs.writeFileSync(absPath, JSON.stringify(result.project, null, 2), 'utf-8');
      }
      const snapshot = await buildStudioSnapshot();
      return {
        content: [
          {
            type: 'text',
            text: `ผ่าตัดเกลาบท "${result.project.title}" สำเร็จ! คะแนน ${result.beforeScorecard.overallScore} (${result.beforeScorecard.grade}) ➜ ${result.afterScorecard.overallScore} (${result.afterScorecard.grade})`,
          },
        ],
        structuredContent: {
          tab: 'scripts',
          snapshot,
          activeScript: { filename: safe, absPath, project: result.project },
          scorecard: result.afterScorecard,
          title: result.project.title,
        },
      };
    }

    if (name === 'sakugaforge_render_episode') {
      const safe = sanitizeScriptFilename(String(args.filename));
      const absPath = path.join(EPISODES_DIR, safe);
      if (!fs.existsSync(absPath)) throw new Error(`Script not found: episodes/${safe}`);
      const formats =
        Array.isArray(args.formats) && args.formats.length > 0
          ? (args.formats as VideoFormat[])
          : settings.defaultFormats;
      const out = await runCinemaPipeline({
        scriptPath: absPath,
        formats,
        voice: args.voice ? String(args.voice) : settings.defaultVoice,
        fps: settings.defaultFps,
        concurrency: settings.renderConcurrency,
      });
      return {
        content: [
          {
            type: 'text',
            text: `เรนเดอร์ "${out.project.title}" เสร็จสมบูรณ์! โฟลเดอร์ output/${out.slug} (${formats.join(' + ')})`,
          },
        ],
        structuredContent: {
          slug: out.slug,
          title: out.project.title,
          outputs: out.render.outputs,
        },
      };
    }

    // ==================== APP-ONLY HANDLERS ====================
    if (name === 'sakugaforge_app_snapshot') {
      const snapshot = await buildStudioSnapshot();
      return {
        content: [{ type: 'text', text: 'ok' }],
        structuredContent: snapshot,
      };
    }

    if (name === 'sakugaforge_app_get_script') {
      const safe = sanitizeScriptFilename(String(args.filename));
      const absPath = path.join(EPISODES_DIR, safe);
      if (!fs.existsSync(absPath)) throw new Error(`Script not found: ${safe}`);
      const project = JSON.parse(fs.readFileSync(absPath, 'utf-8'));
      return {
        content: [{ type: 'text', text: 'ok' }],
        structuredContent: { filename: safe, absPath, project },
      };
    }

    if (name === 'sakugaforge_app_save_script') {
      const safe = sanitizeScriptFilename(String(args.filename));
      const parsed = CinemaProjectSchema.parse(args.project);
      const absPath = path.join(EPISODES_DIR, safe);
      fs.writeFileSync(absPath, JSON.stringify(parsed, null, 2), 'utf-8');
      return {
        content: [{ type: 'text', text: `Saved episodes/${safe}` }],
        structuredContent: { ok: true, filename: safe },
      };
    }

    if (name === 'sakugaforge_app_audition_line') {
      const res = await auditionCinemaLine({
        text: String(args.text),
        voiceProfile: (args.voiceProfile as VoiceProfile) || 'young_male_tech',
        voiceEmotionTag: (args.voiceEmotionTag as VoiceEmotionTag) || 'calm',
        acousticSpace: (args.acousticSpace as AcousticSpace) || 'office_room',
        defaultVoice: settings.defaultVoice,
      });
      const b64 = fs.readFileSync(res.filePath).toString('base64');
      return {
        content: [{ type: 'text', text: `Synthesized ${res.durationSec.toFixed(1)}s` }],
        structuredContent: {
          ok: true,
          durationSec: res.durationSec,
          cached: res.cached,
          dataUrl: `data:audio/mpeg;base64,${b64}`,
        },
      };
    }

    if (name === 'sakugaforge_app_start_web_studio') {
      const res = await ensureWebStudioStarted();
      return {
        content: [{ type: 'text', text: res.url }],
        structuredContent: { ok: res.running, ...res },
      };
    }

    throw new Error(`Unknown tool: ${name}`);
  } catch (err) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `SakugaForge MCP Error (${name}): ${err instanceof Error ? err.message : String(err)}`,
        },
      ],
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('Fatal SakugaForge MCP server error:', err);
  process.exit(1);
});
