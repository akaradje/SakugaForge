/* SakugaForge Studio Command Center v9.9 : Anti-Slop Crafted Frontend Controller */
const state = {
  theme: 'dark',
  view: 'overview',
  writersTab: 'episode',
  config: null,
  health: null,
  directorStyles: [],
  knowledgeFormats: [],
  selectedKnowledgeFormat: 'anime_edu_mythbuster',
  lastResearchDossier: null,
  lastResearchRawInput: '',
  seriesList: [],
  selectedSeriesId: null,
  seriesSearch: '',
  seriesSubTab: 'overview',
  workingBible: null,
  dirtySeries: false,
  scriptsList: [],
  activeScriptName: null,
  activeProject: null,
  dirtyScript: false,
  showRawJson: false,
  storyboardAspect: '16:9',
  storyboardActFilter: 'all',
  expandedProShots: new Set(),
  episodesList: [],
  selectedEpisode: null,
  galleryAspect: '9:16',
  gallerySafeZone: false,
  gallerySpeed: 1,
  galleryLoop: false,
  gallerySearch: '',
  galleryFormatFilter: 'all',
  assets: { sprites: [], sets: [] },
  assetSearch: '',
  assetSeriesFilter: 'all',
  assetTypeFilter: 'all',
  lightboxAsset: null,
  jobs: [],
  activeSse: null,
  activeJobId: null,
  wrTimerInterval: null,
  wrStartedAt: null,
  cmdItems: [],
  cmdSelectedIdx: 0,
  lastFocusedEl: null,
  tableRead: {
    active: false,
    cancelled: false,
    currentIdx: -1,
    skipNext: null,
  },
};

const VIEW_META = {
  overview: ['ภาพรวมสตูดิโอและคิวงาน', 'ทำงานต่อจากบทล่าสุด สั่งสร้างตอนใหม่ หรือติดตามคิวเรนเดอร์'],
  writers: ['ห้องเขียนบท (Writers’ Room)', 'เลือกสไตล์ผู้กำกับ วางโครงสร้าง 3 องก์ ตรวจคะแนน 8 ด้าน และเกลาบท'],
  knowledge: ['เล่าเรื่องให้ความรู้ (Knowledge Studio)', 'สร้างคลิปสั้นให้ความรู้แบบอนิเมะ 2D พร้อม 5 การ์ดอินโฟกราฟิกเคลื่อนไหว'],
  series: ['คัมภีร์ซีรีส์และตัวละคร', 'จัดการ World Lore จิตวิทยาตัวละคร ทดลองฟังเสียง และผังซีซั่น 5 ตอน'],
  storyboard: ['กองถ่ายและแก้บทช็อต (Storyboard)', 'พรีวิวฉากวาดและสไปรต์จริง แก้บทพูดรายช็อต ฟังเสียงอ่านบท และสั่งเรนเดอร์'],
  gallery: ['โรงฉายและชุดแจกจ่าย', 'พรีวิว 9:16 และ 16:9 ตรวจระยะ Safe-Zone ดาวน์โหลดไฟล์ และคัดลอกชุดโพสต์'],
  system: ['ตั้งค่าระบบและคลังภาพ', 'ตั้งค่าโมเดลภาษา ค่าเริ่มต้นการเรนเดอร์ ตรวจเครื่องยนต์ และตรวจสอบไฟล์ภาพ'],
};

const SCENE_MODE_OPTIONS = [
  'establishing', 'wide_full_body', 'full_body_duel', 'dialogue_staging', 'two_shot',
  'over_the_shoulder', 'reaction_closeup', 'eye_strip_cutin', 'action_walk', 'prop_insert',
  'split_comedy', 'climax_sakuga',
];

const SETTING_OPTIONS = [
  'meeting_room', 'office_night', 'cafe_rain', 'condo_bedroom', 'bangkok_street',
  'corridor_door', 'thai_night_market', 'daylight_studio', 'skytrain_interior',
  'convenience_store', 'school_rooftop', 'high_tech_lab', 'war_room', 'rooftop_rain',
  'server_vault', 'cyber_alley', 'sunset_bridge', 'void_interrogation',
];

const EMOTION_OPTIONS = ['deadpan', 'calm', 'sarcastic', 'tense', 'panicked', 'shouting', 'whisper'];

const VOICE_PROFILE_OPTIONS = [
  'young_male_tech', 'pro_female_expert', 'mature_narrator',
  'playful_ai', 'energetic_teen', 'doc_narrator',
];

const CAMERA_MOVE_OPTIONS = [
  'static_hold', 'slow_push_in', 'pull_back_reveal', 'whip_pan',
  'pan_left', 'pan_right', 'tilt_down', 'tilt_up', 'handheld_stalk', 'crash_zoom',
];

const COLOR_GRADE_OPTIONS = [
  'pop_satire', 'office_fluorescent', 'warm_cafe', 'sunset_nostalgia',
  'cyber_teal_orange', 'cold_thriller', 'warm_hope', 'crimson_alert',
];

const TIME_OF_DAY_OPTIONS = ['day', 'sunset', 'night', 'late_night'];
const WEATHER_OPTIONS = ['clear', 'rain_light', 'rain_heavy', 'wind_leaves', 'dust_shafts', 'steam_cozy'];
const SAKUGA_FX_OPTIONS = [
  'none', 'speed_lines', 'impact_flash_bw', 'dramatic_letterbox_squeeze',
  'comic_freeze_tint', 'heartbeat_vignette',
];
const TRANSITION_IN_OPTIONS = [
  'hard_cut', 'whip_pan', 'flash_impact', 'shutter_wipe',
  'dissolve', 'iris_in', 'freeze_record_scratch',
];
const ACOUSTIC_SPACE_OPTIONS = [
  'office_room', 'cafe_warm', 'street_outdoor', 'studio_clean',
  'tunnel_echo', 'phone_speaker', 'inner_monologue',
];
const AUDIO_TRANSITION_OPTIONS = ['hard_cut', 'j_cut', 'l_cut'];
const BGM_INTENSITY_OPTIONS = ['auto', 'act1', 'act2', 'act3', 'silence_drop'];
const SFX_STINGER_OPTIONS = [
  'none', 'sub_drop', 'riser_whoosh', 'heartbeat', 'glitch_hit',
  'pop', 'whoosh_hit', 'tick', 'alert', 'ding', 'fail', 'success',
];

const SETTING_BACKDROPS = {
  meeting_room: '#1C222B',
  office_night: '#141722',
  cafe_rain: '#241B16',
  condo_bedroom: '#1B1A26',
  bangkok_street: '#1D1826',
  corridor_door: '#1B191C',
  war_room: '#132026',
  rooftop_rain: '#15202B',
  server_vault: '#101F24',
  cyber_alley: '#1E1629',
  sunset_bridge: '#2B1A16',
  void_interrogation: '#141416',
  thai_night_market: '#261510',
  daylight_studio: '#342F25',
  skytrain_interior: '#222638',
  convenience_store: '#192634',
  school_rooftop: '#1C3042',
  high_tech_lab: '#102430',
};

const KNOWLEDGE_INSERT_TYPES = new Set([
  'myth_vs_fact',
  'stat_explosion',
  'metaphor_diagram',
  'timeline_zoom',
  'aha_takeaway',
]);

const KNOWLEDGE_VISUAL_LABELS = {
  myth_vs_fact: 'Myth vs Fact',
  stat_explosion: 'Stat Explosion',
  metaphor_diagram: 'Metaphor Diagram',
  timeline_zoom: 'Timeline Zoom',
  aha_takeaway: 'Aha! Save Card',
  phone_chat: 'Phone Chat',
};

const PILLAR_DEFS = [
  ['hookPower', '1. เปิดฉาก 0 ถึง 2.5 วิ', 'Hook'],
  ['causalityTightness', '2. เหตุผล But / Therefore', 'Logic'],
  ['characterDepth', '3. จิตวิทยาตัวละคร', 'Depth'],
  ['subtextShowDontTell', '4. Show Don’t Tell', 'Subtext'],
  ['emotionalPacingAndWhiplash', '5. จังหวะอารมณ์', 'Pacing'],
  ['dialogueCraftThai', '6. ภาษาพูดไทย', 'Thai Craft'],
  ['cliffhangerZeigarnik', '7. จบค้าง Zeigarnik', 'Cliffhanger'],
  ['viralShareAndFandom', '8. ศักยภาพแชร์และแฟนด้อม', 'Viral'],
  ['visualSceneImmersion', '9. ฉากจริงและการจัดวางเต็มตัว', 'Full-Scene'],
  ['audienceTrendRetentionFit', '10. จังหวะรั้งคนดูและเทรนด์ล่าสุด', 'Trend Fit'],
];

const $ = (id) => document.getElementById(id);

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripLeadingEmoji(str) {
  return String(str ?? '').replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '').trim();
}

function toast(message, type = 'info') {
  const stack = $('toastStack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3600);
}

async function copyText(text, label = 'ข้อความ') {
  try {
    await navigator.clipboard.writeText(text);
    toast(`คัดลอก ${label} ลงคลิปบอร์ดแล้ว`, 'ok');
  } catch {
    toast('คัดลอกไม่สำเร็จ เบราว์เซอร์ไม่อนุญาต Clipboard', 'warn');
  }
}

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

function gradeTierClass(grade) {
  const g = String(grade || '').toUpperCase();
  if (g.startsWith('S')) return 's';
  if (g.startsWith('A')) return 'a';
  if (g.startsWith('B') || g.startsWith('C')) return 'b';
  return 'none';
}

function estimateShotSeconds(shot) {
  const dlg = (shot?.audio?.dialogueTh || '').trim();
  const silence = Number(shot?.audio?.hardSilenceDropSec || 0);
  if (!dlg) return Math.max(2.0, 2.2 + silence);
  return Math.max(2.2, Math.round((dlg.length / 11.5 + 0.85 + silence) * 10) / 10);
}

function setScriptDirty(flag) {
  state.dirtyScript = flag;
  $('sbUnsavedBadge')?.classList.toggle('hidden', !flag);
}

/* ==================== DUAL THEME: DARKROOM & ANIMATION LIGHT-TABLE ==================== */
function applyTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  const btn = $('themeToggleBtn');
  if (btn) {
    btn.textContent = state.theme === 'dark' ? 'โหมดโต๊ะไฟ' : 'โหมดห้องมืด';
    btn.setAttribute('aria-pressed', state.theme === 'light' ? 'true' : 'false');
  }
  try {
    localStorage.setItem('sf_theme', state.theme);
  } catch {
    // ignore storage errors
  }
}

function toggleTheme() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

/* ==================== NAVIGATION & SIDEBAR ==================== */
function closeMobileNav(restoreFocus = false) {
  const shell = $('appShell');
  const wasOpen = shell?.classList.contains('mobile-nav-open');
  shell?.classList.remove('mobile-nav-open');
  $('mobileMenuBtn')?.setAttribute('aria-expanded', 'false');
  if (restoreFocus && wasOpen) {
    $('mobileMenuBtn')?.focus();
  }
}

function switchView(viewName) {
  state.view = viewName;
  closeMobileNav(false);
  document.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('hidden', sec.id !== `view-${viewName}`);
  });
  const [heading, sub] = VIEW_META[viewName] || ['SakugaForge Studio', ''];
  $('viewHeading').textContent = heading;
  $('viewSubheading').textContent = sub;

  if (viewName === 'overview') {
    loadJobs();
    renderOverviewResume();
  }
  if (viewName === 'knowledge') {
    renderKnowledgeFormatCards();
    renderKnowledgeLibraryDossier();
  }
  if (viewName === 'series') renderSeriesMaster();
  if (viewName === 'storyboard') {
    if (!state.activeProject && state.scriptsList.length > 0) {
      loadScriptIntoStoryboard(state.scriptsList[0].filename);
    }
  }
  if (viewName === 'gallery') renderGalleryGrid();
  if (viewName === 'system') {
    loadHealth();
    loadAssets();
  }
}

function switchWritersTab(tab) {
  state.writersTab = tab;
  document.querySelectorAll('.subtab-btn').forEach((b) => {
    const active = b.dataset.wtab === tab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('.wtab-pane').forEach((p) => {
    p.classList.toggle('hidden', p.id !== `wtab-${tab}`);
  });
}

function toggleSidebarCollapse() {
  const shell = $('appShell');
  const collapsed = shell.classList.toggle('sidebar-collapsed');
  $('sidebarCollapseBtn')?.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  try {
    localStorage.setItem('sf_sidebar_collapsed', collapsed ? '1' : '0');
  } catch {
    // ignore
  }
}

/* ==================== BOOT & DATA LOADERS ==================== */
async function bootstrap() {
  try {
    const savedTheme = localStorage.getItem('sf_theme');
    applyTheme(savedTheme === 'light' ? 'light' : 'dark');
    if (localStorage.getItem('sf_sidebar_collapsed') === '1') {
      $('appShell')?.classList.add('sidebar-collapsed');
      $('sidebarCollapseBtn')?.setAttribute('aria-expanded', 'false');
    }
  } catch {
    applyTheme('dark');
  }

  try {
    const cfg = await apiJson('/api/config');
    state.config = cfg;
    state.directorStyles = cfg.directorStyles || [];
    state.knowledgeFormats =
      cfg.knowledgeFormats ||
      state.directorStyles.filter((s) => s.category === 'knowledge');

    populateSelectsFromConfig(cfg);
    renderDirectorDnaCards();
    renderDirectorDnaInspector();
    renderKnowledgeFormatCards();
    populateSettingsForm(cfg.settings);

    await Promise.all([
      loadHealth(),
      loadAntigravityBridge(),
      loadSeries(),
      loadScripts(),
      loadEpisodes(),
      loadJobs(),
      loadAssets(),
    ]);
    renderOverviewResume();
    renderKnowledgeLibraryDossier();
  } catch (err) {
    toast(`โหลดข้อมูลเริ่มต้นไม่สำเร็จ: ${err.message}`, 'err');
  }
}

function populateSelectsFromConfig(cfg) {
  const voiceHtml = (cfg.voices || [])
    .map((v) => `<option value="${esc(v.id)}">${esc(stripLeadingEmoji(v.label))}</option>`)
    .join('');
  $('sbRenderVoice').innerHTML = voiceHtml;
  $('setDefaultVoice').innerHTML = voiceHtml;

  const stylePrimaryHtml = state.directorStyles
    .map((s) => `<option value="${esc(s.id)}">${esc(stripLeadingEmoji(s.nameTh))}</option>`)
    .join('');
  const styleSecondaryHtml =
    '<option value="">ไม่ผสม (ใช้สไตล์หลัก 100%)</option>' + stylePrimaryHtml;

  $('wrPrimaryStyle').innerHTML = stylePrimaryHtml;
  $('wrSecondaryStyle').innerHTML = styleSecondaryHtml;
  if ($('knSecondaryStyle')) $('knSecondaryStyle').innerHTML = styleSecondaryHtml;
  $('setDefaultDirectorStyle').innerHTML = stylePrimaryHtml;
  $('setDefaultSecondaryStyle').innerHTML = styleSecondaryHtml;
  $('wrStyleCountPill').textContent = `${state.directorStyles.length} Playbooks`;

  if (cfg.settings?.defaultDirectorStyle) {
    $('wrPrimaryStyle').value = cfg.settings.defaultDirectorStyle;
  }
  if (cfg.settings?.defaultSecondaryStyle) {
    $('wrSecondaryStyle').value = cfg.settings.defaultSecondaryStyle;
  }
  if (cfg.settings?.defaultVoice) {
    $('sbRenderVoice').value = cfg.settings.defaultVoice;
  }
  if (cfg.settings?.defaultFps) {
    $('sbRenderFps').value = String(cfg.settings.defaultFps);
  }
  if (Array.isArray(cfg.settings?.defaultFormats)) {
    const fmts = cfg.settings.defaultFormats;
    $('sbRenderFormats').value = fmts.length >= 2 ? 'both' : fmts[0] || 'both';
  }
}

function renderDirectorDnaCards() {
  const selectedId = $('wrPrimaryStyle').value || 'hybrid_viral_auteur';
  $('directorStyleCards').innerHTML = state.directorStyles
    .map(
      (s) => `
      <button type="button" class="dna-card ${s.id === selectedId ? 'selected' : ''}" data-dna="${esc(s.id)}" aria-pressed="${s.id === selectedId ? 'true' : 'false'}">
        <div class="dna-title">${esc(stripLeadingEmoji(s.nameTh))}</div>
        <div class="dna-sub">${esc((s.inspirations || []).slice(0, 3).join(' / '))}</div>
      </button>
    `
    )
    .join('');

  $('directorStyleCards').querySelectorAll('.dna-card').forEach((card) => {
    card.addEventListener('click', () => {
      $('wrPrimaryStyle').value = card.dataset.dna;
      renderDirectorDnaCards();
      renderDirectorDnaInspector();
    });
  });
}

function renderDirectorDnaInspector() {
  const box = $('dnaInspectorBox');
  if (!box || !state.directorStyles.length) return;
  const primary = state.directorStyles.find((s) => s.id === $('wrPrimaryStyle').value) || state.directorStyles[0];
  const secondary = state.directorStyles.find((s) => s.id === $('wrSecondaryStyle').value);
  if (!primary) return;

  box.innerHTML = `
    <div class="dna-inspector-head">
      <span class="dna-inspector-title">${esc(primary.nameEn || stripLeadingEmoji(primary.nameTh))}${secondary ? ` + ${esc(secondary.nameEn || stripLeadingEmoji(secondary.nameTh))}` : ''}</span>
      <div class="btn-row" style="gap:5px;">
        <span class="tag mono">${esc(primary.recommendedGenre || 'drama')}</span>
        <span class="tag mono">${esc(primary.recommendedColorPreset || 'pop_satire')}</span>
      </div>
    </div>
    <p><strong>เหมาะสำหรับ:</strong> ${esc(primary.bestForTh || '')}</p>
    ${secondary ? `<p style="margin-top:4px;color:var(--accent-text);"><strong>สไตล์เสริมที่ผสม:</strong> ${esc(secondary.bestForTh || stripLeadingEmoji(secondary.nameTh))}</p>` : ''}
  `;
}

async function loadHealth() {
  try {
    const h = await apiJson('/api/system/health');
    state.health = h;

    $('kpiSeries').textContent = h.counts.seriesBibles;
    if (!state.scriptsList.length) {
      $('kpiScripts').textContent = h.counts.savedScripts;
      $('navScriptsBadge').textContent = h.counts.savedScripts;
    }
    $('kpiEpisodes').textContent = h.counts.renderedEpisodes;
    $('kpiOutputSize').textContent = `วิดีโอ (${h.counts.outputTotalMB} MB)`;
    $('kpiAssets').textContent = h.counts.paintedSprites + h.counts.paintedSets;
    $('kpiAssetsSub').textContent = `${h.counts.paintedSprites} สไปรต์, ${h.counts.paintedSets} ฉากวาด`;

    $('navSeriesBadge').textContent = h.counts.seriesBibles;
    $('navEpisodesBadge').textContent = h.counts.renderedEpisodes;

    const runBadge = $('navRunningBadge');
    runBadge.textContent = h.counts.runningJobs;
    runBadge.classList.toggle('hidden', h.counts.runningJobs === 0);
    runBadge.classList.toggle('running', h.counts.runningJobs > 0);

    $('sidebarLlmStatus').innerHTML = `
      <span class="dot ${h.llm.hasApiKey ? 'dot-ok' : 'dot-warn'}" aria-hidden="true"></span>
      <span class="sys-mini-text">${esc(h.llm.provider)} / ${esc(h.llm.model)}</span>
    `;

    $('overviewHealthTime').textContent = `ตรวจล่าสุด ${new Date().toLocaleTimeString('th-TH')}`;

    const chips = [
      {
        ok: h.llm.hasApiKey,
        label: `LLM: ${h.llm.provider}/${h.llm.model} (${h.llm.hasApiKey ? 'พร้อมใช้' : 'ยังไม่ตั้ง Key'})`,
      },
      { ok: h.runtime.ffmpegOk, label: `FFmpeg: ${h.runtime.ffmpegOk ? 'พร้อมใช้' : 'ไม่พบ'}` },
      { ok: h.runtime.pythonOk, label: `Python ${h.runtime.pythonVersion}` },
      { ok: h.runtime.edgeTtsOk, label: `Edge-TTS: ${h.runtime.edgeTtsOk ? 'พร้อมใช้' : 'ยังไม่ติดตั้ง'}` },
      { ok: h.runtime.earshotOk, label: `Earshot Foley: ${h.runtime.earshotOk ? 'พร้อมใช้' : 'Fallback'}` },
    ];

    $('overviewHealthStrip').innerHTML = chips
      .map(
        (c) => `<div class="health-chip ${c.ok ? 'ok' : 'warn'}"><span class="dot ${c.ok ? 'dot-ok' : 'dot-warn'}" aria-hidden="true"></span>${esc(c.label)}</div>`
      )
      .join('');

    $('sysHealthDetail').innerHTML = `
      <div class="kv-grid">
        <strong>Node.js Runtime:</strong><div><code>${esc(h.runtime.nodeVersion)}</code></div>
        <strong>LLM Provider:</strong><div><code>${esc(h.llm.provider)}</code> / Model: <code>${esc(h.llm.model)}</code></div>
        <strong>Fallback Models:</strong><div><code>${esc(h.llm.fallbackModels || '-')}</code></div>
        <strong>Max Output Tokens:</strong><div><code>${esc(h.llm.maxTokens)}</code> tokens</div>
        <strong>API Key ใน .env:</strong><div>${h.llm.hasApiKey ? '<span class="tag tag-ok">ตั้งค่าแล้ว (ซ่อนคีย์)</span>' : '<span class="tag tag-warn">ยังไม่พบใน .env</span>'}</div>
        <strong>FFmpeg Static:</strong><div>${h.runtime.ffmpegOk ? '<span class="tag tag-ok">พร้อมใช้งาน</span>' : '<span class="tag tag-err">ไม่พบ</span>'}</div>
        <strong>Python / Audio:</strong><div>${h.runtime.pythonOk ? `Python ${esc(h.runtime.pythonVersion)}` : 'ไม่พบ'} | Edge-TTS: ${h.runtime.edgeTtsOk ? 'พร้อม' : 'ไม่พบ'} | Earshot: ${h.runtime.earshotOk ? 'พร้อม' : 'Fallback'}</div>
        <strong>คลังงานปัจจุบัน:</strong><div>${h.counts.seriesBibles} ซีรีส์, ${h.counts.savedScripts} บท, ${h.counts.renderedEpisodes} วิดีโอ (${h.counts.outputTotalMB} MB)</div>
        <strong>แคชเสียง Audition:</strong><div><code>${h.counts.auditionCacheFiles ?? 0}</code> ไฟล์ (${h.counts.auditionCacheMB ?? 0} MB)</div>
      </div>
    `;
  } catch (err) {
    $('sysHealthDetail').innerHTML = `<div class="empty-state"><h4>ตรวจระบบไม่สำเร็จ</h4><p>${esc(err.message)}</p></div>`;
  }
}

function renderOverviewResume() {
  const scEl = $('overviewRecentScripts');
  const epEl = $('overviewRecentEpisodes');
  if (scEl) {
    const topScripts = state.scriptsList.slice(0, 5);
    if (!topScripts.length) {
      scEl.innerHTML = `
        <div class="empty-state" style="padding:18px;">
          <h4>ยังไม่มีไฟล์บทใน episodes/</h4>
          <p>เริ่มจากปุ่มเขียนบทดราม่าใหม่หรือสร้างคลิปให้ความรู้ด้านบน</p>
        </div>
      `;
    } else {
      scEl.innerHTML = topScripts
        .map((s) => {
          const gCls = gradeTierClass(s.grade);
          const gTxt = s.grade ? `${s.grade} ${s.score}` : `${s.shotsCount}C`;
          return `
            <button type="button" class="resume-row" data-open-script="${esc(s.filename)}">
              <span class="grade-chip ${gCls}">${esc(gTxt)}</span>
              <div class="resume-info">
                <div class="resume-title">${esc(s.title)}</div>
                <div class="resume-meta">${esc(s.filename)} | ${s.shotsCount} ช็อต${s.knowledgeDomain ? ` | ${esc(s.knowledgeDomain)}` : s.seriesId ? ` | ${esc(s.seriesId)}` : ''}</div>
              </div>
              <div class="btn-row" style="gap:6px;flex-shrink:0;">
                ${s.isKnowledge ? '<span class="tag tag-ok">Knowledge</span>' : ''}
                <span class="tag">เปิดแก้ไข</span>
              </div>
            </button>
          `;
        })
        .join('');
      scEl.querySelectorAll('[data-open-script]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await loadScriptIntoStoryboard(btn.dataset.openScript);
          switchView('storyboard');
        });
      });
    }
  }

  if (epEl) {
    const topEps = state.episodesList.slice(0, 4);
    if (!topEps.length) {
      epEl.innerHTML = `
        <div class="empty-state" style="padding:18px;">
          <h4>ยังไม่มีวิดีโอใน output/</h4>
          <p>เปิดบทในกองถ่ายแล้วกดเรนเดอร์เพื่อสร้างวิดีโอ 9:16 และ 16:9</p>
        </div>
      `;
    } else {
      epEl.innerHTML = topEps
        .map((ep) => {
          const fmtLabel = ep.video9x16Url && ep.video16x9Url ? '9:16 + 16:9' : ep.format;
          return `
            <button type="button" class="resume-row" data-open-ep="${esc(ep.slug)}">
              ${ep.thumbnailUrl ? `<img class="resume-thumb" src="${esc(ep.thumbnailUrl)}" width="72" height="44" alt="" />` : `<div class="resume-thumb" aria-hidden="true"></div>`}
              <div class="resume-info">
                <div class="resume-title">${esc(ep.title)}</div>
                <div class="resume-meta">${esc(fmtLabel)} | ${ep.durationSeconds || '?'}s | ${ep.sizeMB} MB</div>
              </div>
              <span class="tag">เปิดดู</span>
            </button>
          `;
        })
        .join('');
      epEl.querySelectorAll('[data-open-ep]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ep = state.episodesList.find((x) => x.slug === btn.dataset.openEp);
          if (ep) {
            selectGalleryEpisode(ep);
            switchView('gallery');
          }
        });
      });
    }
  }
}

async function loadSeries() {
  const data = await apiJson('/api/series');
  state.seriesList = data.series || [];
  $('navSeriesBadge').textContent = state.seriesList.length;

  const opts =
    '<option value="">ตอนเดี่ยวอิสระ (Standalone)</option>' +
    state.seriesList
      .map(
        (b) =>
          `<option value="${esc(b.seriesId)}">${esc(b.seriesTitle)} (ตอนถัดไป: EP.${b.nextEpisodeNumber})</option>`
      )
      .join('');
  $('wrSeriesSelect').innerHTML = opts;
  if ($('knSeriesSelect')) {
    $('knSeriesSelect').innerHTML =
      '<option value="">สร้างตัวละครใหม่ให้เข้ากับหัวข้อนี้</option>' +
      state.seriesList
        .map((b) => `<option value="${esc(b.seriesId)}">ใช้ตัวละครจาก: ${esc(b.seriesTitle)}</option>`)
        .join('');
  }

  if (!state.selectedSeriesId || !state.seriesList.some((b) => b.seriesId === state.selectedSeriesId)) {
    state.selectedSeriesId = state.seriesList[0]?.seriesId || null;
  }
  const active = state.seriesList.find((b) => b.seriesId === state.selectedSeriesId) || null;
  state.workingBible = active ? structuredClone(active) : null;
  state.dirtySeries = false;
  renderSeriesMaster();
}

async function loadScripts() {
  const data = await apiJson('/api/scripts');
  state.scriptsList = data.scripts || [];
  $('navScriptsBadge').textContent = state.scriptsList.length;
  $('kpiScripts').textContent = state.scriptsList.length;
  const knCount = state.scriptsList.filter((s) => s.isKnowledge).length;
  if ($('navKnowledgeBadge')) {
    $('navKnowledgeBadge').textContent = String(knCount);
  }

  const sbOpts = state.scriptsList
    .map((s) => {
      const scoreTag = s.score !== null ? ` [${s.score}/100 ${s.grade || ''}]` : '';
      const knTag = s.isKnowledge ? '[ความรู้] ' : '';
      return `<option value="${esc(s.filename)}">${knTag}${esc(s.title)}${scoreTag} (${s.shotsCount} ช็อต)</option>`;
    })
    .join('');
  $('sbScriptSelect').innerHTML = sbOpts || '<option value="">ยังไม่มีไฟล์บทใน episodes/</option>';
  $('wrAuditScriptSelect').innerHTML =
    '<option value="">เลือกไฟล์บทจาก episodes/ หรือวาง JSON ด้านล่าง</option>' + sbOpts;

  if (state.activeScriptName && state.scriptsList.some((s) => s.filename === state.activeScriptName)) {
    $('sbScriptSelect').value = state.activeScriptName;
  }
  renderOverviewResume();
}

async function loadEpisodes() {
  const data = await apiJson('/api/episodes');
  state.episodesList = data.episodes || [];
  $('navEpisodesBadge').textContent = state.episodesList.length;
  renderGalleryGrid();
  renderOverviewResume();
  if (!state.selectedEpisode && state.episodesList.length > 0) {
    selectGalleryEpisode(state.episodesList[0]);
  } else if (state.selectedEpisode) {
    const refreshed = state.episodesList.find((e) => e.slug === state.selectedEpisode.slug);
    if (refreshed) state.selectedEpisode = refreshed;
  }
}

async function loadAssets() {
  try {
    const data = await apiJson('/api/assets');
    state.assets = data;
    populateAssetSeriesFilter();
    renderAssetsGallery();
  } catch (err) {
    $('sysAssetsGallery').innerHTML = `<div class="empty-state"><h4>โหลดคลังภาพไม่สำเร็จ</h4><p>${esc(err.message)}</p></div>`;
  }
}

async function loadJobs() {
  try {
    const data = await apiJson('/api/jobs');
    state.jobs = data.jobs || [];
    renderJobsList();
    const running = state.jobs.find((j) => j.status === 'running');
    if (running) {
      showLiveJobPill(running);
      if (state.activeJobId !== running.id) {
        attachJobStream(running.id);
      }
    } else {
      $('liveJobPill').classList.add('hidden');
    }
  } catch (err) {
    $('jobsList').innerHTML = `<div class="empty-state"><h4>โหลดคิวงานไม่สำเร็จ</h4><p>${esc(err.message)}</p></div>`;
  }
}

/* ==================== UNIFIED SSE JOB STREAMING ==================== */
function showLiveJobPill(job) {
  const pill = $('liveJobPill');
  if (job.status === 'running') {
    pill.classList.remove('hidden');
    $('liveJobPillText').textContent = job.title;
    $('liveJobPillPct').textContent = `${job.progress}%`;
  } else {
    pill.classList.add('hidden');
  }
}

function startWrElapsedTimer(createdAtIso) {
  stopWrElapsedTimer();
  state.wrStartedAt = createdAtIso ? new Date(createdAtIso).getTime() : Date.now();
  const update = () => {
    const secs = Math.max(0, Math.floor((Date.now() - state.wrStartedAt) / 1000));
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    if ($('wrLiveElapsed')) $('wrLiveElapsed').textContent = `${mm}:${ss}`;
    if ($('knLiveElapsed')) $('knLiveElapsed').textContent = `${mm}:${ss}`;
  };
  update();
  state.wrTimerInterval = setInterval(update, 1000);
}

function stopWrElapsedTimer() {
  if (state.wrTimerInterval) {
    clearInterval(state.wrTimerInterval);
    state.wrTimerInterval = null;
  }
}

function attachJobStream(jobId, onComplete) {
  if (state.activeSse) state.activeSse.close();
  state.activeJobId = jobId;
  const es = new EventSource(`/api/jobs/${encodeURIComponent(jobId)}/events`);
  state.activeSse = es;

  es.onmessage = async (ev) => {
    const job = JSON.parse(ev.data);
    const idx = state.jobs.findIndex((j) => j.id === job.id);
    if (idx >= 0) state.jobs[idx] = job;
    else state.jobs.unshift(job);

    showLiveJobPill(job);
    renderJobsList();

    if (job.kind === 'writers_knowledge') {
      if (job.status === 'running' && !state.wrTimerInterval) startWrElapsedTimer(job.createdAt);
      renderKnowledgeLiveProgress(job);
    } else if (job.kind.startsWith('writers_')) {
      if (job.status === 'running' && !state.wrTimerInterval) startWrElapsedTimer(job.createdAt);
      renderWritersLiveProgress(job);
    }

    if (job.status === 'done') {
      es.close();
      state.activeSse = null;
      stopWrElapsedTimer();
      toast(`งานเสร็จสมบูรณ์: ${job.title}`, 'ok');
      await Promise.all([loadHealth(), loadSeries(), loadScripts(), loadEpisodes()]);

      if (job.kind === 'writers_knowledge' && job.result?.project) {
        renderKnowledgeDossier(job.result);
      } else if (job.kind === 'writers_episode' && job.result?.project) {
        renderEpisodeDossier(job.result);
      } else if (job.kind === 'writers_series' && job.result?.bible) {
        renderSeriesDossier(job.result);
      } else if (job.kind === 'writers_punchup' && job.result?.project) {
        renderPunchUpDossier(job.result);
        if (state.activeScriptName && job.result.savedFilename === state.activeScriptName) {
          state.activeProject = job.result.project;
          setScriptDirty(false);
          renderStoryboardEditor();
        }
      } else if (job.kind === 'cinema_render' && job.result?.slug) {
        const match = state.episodesList.find((e) => e.slug === job.result.slug);
        if (match) {
          selectGalleryEpisode(match);
          switchView('gallery');
        }
      }
      if (onComplete) onComplete(job);
    } else if (job.status === 'error') {
      es.close();
      state.activeSse = null;
      stopWrElapsedTimer();
      toast(`เกิดข้อผิดพลาด: ${job.error || job.message}`, 'err');
      loadHealth();
    }
  };
}

function renderJobsList() {
  const el = $('jobsList');
  if (!state.jobs.length) {
    el.innerHTML = `
      <div class="empty-state" style="padding:18px;">
        <h4>ยังไม่มีงานในคิว</h4>
        <p>งานสร้างบทหรือเรนเดอร์ที่สั่งรันจะแสดงความคืบหน้าสดที่นี่</p>
      </div>
    `;
    return;
  }

  el.innerHTML = state.jobs
    .map((j) => {
      const badgeCls =
        j.status === 'done' ? 'tag-ok' : j.status === 'error' ? 'tag-err' : 'tag-warn';
      const badgeTxt =
        j.status === 'done' ? 'สำเร็จ' : j.status === 'error' ? 'ผิดพลาด' : `${j.progress}% กำลังทำ`;
      const lastLogs = (j.logs || [])
        .slice(-4)
        .map((l) => `<div>[${esc(l.time)}] ${esc(l.message)}</div>`)
        .join('');

      let openResultBtn = '';
      if (j.status === 'done' && j.result) {
        if (j.result.savedFilename) {
          openResultBtn = `<button type="button" class="btn-accent btn-xs" data-job-open-script="${esc(j.result.savedFilename)}">เปิดบท</button>`;
        } else if (j.result.bible?.seriesId) {
          openResultBtn = `<button type="button" class="btn-accent btn-xs" data-job-open-series="${esc(j.result.bible.seriesId)}">เปิดซีรีส์</button>`;
        } else if (j.result.slug) {
          openResultBtn = `<button type="button" class="btn-green btn-xs" data-job-open-ep="${esc(j.result.slug)}">ดูวิดีโอ</button>`;
        }
      }

      return `
        <div class="job-card ${j.status === 'running' ? 'running' : ''}">
          <div class="job-head">
            <div class="job-title">${esc(j.title)}</div>
            <div class="btn-row">
              ${openResultBtn}
              <span class="tag ${badgeCls}">${badgeTxt}</span>
              ${j.status !== 'running' ? `<button type="button" class="btn-ghost btn-xs" data-del-job="${esc(j.id)}" aria-label="ลบงานนี้">ลบ</button>` : ''}
            </div>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${j.progress}%"></div></div>
          <div class="job-meta">${esc(j.message)}</div>
          ${lastLogs ? `<div class="terminal-log" style="margin-top:8px;max-height:92px;">${lastLogs}</div>` : ''}
        </div>
      `;
    })
    .join('');

  el.querySelectorAll('[data-del-job]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await apiJson(`/api/jobs/${encodeURIComponent(btn.dataset.delJob)}`, { method: 'DELETE' });
      loadJobs();
    });
  });

  el.querySelectorAll('[data-job-open-script]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await loadScriptIntoStoryboard(btn.dataset.jobOpenScript);
      switchView('storyboard');
    });
  });

  el.querySelectorAll('[data-job-open-series]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectSeriesById(btn.dataset.jobOpenSeries);
      switchView('series');
    });
  });

  el.querySelectorAll('[data-job-open-ep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ep = state.episodesList.find((x) => x.slug === btn.dataset.jobOpenEp);
      if (ep) {
        selectGalleryEpisode(ep);
        switchView('gallery');
      }
    });
  });
}

function renderWritersLiveProgress(job) {
  $('wrLiveBox').classList.remove('hidden');
  $('wrLiveTitle').textContent =
    job.status === 'done'
      ? `เสร็จสมบูรณ์: ${job.title}`
      : job.status === 'error'
        ? `ผิดพลาด: ${job.title}`
        : job.title;
  $('wrLivePct').textContent = `${job.progress}%`;
  $('wrProgressFill').style.width = `${job.progress}%`;
  $('wrLiveMsg').textContent = job.message;
  $('wrLiveLog').innerHTML = (job.logs || [])
    .map((l) => `<div>[${esc(l.time)}] (${l.progress}%) ${esc(l.message)}</div>`)
    .join('');
  $('wrLiveLog').scrollTop = $('wrLiveLog').scrollHeight;

  document.querySelectorAll('.st-node[data-st]').forEach((n) => {
    const num = Number(n.dataset.st);
    n.classList.remove('active', 'done');
    if (job.status === 'done' || num < job.stepNumber) n.classList.add('done');
    else if (num === job.stepNumber) n.classList.add('active');
  });
}

/* ==================== 8-PILLAR SVG RADAR & SCORECARD (THEME-AWARE) ==================== */
function buildScorecardRadarSvg(sc) {
  const cx = 170;
  const cy = 132;
  const maxR = 78;
  const n = PILLAR_DEFS.length;

  const pt = (idx, pct) => {
    const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  };

  const rings = [25, 50, 75, 100]
    .map((pct) => {
      const pts = Array.from({ length: n }, (_, i) => pt(i, pct).map((v) => v.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="var(--border)" stroke-width="1" />`;
    })
    .join('');

  const greenlightPts = Array.from({ length: n }, (_, i) => pt(i, 85).map((v) => v.toFixed(1)).join(',')).join(' ');
  const axes = Array.from({ length: n }, (_, i) => {
    const [x, y] = pt(i, 100);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="1" />`;
  }).join('');

  const dataPoints = PILLAR_DEFS.map(([key], i) => {
    const score = Number(sc?.pillars?.[key]?.score ?? 0);
    return { score, coords: pt(i, score) };
  });
  const polyPts = dataPoints.map((d) => d.coords.map((v) => v.toFixed(1)).join(',')).join(' ');

  const dotsAndLabels = PILLAR_DEFS.map(([key, , shortLabel], i) => {
    const score = Number(sc?.pillars?.[key]?.score ?? 0);
    const [dx, dy] = dataPoints[i].coords;
    const [lx, ly] = pt(i, 124);
    const anchor = Math.abs(lx - cx) < 10 ? 'middle' : lx > cx ? 'start' : 'end';
    const dotColor = score >= 85 ? 'var(--ok-text)' : score >= 75 ? 'var(--warn-text)' : 'var(--err-text)';
    return `
      <circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="4" fill="${dotColor}" stroke="var(--bg-recessed)" stroke-width="1.5">
        <title>${esc(shortLabel)}: ${score}/100</title>
      </circle>
      <text x="${lx.toFixed(1)}" y="${(ly + 3.5).toFixed(1)}" text-anchor="${anchor}" fill="var(--text-soft)" font-size="10.5" font-weight="600">${esc(shortLabel)}</text>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 340 264" style="width:100%;max-width:296px;height:auto;display:block;" role="img" aria-label="กราฟเรดาร์คะแนนบท 8 ด้าน">
      ${rings}
      <polygon points="${greenlightPts}" fill="none" stroke="var(--warn-text)" stroke-dasharray="3 3" stroke-width="1.3" />
      ${axes}
      <polygon points="${polyPts}" fill="var(--accent)" fill-opacity="0.24" stroke="var(--accent-text)" stroke-width="2.2" stroke-linejoin="round" />
      ${dotsAndLabels}
    </svg>
  `;
}

function renderScorecardBlock(sc, heading, beforeSc = null) {
  if (!sc) return '';
  const isS = String(sc.grade || '').toUpperCase().startsWith('S');
  const cls = isS ? 's-tier' : sc.overallScore >= 85 ? '' : sc.overallScore >= 75 ? 'warn' : 'low';

  const pillarsHtml = PILLAR_DEFS.map(([k, label]) => {
    const p = sc.pillars?.[k];
    if (!p) return '';
    const prev = beforeSc?.pillars?.[k]?.score;
    const delta = typeof prev === 'number' ? p.score - prev : null;
    const deltaHtml =
      delta !== null && delta !== 0
        ? `<span class="tag ${delta > 0 ? 'tag-ok' : 'tag-err'}" style="font-size:10px;padding:0 5px;">${delta > 0 ? `+${delta}` : delta}</span>`
        : '';
    const fcls = p.score >= 85 ? '' : p.score >= 75 ? 'mid' : 'low';
    return `
      <div class="pillar-item">
        <div class="pillar-head">
          <span>${esc(label)}</span>
          <span class="mono">${deltaHtml} ${p.score}/100</span>
        </div>
        <div class="pillar-bar"><div class="pillar-fill ${fcls}" style="width:${Math.min(100, p.score)}%"></div></div>
        <div class="pillar-note">${esc(p.note)}</div>
      </div>
    `;
  }).join('');

  return `
    <div class="score-banner ${sc.passedGreenlight ? '' : 'warn'}">
      <div class="grade-box ${cls}">
        <span class="g-let">${esc(sc.grade)}</span>
        <span class="g-num">${sc.overallScore}/100</span>
      </div>
      <div style="flex:1;min-width:220px;">
        <h3 style="margin:0 0 4px;">${esc(heading)}</h3>
        <div style="font-size:13.5px;color:var(--text);margin-bottom:7px;">${esc(sc.verdictTh)}</div>
        <div class="btn-row">
          <span class="tag ${sc.passedGreenlight ? 'tag-ok' : 'tag-warn'}">${sc.passedGreenlight ? 'ผ่านเกณฑ์ Greenlight' : 'ควรเกลาบทเพิ่ม'}</span>
          <span class="tag mono">Auto Rewrite: ${sc.rewriteRoundsPerformed || 0} รอบ</span>
        </div>
      </div>
    </div>

    <div class="radar-scorecard-split">
      <div class="radar-box">
        ${buildScorecardRadarSvg(sc)}
        <div class="radar-caption">เส้นประ = เกณฑ์ผ่านมาตรฐาน 85 คะแนน</div>
      </div>
      <div class="pillars-grid">${pillarsHtml}</div>
    </div>

    <div class="dossier-sec">
      <h4>ข้อสังเกตจาก Script Doctor</h4>
      <div class="grid-2">
        <div>
          <strong style="color:var(--ok-text);">จุดแข็งของบท:</strong>
          <ul style="margin:6px 0 0 18px;padding:0;font-size:13px;line-height:1.5;">${(sc.strengths || []).map((s) => `<li>${esc(s)}</li>`).join('') || '<li>-</li>'}</ul>
        </div>
        <div>
          <strong style="color:var(--err-text);">จุดที่ควรปรับเพิ่ม:</strong>
          <ul style="margin:6px 0 0 18px;padding:0;font-size:13px;line-height:1.5;">${(sc.weaknesses || []).map((w) => `<li>${esc(w)}</li>`).join('') || '<li>ไม่พบจุดอ่อนวิกฤต</li>'}</ul>
        </div>
      </div>
    </div>
  `;
}

function renderEpisodeDossier(result, prefixHtml = '', beforeSc = null) {
  const project = result.project;
  const sc = result.scorecard || project.scriptScorecard;
  const arch = result.storyArchitecture || project.storyArchitecture;
  const kit = result.viralFandomKit || project.viralFandomKit;
  const savedName = result.savedFilename;

  let html = prefixHtml + renderScorecardBlock(sc, project.title, beforeSc);

  if (arch) {
    html += `
      <div class="dossier-sec">
        <h4>สถาปัตยกรรมเรื่อง (Story Architecture)</h4>
        <div class="kv-grid">
          <strong>Logline:</strong><div>${esc(arch.logline)}</div>
          <strong>แก่นเรื่อง:</strong><div>${esc(arch.themeQuestion)}</div>
          <strong>Hook 0 ถึง 2.5 วิ:</strong><div>[${esc(arch.openingHook?.type)}] ${esc(arch.openingHook?.first2SecVisual)}</div>
          <strong>Dramatic Irony:</strong><div>${esc(arch.dramaticIrony)}</div>
          <strong>Moral Dilemma:</strong><div>${esc(arch.moralDilemma)}</div>
          <strong>สัญลักษณ์ภาพ:</strong><div>${esc(arch.spatialOrVisualMetaphor)}</div>
          ${arch.rejectedClicheNote ? `<strong>Cliché ที่ตัดออก:</strong><div>${esc(arch.rejectedClicheNote)}</div>` : ''}
        </div>
      </div>
    `;
  }

  if (kit) {
    const fullCaption = `${kit.socialCaptionTh} ${(kit.hashtags || []).join(' ')}`.trim();
    html += `
      <div class="dossier-sec">
        <h4>ชุดข้อความแจกจ่าย (Distribution Kit)</h4>
        <div class="kv-grid">
          <strong>Audio Hook:</strong><div>"${esc(kit.quotableAudioHookTh)}"</div>
          <strong>คอมเมนต์ปักหมุด:</strong><div>${esc(kit.pinnedCommentBaitTh)}</div>
          <strong>Easter Egg:</strong><div>${esc(kit.hiddenLoreEasterEgg)}</div>
          <strong>แคปชันพร้อมโพสต์:</strong><div>${esc(fullCaption)}</div>
        </div>
        <div class="btn-row" style="margin-top:10px;">
          <button type="button" class="btn-secondary btn-sm" id="copyWrAllKitBtn">คัดลอกครบชุด</button>
          <button type="button" class="btn-ghost btn-sm" id="copyWrCaptionBtn">คัดลอกแคปชัน</button>
          <button type="button" class="btn-ghost btn-sm" id="copyWrCommentBtn">คัดลอกคอมเมนต์ปักหมุด</button>
        </div>
      </div>
    `;
  }

  html += `
    <div class="dossier-sec">
      <h4>ขั้นตอนถัดไป (${(project.shots || []).length} ช็อต${savedName ? `, บันทึกที่ episodes/${esc(savedName)}` : ''})</h4>
      <div class="btn-row">
        <button type="button" class="btn-accent" id="wrOpenStoryboardBtn">เปิดแก้บททีละช็อตในกองถ่าย</button>
        <button type="button" class="btn-primary" id="wrDirectRenderBtn">สั่งเรนเดอร์ 9:16 และ 16:9</button>
      </div>
    </div>
  `;

  $('wrDossierCard').innerHTML = html;

  $('copyWrAllKitBtn')?.addEventListener('click', () => {
    const fullCaption = `${kit.socialCaptionTh} ${(kit.hashtags || []).join(' ')}`.trim();
    const bundle = `${project.title}\n\nแคปชัน:\n${fullCaption}\n\nคอมเมนต์ปักหมุด:\n${kit.pinnedCommentBaitTh}\n\nAudio Hook:\n"${kit.quotableAudioHookTh}"\n\nEaster Egg:\n${kit.hiddenLoreEasterEgg}`;
    copyText(bundle, 'ชุดข้อความแจกจ่าย');
  });
  $('copyWrCaptionBtn')?.addEventListener('click', () => {
    copyText(`${kit.socialCaptionTh} ${(kit.hashtags || []).join(' ')}`.trim(), 'แคปชันโพสต์');
  });
  $('copyWrCommentBtn')?.addEventListener('click', () => {
    copyText(kit.pinnedCommentBaitTh, 'คอมเมนต์ปักหมุด');
  });
  $('wrOpenStoryboardBtn')?.addEventListener('click', async () => {
    if (savedName) {
      await loadScriptIntoStoryboard(savedName);
    } else {
      state.activeScriptName = null;
      state.activeProject = structuredClone(project);
      setScriptDirty(true);
      renderStoryboardEditor();
    }
    switchView('storyboard');
  });
  $('wrDirectRenderBtn')?.addEventListener('click', () => {
    startCinemaRenderJob({ rawProject: project, scriptFilename: savedName });
  });
}

function renderPunchUpDossier(result) {
  const before = result.beforeScorecard;
  const after = result.afterScorecard;
  const diff = after.overallScore - before.overallScore;
  const banner = `
    <div class="dossier-sec" style="border-color:var(--ok-border);">
      <h4>ผลการเกลาบท (ก่อน / หลัง)</h4>
      <div style="font-size:16px;font-weight:700;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span>เดิม ${before.overallScore}/100 (${esc(before.grade)})</span>
        <span>เป็น</span>
        <span style="color:var(--ok-text);">ใหม่ ${after.overallScore}/100 (${esc(after.grade)})</span>
        <span class="tag ${diff >= 0 ? 'tag-ok' : 'tag-warn'} mono">${diff >= 0 ? `+${diff}` : diff} คะแนน</span>
      </div>
    </div>
  `;
  renderEpisodeDossier(result, banner, before);
}

function renderSeriesDossier(result) {
  const bible = result.bible;
  const castHtml = (bible.recurringActors || [])
    .map((a) => {
      const p = a.psychology;
      return `
        <div class="psych-card">
          <div style="font-weight:700;font-size:15px;margin-bottom:4px;">${esc(a.name)} <code>${esc(a.id)}</code></div>
          ${p ? `
            <div><strong>Want:</strong> ${esc(p.externalWant)}</div>
            <div><strong>Need:</strong> ${esc(p.internalNeed)}</div>
            <div><strong>Ghost:</strong> ${esc(p.ghostWound)}</div>
            <div><strong>The Lie:</strong> ${esc(p.theLie)}</div>
            ${p.catchphrase ? `<div><strong>คำติดปาก:</strong> "${esc(p.catchphrase)}"</div>` : ''}
          ` : ''}
        </div>
      `;
    })
    .join('');

  const seasonHtml = (bible.seasonArc || [])
    .map(
      (ep) => `
      <tr>
        <td><strong>EP.${ep.episodeNumber}</strong><br/><span style="font-size:11.5px;color:var(--muted);">${esc(ep.arcFunction)}</span></td>
        <td><strong>${esc(ep.workingTitle)}</strong><br/>${esc(ep.coreConflict)}</td>
        <td>${esc(ep.keyTwistOrPayoff)}</td>
        <td>${esc(ep.cliffhangerSeed)}</td>
      </tr>
    `
    )
    .join('');

  $('wrDossierCard').innerHTML = `
    <div class="score-banner">
      <div class="grade-box s-tier"><span class="g-let">IP</span><span class="g-num">NEW</span></div>
      <div style="flex:1;">
        <h3 style="margin:0 0 4px;">${esc(bible.seriesTitle)}</h3>
        <div style="font-size:13.5px;color:var(--text-soft);">${esc(bible.tagline || '')}</div>
        <div class="btn-row" style="margin-top:8px;">
          <button type="button" class="btn-primary btn-sm" id="openNewSeriesBtn">เปิดแก้ไขในคัมภีร์ซีรีส์</button>
        </div>
      </div>
    </div>
    <div class="dossier-sec">
      <h4>World Lore (${esc(bible.seriesId)})</h4>
      <div style="font-size:13.5px;line-height:1.55;">${esc(bible.worldLore)}</div>
    </div>
    <div class="dossier-sec">
      <h4>ตัวละครหลัก (${(bible.recurringActors || []).length} ตัว)</h4>
      <div class="psych-grid">${castHtml}</div>
    </div>
    ${seasonHtml ? `<div class="dossier-sec"><h4>ผังซีซั่น 1 (Season Arc)</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>ตอน</th><th>ชื่อตอนและปมหลัก</th><th>จุดพลิกเกม</th><th>Cliffhanger</th></tr></thead><tbody>${seasonHtml}</tbody></table></div></div>` : ''}
  `;

  $('openNewSeriesBtn')?.addEventListener('click', () => {
    selectSeriesById(bible.seriesId);
    switchView('series');
  });
}

/* ==================== KNOWLEDGE STORYTELLING STUDIO ==================== */
function renderKnowledgeFormatCards() {
  const box = $('knFormatCards');
  if (!box) return;
  const formats = state.knowledgeFormats || [];
  if (!formats.length) {
    box.innerHTML = '<div class="empty-state" style="padding:12px;">กำลังโหลดรูปแบบการเล่าเรื่อง...</div>';
    return;
  }

  box.innerHTML = formats
    .map((f) => {
      const selected = f.id === state.selectedKnowledgeFormat;
      const visuals = (f.signatureVisuals || [])
        .map((v) => `<span class="tag mono" style="font-size:10px;padding:1px 6px;">${esc(KNOWLEDGE_VISUAL_LABELS[v] || v)}</span>`)
        .join('');
      return `
        <button type="button" class="kn-format-card ${selected ? 'selected' : ''}" data-knfmt="${esc(f.id)}" aria-pressed="${selected ? 'true' : 'false'}">
          <div class="kn-format-title">${esc(stripLeadingEmoji(f.nameTh))}</div>
          <div class="kn-format-desc">${esc(f.bestForTh)}</div>
          <div class="kn-visual-tags">${visuals}</div>
        </button>
      `;
    })
    .join('');

  box.querySelectorAll('[data-knfmt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedKnowledgeFormat = btn.dataset.knfmt;
      renderKnowledgeFormatCards();
    });
  });
}

function renderKnowledgeLiveProgress(job) {
  $('knLiveBox')?.classList.remove('hidden');
  $('knLiveTitle').textContent =
    job.status === 'done'
      ? `เสร็จสมบูรณ์: ${job.title}`
      : job.status === 'error'
        ? `ผิดพลาด: ${job.title}`
        : job.title;
  $('knLivePct').textContent = `${job.progress}%`;
  $('knProgressFill').style.width = `${job.progress}%`;
  $('knLiveMsg').textContent = job.message;
  $('knLiveLog').innerHTML = (job.logs || [])
    .map((l) => `<div>[${esc(l.time)}] (${l.progress}%) ${esc(l.message)}</div>`)
    .join('');
  $('knLiveLog').scrollTop = $('knLiveLog').scrollHeight;

  document.querySelectorAll('[data-knst]').forEach((n) => {
    const num = Number(n.dataset.knst);
    n.classList.remove('active', 'done');
    if (job.status === 'done' || num < job.stepNumber) n.classList.add('done');
    else if (num === job.stepNumber) n.classList.add('active');
  });
}

function buildKnowledgeBlueprintHtml(bp) {
  if (!bp) return '';
  return `
    <div class="kn-blueprint-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
        <h3 style="margin:0;font-size:15px;">พิมพ์เขียวเรื่องความรู้ (Knowledge Blueprint)</h3>
        ${bp.knowledgeDomainTh ? `<span class="tag tag-ok">${esc(bp.knowledgeDomainTh)}</span>` : ''}
      </div>
      <div class="kn-myth-fact-pair">
        <div class="kn-myth-box">
          <strong style="color:var(--err-text);">ความเชื่อผิด (Myth)</strong>
          <div style="margin-top:4px;line-height:1.45;">${esc(bp.coreMythTh)}</div>
        </div>
        <div class="kn-fact-box">
          <strong style="color:var(--ok-text);">ความจริง (Reality)</strong>
          <div style="margin-top:4px;line-height:1.45;">${esc(bp.coreRealityTh)}</div>
        </div>
      </div>
      <div class="kv-grid" style="margin-top:8px;">
        <strong>อุปมาอนิเมะ:</strong><div>${esc(bp.visualMetaphorTh)}</div>
        <strong>นำไปใช้ได้จริง:</strong><div>${esc(bp.actionableTakeawayTh)}</div>
      </div>
      <div class="kn-aha-strip">สูตรจำ 1 ประโยค: "${esc(bp.ahaFormulaTh)}"</div>
      ${
        (bp.keyFactsTh || []).length
          ? `<ul style="margin:10px 0 0 18px;padding:0;font-size:13px;color:var(--text-soft);line-height:1.55;">${bp.keyFactsTh.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`
          : ''
      }
      ${
        (bp.researchSources || []).length
          ? `
            <div style="margin-top:12px;">
              <div style="font-size:12px;font-weight:700;color:var(--text-soft);margin-bottom:6px;">แหล่งข้อมูลที่ค้นคว้าประกอบ (${bp.researchSources.length})</div>
              <div class="research-sources-list">
                ${bp.researchSources
                  .map(
                    (src) => `
                  <a class="research-source-link" href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">
                    <span class="research-source-title">${esc(src.title)}</span>
                    <span class="tag mono" style="font-size:10.5px;">เปิดลิงก์</span>
                  </a>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
          : ''
      }
    </div>
  `;
}

function extractClientUrls(text) {
  const matches = String(text || '').match(/https?:\/\/[^\s<>"'`\])]+/gi) || [];
  const cleaned = [];
  for (const m of matches) {
    const t = m.replace(/[.,;:!?)'"\]]+$/, '');
    if (t && !cleaned.includes(t)) cleaned.push(t);
  }
  return cleaned.slice(0, 4);
}

function updateKnowledgeUrlDetector() {
  const bar = $('knDetectedUrls');
  if (!bar) return;
  const combined = `${$('knTopicInput')?.value || ''} ${$('knSourceUrlsInput')?.value || ''}`;
  const urls = extractClientUrls(combined);
  if (!urls.length) {
    bar.classList.add('hidden');
    bar.innerHTML = '';
    return;
  }
  bar.classList.remove('hidden');
  const chips = urls
    .map((u) => {
      let host = u;
      try {
        host = new URL(u).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      return `<span class="tag tag-ok mono">${esc(host)}</span>`;
    })
    .join('');
  bar.innerHTML = `<strong>พบลิงก์ข่าว ${urls.length} ลิงก์:</strong> ${chips} <span>AI จะดึงเนื้อหาและค้นคว้าเบื้องหลังเพิ่มเติมให้อัตโนมัติ</span>`;
}

function buildNewsResearchDossierHtml(dossier, includeRunBtn = true) {
  if (!dossier) return '';
  const methodLabels = {
    gemini_google_search: 'Google Search Grounding',
    url_plus_wiki_search: 'URL Reader + Open Knowledge',
    llm_synthesis: 'AI Knowledge Synthesis',
  };
  const methodLabel = methodLabels[dossier.researchMethod] || 'News Research';

  const timelineHtml = (dossier.timelineEvents || []).length
    ? `
      <div style="margin-top:10px;">
        <div style="font-size:12.5px;font-weight:700;color:var(--text-soft);">ไทม์ไลน์เหตุการณ์ (สำหรับ Timeline Zoom)</div>
        <div class="research-timeline-list">
          ${dossier.timelineEvents
            .map(
              (ev) => `
            <div class="research-tl-item">
              <span class="research-tl-step">${esc(ev.yearOrStep)}</span>
              <span>${esc(ev.eventTh)}</span>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
    : '';

  const statsHtml = (dossier.keyStatsAndFacts || []).length
    ? `
      <div style="margin-top:10px;">
        <div style="font-size:12.5px;font-weight:700;color:var(--text-soft);">ข้อเท็จจริงและตัวเลขสำคัญที่ค้นพบ</div>
        <ul style="margin:6px 0 0 18px;padding:0;font-size:13px;color:var(--text-soft);line-height:1.55;">
          ${dossier.keyStatsAndFacts.map((f) => `<li>${esc(f)}</li>`).join('')}
        </ul>
      </div>
    `
    : '';

  const sourcesHtml = (dossier.sources || []).length
    ? `
      <div style="margin-top:12px;">
        <div style="font-size:12.5px;font-weight:700;color:var(--text-soft);">แหล่งอ้างอิงที่ค้นคว้า (${dossier.sources.length} แหล่ง)</div>
        <div class="research-sources-list">
          ${dossier.sources
            .map((s) => {
              const badgeTxt =
                s.kind === 'user_url'
                  ? s.fetchedOk
                    ? 'อ่านหน้าข่าวแล้ว'
                    : 'ค้นต่อจากเว็บ'
                  : s.kind === 'wikipedia'
                    ? 'Wikipedia'
                    : 'Web Search';
              return `
                <a class="research-source-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">
                  <span class="research-source-title">${esc(s.title)}</span>
                  <span class="tag ${s.fetchedOk ? 'tag-ok' : 'tag-warn'} mono" style="font-size:10.5px;flex-shrink:0;">${esc(badgeTxt)}</span>
                </a>
              `;
            })
            .join('')}
        </div>
      </div>
    `
    : '';

  return `
    <div class="research-dossier-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <h3 style="margin:0;font-size:15.5px;">แฟ้มค้นคว้าข่าว (Stage 0-R Research Dossier)</h3>
        <div class="btn-row" style="gap:6px;">
          <span class="tag tag-ok mono">${esc(methodLabel)}</span>
          <span class="tag mono">${(dossier.sources || []).length} แหล่ง</span>
        </div>
      </div>
      <div style="font-weight:700;font-size:15px;margin-bottom:8px;color:var(--text);">${esc(dossier.headlineTh)}</div>
      <div class="kv-grid">
        <strong>แก่นข่าว:</strong><div>${esc(dossier.newsSummaryTh)}</div>
        <strong>กระทบคนทั่วไป:</strong><div>${esc(dossier.whyItMattersTh)}</div>
        <strong>เบื้องหลังเชิงลึก:</strong><div>${esc(dossier.deepBackgroundTh)}</div>
        <strong>มุมเล่าอนิเมะแนะนำ:</strong><div style="color:var(--accent-text);">${esc(dossier.recommendedStoryAngleTh)}</div>
      </div>
      ${timelineHtml}
      ${statsHtml}
      ${sourcesHtml}
      ${
        includeRunBtn
          ? `
            <div class="btn-row" style="margin-top:14px;">
              <button type="button" class="btn-primary" id="knRunFromDossierBtn">สร้างบทอนิเมะ 2D จากแฟ้มค้นคว้านี้ทันที</button>
              ${
                dossier.recommendedFormat
                  ? `<button type="button" class="btn-secondary btn-sm" id="knApplyRecFmtBtn" data-rec-fmt="${esc(dossier.recommendedFormat)}">ใช้รูปแบบแนะนำ (${esc(dossier.recommendedFormat)})</button>`
                  : ''
              }
            </div>
          `
          : ''
      }
    </div>
  `;
}

function renderNewsResearchPreview(dossier) {
  const card = $('knDossierCard');
  if (!card) return;
  card.innerHTML = buildNewsResearchDossierHtml(dossier, true);

  $('knApplyRecFmtBtn')?.addEventListener('click', (e) => {
    const rec = e.currentTarget.dataset.recFmt;
    if (rec) {
      state.selectedKnowledgeFormat = rec;
      renderKnowledgeFormatCards();
      toast(`เปลี่ยนรูปแบบการเล่าเรื่องเป็น ${rec} แล้ว`, 'ok');
    }
  });

  $('knRunFromDossierBtn')?.addEventListener('click', () => {
    $('knRunBtn')?.click();
  });
}

function renderKnowledgeDossier(result) {
  const project = result.project;
  const bp = result.blueprint || project.knowledgeBlueprint;
  const sc = result.scorecard || project.scriptScorecard;
  const kit = result.viralFandomKit || project.viralFandomKit;
  const savedName = result.savedFilename;
  const card = $('knDossierCard');
  if (!card) return;

  const knInserts = (project.shots || [])
    .filter((s) => s.dramaStage?.propInsert)
    .map((s) => s.dramaStage.propInsert.type);

  let html = '';
  if (result.researchDossier) html += buildNewsResearchDossierHtml(result.researchDossier, false);
  html += buildKnowledgeBlueprintHtml(bp);
  if (sc) html += renderScorecardBlock(sc, project.title);

  if (kit) {
    const fullCaption = `${kit.socialCaptionTh} ${(kit.hashtags || []).join(' ')}`.trim();
    html += `
      <div class="dossier-sec">
        <h4>ชุดข้อความแจกจ่าย (Distribution Kit)</h4>
        <div class="kv-grid">
          <strong>Audio Hook:</strong><div>"${esc(kit.quotableAudioHookTh)}"</div>
          <strong>คอมเมนต์ปักหมุด:</strong><div>${esc(kit.pinnedCommentBaitTh)}</div>
          <strong>แคปชัน:</strong><div>${esc(fullCaption)}</div>
        </div>
      </div>
    `;
  }

  html += `
    <div class="dossier-sec">
      <h4>พร้อมถ่ายทำ (${(project.shots || []).length} ช็อต, การ์ดอินโฟกราฟิก ${knInserts.length} ช็อต${savedName ? `, episodes/${esc(savedName)}` : ''})</h4>
      <div class="btn-row" style="margin-bottom:10px;">
        ${knInserts.map((t) => `<span class="tag mono">${esc(KNOWLEDGE_VISUAL_LABELS[t] || t)}</span>`).join('')}
      </div>
      <div class="btn-row">
        <button type="button" class="btn-accent" id="knOpenStoryboardBtn">เปิดดูการ์ดและฟังเสียงในกองถ่าย</button>
        <button type="button" class="btn-primary" id="knDirectRenderBtn">สั่งเรนเดอร์ 9:16 และ 16:9</button>
      </div>
    </div>
  `;

  card.innerHTML = html;

  $('knOpenStoryboardBtn')?.addEventListener('click', async () => {
    if (savedName) {
      await loadScriptIntoStoryboard(savedName);
    } else {
      state.activeScriptName = null;
      state.activeProject = structuredClone(project);
      setScriptDirty(true);
      renderStoryboardEditor();
    }
    switchView('storyboard');
  });

  $('knDirectRenderBtn')?.addEventListener('click', () => {
    startCinemaRenderJob({ rawProject: project, scriptFilename: savedName });
  });
}

async function renderKnowledgeLibraryDossier() {
  const card = $('knDossierCard');
  if (!card) return;
  const knScripts = state.scriptsList.filter((s) => s.isKnowledge);
  if (!knScripts.length) {
    card.innerHTML = `
      <div class="empty-state">
        <h4>ยังไม่มีตอนให้ความรู้ใน episodes/</h4>
        <p>เลือก 1 ใน 4 แนวทางทางซ้าย พิมพ์หัวข้อ แล้วกดปุ่มสร้างบทคลิปให้ความรู้</p>
      </div>
    `;
    return;
  }

  let featuredHtml = '';
  try {
    const first = await apiJson(`/api/scripts/${encodeURIComponent(knScripts[0].filename)}`);
    if (first?.project?.knowledgeBlueprint) {
      featuredHtml = `
        <div style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
            <span class="tag tag-ok">ตอนความรู้ล่าสุดในคลัง</span>
            <button type="button" class="btn-accent btn-xs" data-kn-load-sb="${esc(first.filename)}">เปิดดูการ์ดทั้ง 5 แบบในกองถ่าย</button>
          </div>
          ${buildKnowledgeBlueprintHtml(first.project.knowledgeBlueprint)}
        </div>
      `;
    }
  } catch {
    // ignore preview fetch error
  }

  card.innerHTML = `
    ${featuredHtml}
    <div class="dossier-sec" style="margin-bottom:0;">
      <h4>คลังตอนให้ความรู้ใน episodes/ (${knScripts.length} ตอน)</h4>
      <div class="resume-list">
        ${knScripts
          .map(
            (s) => `
          <button type="button" class="resume-row" data-kn-load-sb="${esc(s.filename)}">
            <span class="grade-chip ${gradeTierClass(s.grade)}">${esc(s.grade ? `${s.grade} ${s.score}` : 'EDU')}</span>
            <div class="resume-info">
              <div class="resume-title">${esc(s.title)}</div>
              <div class="resume-meta">${esc(s.filename)} | ${s.shotsCount} ช็อต${s.knowledgeDomain ? ` | ${esc(s.knowledgeDomain)}` : ''}</div>
            </div>
            <span class="tag tag-ok">เปิดกองถ่าย</span>
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  card.querySelectorAll('[data-kn-load-sb]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await loadScriptIntoStoryboard(btn.dataset.knLoadSb);
      switchView('storyboard');
    });
  });
}

/* ==================== SERIES BIBLE STUDIO ==================== */
function selectSeriesById(seriesId) {
  state.selectedSeriesId = seriesId;
  const found = state.seriesList.find((b) => b.seriesId === seriesId) || state.seriesList[0];
  state.workingBible = found ? structuredClone(found) : null;
  state.dirtySeries = false;
  renderSeriesMaster();
}

function renderSeriesMaster() {
  const listEl = $('seriesMasterList');
  const q = state.seriesSearch.trim().toLowerCase();
  const filtered = state.seriesList.filter(
    (b) =>
      !q ||
      String(b.seriesTitle || '').toLowerCase().includes(q) ||
      String(b.seriesId || '').toLowerCase().includes(q)
  );

  if (!filtered.length) {
    listEl.innerHTML = `
      <div class="empty-state" style="padding:18px;">
        <h4>ไม่พบซีรีส์ที่ค้นหา</h4>
        <p>ลองเปลี่ยนคำค้นหา หรือกดปุ่มสร้างใหม่ด้านบน</p>
      </div>
    `;
  } else {
    listEl.innerHTML = filtered
      .map(
        (b) => `
        <button type="button" class="master-item ${b.seriesId === state.selectedSeriesId ? 'active' : ''}" data-sid="${esc(b.seriesId)}">
          <div class="m-title">${esc(b.seriesTitle)}</div>
          <div class="m-sub">${esc(b.seriesId)} | ${(b.recurringActors || []).length} ตัวละคร | ถัดไป EP.${b.nextEpisodeNumber}</div>
        </button>
      `
      )
      .join('');

    listEl.querySelectorAll('.master-item').forEach((btn) => {
      btn.addEventListener('click', () => selectSeriesById(btn.dataset.sid));
    });
  }

  if (!state.workingBible && state.seriesList.length > 0) {
    const first = state.seriesList.find((b) => b.seriesId === state.selectedSeriesId) || state.seriesList[0];
    state.selectedSeriesId = first.seriesId;
    state.workingBible = structuredClone(first);
  }
  if (state.workingBible) {
    renderSeriesDetail();
  } else {
    $('seriesDetailPane').innerHTML = `
      <div class="empty-state">
        <h4>ยังไม่มีคัมภีร์ซีรีส์</h4>
        <p>กดปุ่มสร้างใหม่ทางซ้ายเพื่อสร้างจักรวาลและตัวละครเริ่มต้น</p>
      </div>
    `;
  }
}

async function saveWorkingSeriesBible() {
  const working = state.workingBible;
  if (!working) return;
  try {
    const payload = structuredClone(working);
    delete payload.nextEpisodeNumber;
    await apiJson(`/api/series/${encodeURIComponent(payload.seriesId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    state.dirtySeries = false;
    toast(`บันทึกคัมภีร์ซีรีส์ "${payload.seriesTitle}" แล้ว`, 'ok');
    await loadSeries();
  } catch (err) {
    toast(`บันทึกคัมภีร์ไม่สำเร็จ: ${err.message}`, 'err');
  }
}

function renderSeriesDetail() {
  const pane = $('seriesDetailPane');
  const working = state.workingBible;
  if (!working) return;

  const actors = working.recurringActors || [];
  const rels = working.relationships || [];
  const seasonArc = working.seasonArc || [];
  const epHistory = working.episodes || [];

  const linkedSpritePaths = new Set();
  actors.forEach((a) => {
    if (a.spriteRig?.defaultSprite) linkedSpritePaths.add(a.spriteRig.defaultSprite);
    Object.values(a.spriteRig?.expressions || {}).forEach((p) => linkedSpritePaths.add(p));
  });
  const matchedAssets = [
    ...(state.assets.sprites || []).filter(
      (sp) => linkedSpritePaths.has(sp.relPath) || working.seriesId.includes(sp.series) || sp.series.includes(working.seriesId.split('-')[0])
    ),
    ...(state.assets.sets || []).filter(
      (st) => working.seriesId.includes(st.series) || st.series.includes(working.seriesId.split('-')[0])
    ),
  ].slice(0, 8);

  let tabBody = '';

  if (state.seriesSubTab === 'overview') {
    tabBody = `
      <div class="grid-2">
        <label class="field"><span>ชื่อซีรีส์</span><input id="edSeriesTitle" value="${esc(working.seriesTitle)}" /></label>
        <label class="field"><span>สไตล์ผู้กำกับประจำซีรีส์</span>
          <select id="edSeriesStyle">${state.directorStyles.map((s) => `<option value="${esc(s.id)}" ${(working.directorStyle || 'hybrid_viral_auteur') === s.id ? 'selected' : ''}>${esc(stripLeadingEmoji(s.nameTh))}</option>`).join('')}</select>
        </label>
      </div>
      <label class="field"><span>Tagline</span><input id="edSeriesTagline" value="${esc(working.tagline || '')}" /></label>
      <label class="field"><span>World Lore (โลกและกติกาของเรื่อง)</span><textarea id="edSeriesLore" rows="4">${esc(working.worldLore)}</textarea></label>
      <label class="field"><span>กฎโทนเรื่อง (บรรทัดละ 1 กฎ)</span><textarea id="edSeriesToneRules" rows="4">${esc((working.toneRules || []).join('\n'))}</textarea></label>

      ${
        matchedAssets.length
          ? `
        <div class="dossier-sec">
          <h4>ไฟล์สไปรต์และฉากวาดที่เชื่อมกับซีรีส์นี้ (${matchedAssets.length} ไฟล์)</h4>
          <div class="assets-grid">
            ${matchedAssets
              .map(
                (a) => `
              <button type="button" class="asset-tile ${a.relPath.includes('/sets/') ? 'set-tile' : ''}" data-open-lb="${esc(a.relPath)}">
                <img src="${esc(a.url)}" width="240" height="180" alt="${esc(a.name)}" loading="lazy" />
                <div class="asset-caption">
                  <div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(a.name)}</div>
                  <div style="font-size:11.5px;color:var(--muted);">${a.hasV7Rig ? 'v7 Live2D Rig พร้อมใช้' : esc(a.series)}</div>
                </div>
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      `
          : ''
      }
    `;
  } else if (state.seriesSubTab === 'cast') {
    const actorCards = actors
      .map((a, idx) => {
        const p = a.psychology || {
          externalWant: '',
          internalNeed: '',
          ghostWound: '',
          theLie: '',
          fatalFlaw: '',
          speechPattern: '',
          catchphrase: '',
          secretOrHiddenCard: '',
        };
        const sprUrl = a.spriteRig?.defaultSprite ? `/media/${a.spriteRig.defaultSprite}` : null;
        return `
          <div class="psych-card" data-actor-idx="${idx}">
            <div class="psych-head">
              ${sprUrl ? `<img class="sprite-avatar" src="${esc(sprUrl)}" width="56" height="56" alt="${esc(a.name)}" />` : `<div class="sprite-avatar" style="display:grid;place-items:center;font-weight:700;color:#F3F1EC;" aria-hidden="true">${esc(a.name.slice(0, 2))}</div>`}
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:15px;">${esc(a.name)} <code>${esc(a.id)}</code></div>
                <div style="font-size:12px;color:var(--muted);">${esc(a.role)} | ${esc(a.archetype)}${sprUrl ? ' | Painted Rig' : ''}</div>
                <div class="color-swatches">
                  ${a.primaryColor ? `<span class="swatch-dot" style="background:${esc(a.primaryColor)}" title="Primary ${esc(a.primaryColor)}"></span>` : ''}
                  ${a.accentColor ? `<span class="swatch-dot" style="background:${esc(a.accentColor)}" title="Accent ${esc(a.accentColor)}"></span>` : ''}
                  ${a.hairColor ? `<span class="swatch-dot" style="background:${esc(a.hairColor)}" title="Hair ${esc(a.hairColor)}"></span>` : ''}
                </div>
              </div>
              <button type="button" class="btn-secondary btn-xs" data-audition-actor="${idx}">ฟังเสียง</button>
            </div>
            <label class="field"><span>Voice Profile</span>
              <select data-af="voiceProfile">${VOICE_PROFILE_OPTIONS.map((vp) => `<option value="${vp}" ${a.voiceProfile === vp ? 'selected' : ''}>${vp}</option>`).join('')}</select>
            </label>
            <label class="field"><span>External Want (เป้าหมายภายนอก)</span><input data-pf="externalWant" value="${esc(p.externalWant)}" /></label>
            <label class="field"><span>Internal Need (สิ่งที่ใจต้องการจริง)</span><input data-pf="internalNeed" value="${esc(p.internalNeed)}" /></label>
            <label class="field"><span>Ghost Wound (บาดแผลอดีต)</span><input data-pf="ghostWound" value="${esc(p.ghostWound)}" /></label>
            <label class="field"><span>The Lie (ความเชื่อผิด)</span><input data-pf="theLie" value="${esc(p.theLie)}" /></label>
            <label class="field"><span>Fatal Flaw (จุดอ่อนสำคัญ)</span><input data-pf="fatalFlaw" value="${esc(p.fatalFlaw || '')}" /></label>
            <label class="field"><span>Speech Pattern (จังหวะพูดไทย)</span><input data-pf="speechPattern" value="${esc(p.speechPattern)}" /></label>
            <label class="field"><span>Catchphrase (คำติดปาก)</span><input data-pf="catchphrase" value="${esc(p.catchphrase || '')}" /></label>
            <label class="field"><span>Secret / Hidden Card (ไพ่ลับ)</span><input data-pf="secretOrHiddenCard" value="${esc(p.secretOrHiddenCard || '')}" /></label>
          </div>
        `;
      })
      .join('');
    tabBody = `<div class="psych-grid" id="edActorsGrid">${actorCards || '<div class="empty-state"><h4>ยังไม่มีตัวละครในซีรีส์นี้</h4></div>'}</div>`;
  } else if (state.seriesSubTab === 'relationships') {
    if (!rels.length) {
      tabBody = '<div class="empty-state"><h4>ยังไม่มีข้อมูลความสัมพันธ์</h4><p>ซีรีส์ที่สร้างใหม่จากห้องเขียนบทจะระบุความสัมพันธ์ระหว่างตัวละครให้อัตโนมัติ</p></div>';
    } else {
      tabBody = `
        <div class="rel-grid">
          ${rels
            .map((r) => {
              const rawTrust = Number(r.trustLevel ?? 0);
              const pct = rawTrust < 0 || rawTrust <= 10 ? Math.max(0, Math.min(100, ((rawTrust + 10) / 20) * 100)) : Math.max(0, Math.min(100, rawTrust));
              const barColor = pct >= 65 ? 'var(--ok-text)' : pct >= 40 ? 'var(--warn-text)' : 'var(--err-text)';
              return `
                <div class="rel-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                    <strong style="font-size:14.5px;">${esc(r.fromActorId)} / ${esc(r.toActorId)}</strong>
                    <span class="tag mono">${esc(r.powerBalance)}</span>
                  </div>
                  <div class="trust-bar-wrap">
                    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);">
                      <span>ระดับความไว้ใจ (Trust)</span><strong class="mono" style="color:${barColor};">${rawTrust}</strong>
                    </div>
                    <div class="trust-bar-track"><div class="trust-bar-fill" style="width:${pct}%;background:${barColor};"></div></div>
                  </div>
                  <div style="margin-bottom:6px;"><strong>ฉากหน้า:</strong> ${esc(r.surfaceDynamic)}</div>
                  <div style="color:var(--text-soft);"><strong>ความจริงใต้น้ำ (Subtext):</strong> ${esc(r.hiddenSubtext)}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }
  } else if (state.seriesSubTab === 'season') {
    if (!seasonArc.length) {
      tabBody = '<div class="empty-state"><h4>ยังไม่มีผังซีซั่น</h4><p>สามารถสร้างซีรีส์ใหม่จากห้องเขียนบทเพื่อให้ระบบวางผัง 5 ตอนอัตโนมัติ</p></div>';
    } else {
      tabBody = `
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>ตอน</th><th>ชื่อตอนและปมหลัก</th><th>จุดพลิกเกม</th><th>Cliffhanger</th><th>ดำเนินการ</th></tr></thead>
            <tbody>
              ${seasonArc
                .map(
                  (ep) => `
                <tr>
                  <td><strong>EP.${ep.episodeNumber}</strong><br/><span style="font-size:11.5px;color:var(--muted);">${esc(ep.arcFunction)}</span></td>
                  <td><strong>${esc(ep.workingTitle)}</strong><br/>${esc(ep.coreConflict)}</td>
                  <td>${esc(ep.keyTwistOrPayoff)}</td>
                  <td>${esc(ep.cliffhangerSeed || '-')}</td>
                  <td>
                    <button type="button" class="btn-accent btn-xs" data-write-ep="${ep.episodeNumber}" data-write-plot="${esc(`${ep.workingTitle}: ${ep.coreConflict} จุดหักมุม: ${ep.keyTwistOrPayoff}`)}">ส่งเข้าห้องเขียนบท</button>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }
  } else {
    const linkedScripts = state.scriptsList.filter((s) => s.seriesId === working.seriesId);
    tabBody = `
      <div class="dossier-sec">
        <h4>ประวัติตอนที่บันทึกในคัมภีร์ (${epHistory.length} ตอน)</h4>
        ${
          epHistory.length
            ? `<ul style="margin:0 0 0 18px;padding:0;font-size:13.5px;line-height:1.65;">${epHistory
                .map((e) => `<li style="margin-bottom:8px;"><strong>EP.${e.episodeNumber} ${esc(e.title)}</strong>: ${esc(e.summary)}<br/><span style="color:var(--muted);">Cliffhanger: ${esc(e.cliffhanger)}</span></li>`)
                .join('')}</ul>`
            : '<div style="font-size:13px;color:var(--muted);">ยังไม่มีตอนที่เรนเดอร์บันทึกในซีรีส์นี้</div>'
        }
      </div>
      <div class="dossier-sec">
        <h4>ไฟล์บทใน episodes/ ที่ผูกกับซีรีส์นี้ (${linkedScripts.length} ไฟล์)</h4>
        ${
          linkedScripts.length
            ? `<div class="resume-list">${linkedScripts
                .map(
                  (s) => `
                <button type="button" class="resume-row" data-series-open-script="${esc(s.filename)}">
                  <span class="grade-chip ${gradeTierClass(s.grade)}">${esc(s.grade ? `${s.grade} ${s.score}` : `EP.${s.episodeNumber ?? '?'}`)}</span>
                  <div class="resume-info">
                    <div class="resume-title">${esc(s.title)}</div>
                    <div class="resume-meta">${esc(s.filename)} | ${s.shotsCount} ช็อต</div>
                  </div>
                  <span class="tag">เปิดในกองถ่าย</span>
                </button>
              `
                )
                .join('')}</div>`
            : '<div style="font-size:13px;color:var(--muted);">ยังไม่พบไฟล์บทที่ผูกกับซีรีส์นี้</div>'
        }
      </div>
    `;
  }

  pane.innerHTML = `
    <div class="card-header">
      <div>
        <h2 style="margin:0;">${esc(working.seriesTitle)} <code>${esc(working.seriesId)}</code></h2>
        <div class="section-sub">บันทึกแล้ว ${epHistory.length} ตอน | ตอนถัดไป: EP.${working.nextEpisodeNumber ?? epHistory.length + 1}${state.dirtySeries ? ' | ยังไม่บันทึกการแก้ไข' : ''}</div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn-primary btn-sm" id="sbSaveBibleBtn">บันทึกคัมภีร์ซีรีส์</button>
        <button type="button" class="btn-danger btn-sm" id="sbDeleteBibleBtn">ลบซีรีส์</button>
      </div>
    </div>

    <div class="series-tabs" role="tablist" aria-label="หมวดคัมภีร์ซีรีส์">
      <button type="button" class="series-tab-btn ${state.seriesSubTab === 'overview' ? 'active' : ''}" role="tab" aria-selected="${state.seriesSubTab === 'overview' ? 'true' : 'false'}" data-stab="overview">โลกและกติกา</button>
      <button type="button" class="series-tab-btn ${state.seriesSubTab === 'cast' ? 'active' : ''}" role="tab" aria-selected="${state.seriesSubTab === 'cast' ? 'true' : 'false'}" data-stab="cast">ตัวละคร (${actors.length})</button>
      <button type="button" class="series-tab-btn ${state.seriesSubTab === 'relationships' ? 'active' : ''}" role="tab" aria-selected="${state.seriesSubTab === 'relationships' ? 'true' : 'false'}" data-stab="relationships">ความสัมพันธ์ (${rels.length})</button>
      <button type="button" class="series-tab-btn ${state.seriesSubTab === 'season' ? 'active' : ''}" role="tab" aria-selected="${state.seriesSubTab === 'season' ? 'true' : 'false'}" data-stab="season">ผังซีซั่น (${seasonArc.length})</button>
      <button type="button" class="series-tab-btn ${state.seriesSubTab === 'history' ? 'active' : ''}" role="tab" aria-selected="${state.seriesSubTab === 'history' ? 'true' : 'false'}" data-stab="history">ประวัติตอน (${epHistory.length})</button>
    </div>

    <div id="seriesTabContent">${tabBody}</div>
  `;

  pane.querySelectorAll('.series-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.seriesSubTab = btn.dataset.stab;
      renderSeriesDetail();
    });
  });

  $('edSeriesTitle')?.addEventListener('input', (e) => { working.seriesTitle = e.target.value; state.dirtySeries = true; });
  $('edSeriesStyle')?.addEventListener('change', (e) => { working.directorStyle = e.target.value; state.dirtySeries = true; });
  $('edSeriesTagline')?.addEventListener('input', (e) => { working.tagline = e.target.value; state.dirtySeries = true; });
  $('edSeriesLore')?.addEventListener('input', (e) => { working.worldLore = e.target.value; state.dirtySeries = true; });
  $('edSeriesToneRules')?.addEventListener('input', (e) => {
    working.toneRules = e.target.value.split('\n').map((s) => s.trim()).filter(Boolean);
    state.dirtySeries = true;
  });

  pane.querySelectorAll('[data-open-lb]').forEach((tile) => {
    tile.addEventListener('click', () => {
      const rel = tile.dataset.openLb;
      const found = [...(state.assets.sprites || []), ...(state.assets.sets || [])].find((x) => x.relPath === rel);
      if (found) openAssetLightbox(found, tile);
    });
  });

  pane.querySelectorAll('#edActorsGrid .psych-card').forEach((card) => {
    const idx = Number(card.dataset.actorIdx);
    const actor = working.recurringActors[idx];
    if (!actor) return;

    card.querySelector('[data-af="voiceProfile"]')?.addEventListener('change', (e) => {
      actor.voiceProfile = e.target.value;
      state.dirtySeries = true;
    });

    card.querySelectorAll('[data-pf]').forEach((inp) => {
      inp.addEventListener('input', () => {
        actor.psychology = {
          externalWant: '',
          internalNeed: '',
          ghostWound: '',
          theLie: '',
          fatalFlaw: 'ใจอ่อน',
          speechPattern: '',
          arcStage: 'status_quo',
          ...(actor.psychology || {}),
          [inp.dataset.pf]: inp.value,
        };
        state.dirtySeries = true;
      });
    });

    card.querySelector(`[data-audition-actor="${idx}"]`)?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const line =
        actor.psychology?.catchphrase?.trim() ||
        `สวัสดีครับ ผมชื่อ${actor.name} พร้อมเข้าฉากแล้วครับ`;
      btn.disabled = true;
      btn.textContent = 'กำลังสังเคราะห์...';
      try {
        const res = await apiJson('/api/audio/audition', {
          method: 'POST',
          body: JSON.stringify({
            text: line,
            voiceProfile: actor.voiceProfile || 'young_male_tech',
            voiceEmotionTag: actor.voiceEmotionDefault || 'calm',
            acousticSpace: 'office_room',
            defaultVoice: state.config?.settings?.defaultVoice,
            customVoiceId: actor.customVoiceId,
          }),
        });
        const audio = $('auditionAudio');
        audio.src = `${res.audioUrl}?t=${Date.now()}`;
        await audio.play();
        toast(`เล่นเสียงตัวละคร "${actor.name}" (${res.durationSec.toFixed(1)}s)`, 'ok');
      } catch (err) {
        toast(`ฟังเสียงไม่สำเร็จ: ${err.message}`, 'err');
      } finally {
        btn.disabled = false;
        btn.textContent = 'ฟังเสียง';
      }
    });
  });

  pane.querySelectorAll('[data-write-ep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('wrSeriesSelect').value = working.seriesId;
      $('wrPrimaryStyle').value = working.directorStyle || 'hybrid_viral_auteur';
      renderDirectorDnaCards();
      renderDirectorDnaInspector();
      $('wrConceptInput').value = btn.dataset.writePlot;
      $('wrEpNumInput').value = btn.dataset.writeEp;
      switchWritersTab('episode');
      switchView('writers');
      toast(`ดึงแผน EP.${btn.dataset.writeEp} ของ "${working.seriesTitle}" เข้าห้องเขียนบทแล้ว`, 'ok');
    });
  });

  pane.querySelectorAll('[data-series-open-script]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await loadScriptIntoStoryboard(btn.dataset.seriesOpenScript);
      switchView('storyboard');
    });
  });

  $('sbSaveBibleBtn').addEventListener('click', saveWorkingSeriesBible);

  $('sbDeleteBibleBtn').addEventListener('click', async () => {
    if (!confirm(`ยืนยันลบคัมภีร์ซีรีส์ "${working.seriesTitle}" (${working.seriesId})?`)) return;
    try {
      await apiJson(`/api/series/${encodeURIComponent(working.seriesId)}`, { method: 'DELETE' });
      toast('ลบคัมภีร์ซีรีส์แล้ว', 'warn');
      state.selectedSeriesId = null;
      state.workingBible = null;
      await loadSeries();
    } catch (err) {
      toast(`ลบไม่สำเร็จ: ${err.message}`, 'err');
    }
  });
}

/* ==================== STORYBOARD NLE & CUT SHEET ==================== */
async function loadScriptIntoStoryboard(filename) {
  if (!filename) return;
  stopTableRead();
  try {
    const data = await apiJson(`/api/scripts/${encodeURIComponent(filename)}`);
    state.activeScriptName = data.filename;
    state.activeProject = data.project;
    state.expandedProShots.clear();
    state.storyboardActFilter = 'all';
    setScriptDirty(false);
    $('sbScriptSelect').value = data.filename;
    renderStoryboardEditor();
  } catch (err) {
    toast(`โหลดไฟล์บทไม่สำเร็จ: ${err.message}`, 'err');
  }
}

function buildTensionSvg(shots) {
  if (!shots.length) return '';
  const w = 780;
  const h = 132;
  const padX = 28;
  const plotTop = 42;
  const plotBottom = 108;

  const pts = shots.map((s, i) => {
    const x = shots.length === 1 ? w / 2 : padX + (i / (shots.length - 1)) * (w - padX * 2);
    const t = Math.max(0, Math.min(10, Number(s.emotionalTension || 5)));
    const y = plotBottom - (t / 10) * (plotBottom - plotTop);
    return { x, y, t, idx: i, id: s.shotId || `s${i + 1}`, act: s.actNumber || 1 };
  });

  let actBands = '';
  for (let act = 1; act <= 3; act++) {
    const actPts = pts.filter((p) => p.act === act);
    if (!actPts.length) continue;
    const x1 = Math.max(padX - 10, actPts[0].x - 16);
    const x2 = Math.min(w - padX + 10, actPts[actPts.length - 1].x + 16);
    const opacity = act === 1 ? 0.06 : act === 2 ? 0.1 : 0.14;
    actBands += `
      <rect x="${x1.toFixed(1)}" y="4" width="${Math.max(24, x2 - x1).toFixed(1)}" height="${plotBottom - 2}" rx="4" fill="var(--text)" fill-opacity="${opacity}" />
      <text x="${(x1 + 8).toFixed(1)}" y="17" fill="var(--muted)" font-size="10" font-family="IBM Plex Mono, monospace" font-weight="700">ACT ${act}</text>
    `;
  }

  const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${pts[0].x.toFixed(1)},${plotBottom} ${line} ${pts[pts.length - 1].x.toFixed(1)},${plotBottom}`;

  const dots = pts
    .map(
      (p) => `
      <g class="tension-node" data-jump-shot="${p.idx}" role="button" tabindex="0" aria-label="ข้ามไปช็อต ${p.idx + 1} ความตึงเครียด ${p.t} เต็ม 10">
        <title>คลิกเพื่อไปที่ช็อต #${p.idx + 1} (${esc(p.id)}) ความตึงเครียด ${p.t}/10</title>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="var(--accent)" stroke="var(--bg-panel)" stroke-width="2" />
        <text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="10" font-family="IBM Plex Mono, monospace" font-weight="700">${p.t}</text>
        <text x="${p.x.toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-family="IBM Plex Mono, monospace">#${p.idx + 1}</text>
      </g>
    `
    )
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:132px;display:block;" role="img" aria-label="กราฟระดับความตึงเครียดรายช็อต">
      ${actBands}
      <polygon points="${area}" fill="var(--accent)" fill-opacity="0.16" />
      <polyline points="${line}" fill="none" stroke="var(--accent-text)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
    </svg>
  `;
}

function buildMiniKnowledgeOverlayHtml(ins) {
  if (!ins || !KNOWLEDGE_INSERT_TYPES.has(ins.type)) return '';

  if (ins.type === 'myth_vs_fact') {
    return `
      <div class="stage-kn-overlay">
        <div class="mini-mvf-grid">
          <div class="mini-myth">MYTH: ${esc(ins.mythText || ins.headline || 'ความเชื่อผิด')}</div>
          <div class="mini-fact">FACT: ${esc(ins.factText || ins.subtext || 'ความจริง')}</div>
        </div>
      </div>
    `;
  }

  if (ins.type === 'stat_explosion') {
    return `
      <div class="stage-kn-overlay">
        <div class="mini-stat-ring">${esc(ins.statValue || '92%')}</div>
        <div class="mini-stat-label">${esc(ins.statUnit || ins.headline || '')}</div>
      </div>
    `;
  }

  if (ins.type === 'metaphor_diagram') {
    const steps = (ins.steps || []).slice(0, 3);
    return `
      <div class="stage-kn-overlay">
        <div class="mini-flow-row">
          ${steps
            .map(
              (st, i) => `
            <div class="mini-flow-node">
              <div style="font-weight:700;color:#F3F1EC;">${esc(st.label || `Step ${i + 1}`)}</div>
            </div>
          `
            )
            .join('<span style="color:#FF7852;font-weight:800;font-size:10px;">/</span>')}
        </div>
      </div>
    `;
  }

  if (ins.type === 'timeline_zoom') {
    const steps = (ins.steps || []).slice(0, 3);
    return `
      <div class="stage-kn-overlay">
        <div class="mini-timeline-col">
          ${steps
            .map(
              (st) => `
            <div class="mini-tl-item">
              <strong style="color:#F7C95C;">${esc(st.label)}</strong>: ${esc(st.detail || st.value || '')}
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  if (ins.type === 'aha_takeaway') {
    return `
      <div class="stage-kn-overlay">
        <div class="mini-aha-card">
          <span class="mini-aha-badge">${esc(stripLeadingEmoji(ins.badge || 'SAVE THIS'))}</span>
          <div class="mini-aha-head">${esc(ins.headline || 'Aha! Takeaway')}</div>
        </div>
      </div>
    `;
  }

  return '';
}

function buildShotStagePreviewHtml(shot, project, idx) {
  const is9x16 = state.storyboardAspect === '9:16';
  const bgPlate = is9x16
    ? shot.dramaStage?.backgroundPlate9x16 || shot.dramaStage?.backgroundPlate16x9
    : shot.dramaStage?.backgroundPlate16x9 || shot.dramaStage?.backgroundPlate9x16;
  const fallbackBg = SETTING_BACKDROPS[shot.setting] || '#141722';
  const speakerId = shot.performance?.actorId;
  const propInsert = shot.dramaStage?.propInsert;
  const knOverlayHtml = buildMiniKnowledgeOverlayHtml(propInsert);

  const staged =
    Array.isArray(shot.dramaStage?.actorsOnStage) && shot.dramaStage.actorsOnStage.length > 0
      ? shot.dramaStage.actorsOnStage
      : speakerId
        ? [{ actorId: speakerId, roleInShot: 'speaker', xStart: 0.5, expression: 'neutral', angle: 'front' }]
        : [];

  const actorsHtml = staged
    .map((st) => {
      const actor = (project.actors || []).find((a) => a.id === st.actorId);
      const isSpeaker = st.roleInShot === 'speaker' || st.actorId === speakerId;
      const xPct = Math.max(12, Math.min(88, Number(st.xStart ?? 0.5) * 100));
      const exprMap = actor?.spriteRig?.expressions || {};
      const sprRel = exprMap[st.expression] || actor?.spriteRig?.defaultSprite || null;

      if (sprRel) {
        const nat = actor.spriteRig?.naturalFacing || 'right';
        const wantsLeft = String(st.angle || '').includes('left');
        const wantsRight = String(st.angle || '').includes('right');
        const flip = (nat === 'right' && wantsLeft) || (nat === 'left' && wantsRight);
        const scale = Math.max(0.7, Math.min(1.25, Number(st.scaleMultiplier || 1)));
        const z = isSpeaker ? 3 : 2;
        return `<img class="stage-actor-sprite ${isSpeaker ? 'speaker' : 'listener'}" src="/media/${esc(sprRel)}" alt="${esc(actor?.name || st.actorId)}" style="left:${xPct}%;z-index:${z};transform:translateX(-50%) scale(${flip ? -scale : scale}, ${scale});" loading="lazy" />`;
      }
      const bgCol = actor?.accentColor || actor?.primaryColor || '#475569';
      return `<div class="stage-actor-avatar-fallback" style="left:${xPct}%;transform:translateX(-50%);background:${esc(bgCol)};z-index:${isSpeaker ? 3 : 2};" aria-hidden="true">${esc((actor?.name || st.actorId || '?').slice(0, 2))}</div>`;
    })
    .join('');

  const slate = shot.dramaStage?.locationSlate || '';
  const impact = shot.dramaStage?.impactText || '';
  const dlg = (shot.audio?.dialogueTh || '').trim();
  const mode = shot.dramaStage?.sceneMode || 'dialogue_staging';
  const subBeats = shot.dramaStage?.subBeats || [];

  return `
    <div class="stage-preview ${is9x16 ? 'aspect-9x16' : ''}" data-stage-preview="${idx}" style="background:${fallbackBg};">
      ${bgPlate ? `<img class="stage-bg-img" src="/media/${esc(bgPlate)}" width="310" height="174" alt="" loading="lazy" />` : ''}
      <div class="stage-actors-layer">${actorsHtml}</div>
      ${knOverlayHtml}
      ${slate ? `<div class="stage-slate-tag" data-pv-slate="${idx}">${esc(slate)}</div>` : `<div class="stage-slate-tag hidden" data-pv-slate="${idx}"></div>`}
      <div class="stage-mode-badge" data-pv-mode="${idx}">${esc(propInsert && KNOWLEDGE_INSERT_TYPES.has(propInsert.type) ? propInsert.type : mode)}</div>
      ${impact ? `<div class="stage-impact-stamp" data-pv-impact="${idx}">${esc(impact)}</div>` : `<div class="stage-impact-stamp hidden" data-pv-impact="${idx}"></div>`}
      <div class="stage-subtitle-bar ${!dlg ? 'hidden' : ''}" data-pv-sub="${idx}">${esc(dlg)}</div>
    </div>
    <div class="stage-subbeats-bar">
      <span class="tag mono" style="font-size:10.5px;">~${estimateShotSeconds(shot).toFixed(1)}s</span>
      <span class="tag mono" style="font-size:10.5px;">${esc(shot.framing?.cameraMove || 'static_hold')}</span>
      ${bgPlate ? '<span class="tag tag-ok" style="font-size:10.5px;">Painted Set</span>' : ''}
      ${propInsert ? `<span class="tag tag-accent" style="font-size:10.5px;">${esc(KNOWLEDGE_VISUAL_LABELS[propInsert.type] || propInsert.type)}</span>` : ''}
      ${subBeats.map((sb) => `<span class="tag mono" style="font-size:10px;" title="SubBeat @ ${Math.round((sb.atRatio || 0) * 100)}%">Cut: ${esc(sb.cutType)}</span>`).join('')}
    </div>
  `;
}

function renderStoryboardEditor() {
  const area = $('sbEditorArea');
  const p = state.activeProject;
  if (!p) {
    area.innerHTML = `
      <div class="card empty-state">
        <h4>ยังไม่ได้เลือกไฟล์บท</h4>
        <p>เลือกไฟล์บทจากแถบด้านบน หรือสร้างตอนใหม่ในห้องเขียนบท</p>
      </div>
    `;
    return;
  }

  $('sbStageAspectBtn').textContent = state.storyboardAspect === '9:16' ? 'เฟรม 9:16' : 'เฟรม 16:9';

  if (state.showRawJson) {
    area.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2>CinemaProject JSON (${esc(state.activeScriptName || 'unsaved')})</h2>
          <div class="btn-row">
            <button type="button" class="btn-ghost btn-sm" id="copyRawJsonBtn">คัดลอก JSON</button>
            <button type="button" class="btn-primary btn-sm" id="applyRawJsonBtn">นำ JSON เข้า Storyboard</button>
          </div>
        </div>
        <label for="sbRawJsonBox" class="sr-only">แก้ไข CinemaProject JSON</label>
        <textarea id="sbRawJsonBox" rows="26" class="code-box">${esc(JSON.stringify(p, null, 2))}</textarea>
      </div>
    `;
    $('copyRawJsonBtn').addEventListener('click', () => copyText($('sbRawJsonBox').value, 'CinemaProject JSON'));
    $('applyRawJsonBtn').addEventListener('click', () => {
      try {
        state.activeProject = JSON.parse($('sbRawJsonBox').value);
        state.showRawJson = false;
        setScriptDirty(true);
        renderStoryboardEditor();
        toast('อัปเดต Storyboard จาก JSON แล้ว (กดบันทึกเพื่อเขียนลงไฟล์)', 'ok');
      } catch (err) {
        toast(`JSON ไม่ถูกต้อง: ${err.message}`, 'err');
      }
    });
    return;
  }

  const sc = p.scriptScorecard;
  const shots = p.shots || [];
  const totalEstSec = shots.reduce((acc, s) => acc + estimateShotSeconds(s), 0);
  const paintedCount = shots.filter((s) => s.dramaStage?.backgroundPlate16x9 || s.dramaStage?.backgroundPlate9x16).length;
  const subBeatsTotal = shots.reduce((acc, s) => acc + (s.dramaStage?.subBeats?.length || 0), 0);
  const silentCount = shots.filter((s) => !(s.audio?.dialogueTh || '').trim()).length;

  const visibleEntries = shots
    .map((s, idx) => ({ s, idx }))
    .filter(({ s }) => state.storyboardActFilter === 'all' || String(s.actNumber || 1) === state.storyboardActFilter);

  const shotsHtml = visibleEntries
    .map(({ s, idx }) => {
      const dlg = s.audio?.dialogueTh || '';
      const chars = dlg.trim().length;
      const mode = s.dramaStage?.sceneMode || 'dialogue_staging';
      const slate = s.dramaStage?.locationSlate || '';
      const impact = s.dramaStage?.impactText || '';
      const silence = Number(s.audio?.hardSilenceDropSec || 0);
      const proOpen = state.expandedProShots.has(idx);
      const isPlayingNow = state.tableRead.active && state.tableRead.currentIdx === idx;

      return `
        <article class="shot-card ${isPlayingNow ? 'playing-now' : ''}" data-shot-idx="${idx}" id="shot-card-${idx}">
          <div class="shot-card-head">
            <div class="btn-row">
              <span class="shot-cut-index">CUT ${String(idx + 1).padStart(2, '0')} | ${esc(s.shotId)}</span>
              <span class="tag mono">ACT ${s.actNumber || 1}</span>
              <span class="tag mono" data-est-sec="${idx}">~${estimateShotSeconds(s).toFixed(1)}s</span>
              ${!chars ? '<span class="tag">ช็อตเงียบ (Show Don’t Tell)</span>' : ''}
            </div>
            <div class="btn-row">
              <button type="button" class="btn-secondary btn-xs" data-audition="${idx}" ${!chars ? 'disabled' : ''}>ฟังเสียง</button>
              <button type="button" class="btn-ghost btn-xs" data-dup-shot="${idx}">ทำซ้ำ</button>
              <button type="button" class="btn-ghost btn-xs" data-insert-after="${idx}">แทรกต่อ</button>
              <button type="button" class="btn-ghost btn-xs" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="เลื่อนช็อตขึ้น">ขึ้น</button>
              <button type="button" class="btn-ghost btn-xs" data-move-dn="${idx}" ${idx === shots.length - 1 ? 'disabled' : ''} aria-label="เลื่อนช็อตลง">ลง</button>
              <button type="button" class="btn-danger btn-xs" data-del-shot="${idx}" ${shots.length <= 1 ? 'disabled' : ''}>ลบ</button>
            </div>
          </div>

          <div class="shot-body-split">
            <div class="stage-monitor-col" data-stage-col="${idx}">
              ${buildShotStagePreviewHtml(s, p, idx)}
            </div>

            <div>
              <label class="field">
                <span>บทพูดภาษาไทย (เว้นว่างสำหรับช็อตเงียบ) | <strong class="char-count ${chars > 145 ? 'over' : ''}" data-cc="${idx}">${chars}/145 ตัวอักษร</strong></span>
                <textarea rows="2" data-sf="dialogueTh" placeholder="เว้นว่างหากเป็นช็อตเงียบที่เล่าด้วยภาพและเสียง Foley">${esc(dlg)}</textarea>
              </label>

              <div class="grid-4">
                <label class="field"><span>ตัวละครพูด</span>
                  <select data-sf="actorId">${(p.actors || []).map((a) => `<option value="${esc(a.id)}" ${s.performance?.actorId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
                </label>
                <label class="field"><span>อารมณ์เสียงพากย์</span>
                  <select data-sf="voiceEmotionTag">${EMOTION_OPTIONS.map((em) => `<option value="${em}" ${s.audio?.voiceEmotionTag === em ? 'selected' : ''}>${em}</option>`).join('')}</select>
                </label>
                <label class="field"><span>โหมดกล้อง</span>
                  <select data-sf="sceneMode">${SCENE_MODE_OPTIONS.map((m) => `<option value="${m}" ${mode === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
                </label>
                <label class="field"><span>ฉาก (Setting)</span>
                  <select data-sf="setting">${SETTING_OPTIONS.map((st) => `<option value="${st}" ${s.setting === st ? 'selected' : ''}>${st}</option>`).join('')}</select>
                </label>
              </div>

              <div class="grid-4">
                <label class="field"><span>องก์ (Act)</span>
                  <select data-sf="actNumber">
                    <option value="1" ${s.actNumber === 1 ? 'selected' : ''}>Act 1 (Hook)</option>
                    <option value="2" ${s.actNumber === 2 ? 'selected' : ''}>Act 2 (ปะทะ)</option>
                    <option value="3" ${s.actNumber === 3 ? 'selected' : ''}>Act 3 (ไคลแมกซ์)</option>
                  </select>
                </label>
                <label class="field"><span>ความตึงเครียด: <strong class="mono" data-tval="${idx}">${s.emotionalTension ?? 5}</strong>/10</span>
                  <input type="range" min="1" max="10" step="0.5" value="${s.emotionalTension ?? 5}" data-sf="emotionalTension" />
                </label>
                <label class="field"><span>ป้ายเวลาและสถานที่ (Slate)</span>
                  <input data-sf="locationSlate" value="${esc(slate)}" placeholder="ห้องประชุมชั้น 18, 10:15 น." />
                </label>
                <label class="field"><span>Impact / Silence (วินาที)</span>
                  <div class="grid-2" style="gap:6px;">
                    <input data-sf="impactText" value="${esc(impact)}" placeholder="ตึง!" aria-label="ข้อความ Impact" />
                    <input type="number" step="0.1" min="0" max="2" data-sf="hardSilenceDropSec" value="${silence}" aria-label="ระยะเงียบ Hard Silence Drop" />
                  </div>
                </label>
              </div>

              <button type="button" class="pro-controls-toggle" data-toggle-pro="${idx}" aria-expanded="${proOpen ? 'true' : 'false'}">
                <span>ตั้งค่ากล้อง แสง เสียง และการ์ดอินโฟกราฟิกขั้นสูง</span>
                <span>${proOpen ? 'ซ่อน' : 'เปิด'}</span>
              </button>

              <div class="pro-controls-drawer ${proOpen ? '' : 'hidden'}" data-pro-drawer="${idx}">
                <div class="grid-4">
                  <label class="field"><span>Camera Move</span>
                    <select data-sf="cameraMove">${CAMERA_MOVE_OPTIONS.map((cm) => `<option value="${cm}" ${(s.framing?.cameraMove || 'static_hold') === cm ? 'selected' : ''}>${cm}</option>`).join('')}</select>
                  </label>
                  <label class="field"><span>Color Grade LUT</span>
                    <select data-sf="colorGradePreset">${COLOR_GRADE_OPTIONS.map((cg) => `<option value="${cg}" ${(s.lighting?.colorGradePreset || 'pop_satire') === cg ? 'selected' : ''}>${cg}</option>`).join('')}</select>
                  </label>
                  <label class="field"><span>ช่วงเวลา</span>
                    <select data-sf="timeOfDay">${TIME_OF_DAY_OPTIONS.map((t) => `<option value="${t}" ${(s.dramaStage?.timeOfDay || 'night') === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
                  </label>
                  <label class="field"><span>สภาพอากาศ</span>
                    <select data-sf="weather">${WEATHER_OPTIONS.map((w) => `<option value="${w}" ${(s.dramaStage?.weather || 'clear') === w ? 'selected' : ''}>${w}</option>`).join('')}</select>
                  </label>
                </div>
                <div class="grid-3">
                  <label class="field"><span>Transition In</span>
                    <select data-sf="transitionIn">${TRANSITION_IN_OPTIONS.map((tr) => `<option value="${tr}" ${(s.dramaStage?.transitionIn || 'hard_cut') === tr ? 'selected' : ''}>${tr}</option>`).join('')}</select>
                  </label>
                  <label class="field"><span>Sakuga FX</span>
                    <select data-sf="sakugaFx">${SAKUGA_FX_OPTIONS.map((fx) => `<option value="${fx}" ${(s.dramaStage?.sakugaFx || 'none') === fx ? 'selected' : ''}>${fx}</option>`).join('')}</select>
                  </label>
                  <label class="field"><span>Acoustic Space</span>
                    <select data-sf="acousticSpace">${ACOUSTIC_SPACE_OPTIONS.map((ac) => `<option value="${ac}" ${(s.soundDesign?.acousticSpace || 'office_room') === ac ? 'selected' : ''}>${ac}</option>`).join('')}</select>
                  </label>
                </div>
                <div class="grid-3">
                  <label class="field"><span>Audio Cut (J/L-Cut)</span>
                    <select data-sf="audioTransition">${AUDIO_TRANSITION_OPTIONS.map((at) => `<option value="${at}" ${(s.audio?.transition?.type || 'hard_cut') === at ? 'selected' : ''}>${at}</option>`).join('')}</select>
                  </label>
                  <label class="field"><span>BGM Intensity</span>
                    <select data-sf="bgmIntensity">${BGM_INTENSITY_OPTIONS.map((bi) => `<option value="${bi}" ${(s.audio?.bgmIntensity || 'auto') === bi ? 'selected' : ''}>${bi}</option>`).join('')}</select>
                  </label>
                  <label class="field"><span>SFX Stinger</span>
                    <select data-sf="sfxStinger">${SFX_STINGER_OPTIONS.map((sf) => `<option value="${sf}" ${(s.audio?.sfxStinger || 'none') === sf ? 'selected' : ''}>${sf}</option>`).join('')}</select>
                  </label>
                </div>
                ${
                  s.dramaStage?.propInsert && KNOWLEDGE_INSERT_TYPES.has(s.dramaStage.propInsert.type)
                    ? `
                  <div class="kn-insert-editor">
                    <div class="kn-insert-editor-head">แก้ไขการ์ดอินโฟกราฟิกความรู้ (${esc(s.dramaStage.propInsert.type)})</div>
                    <div class="grid-2">
                      <label class="field"><span>ประเภทการ์ด</span>
                        <select data-kf="type">
                          <option value="myth_vs_fact" ${s.dramaStage.propInsert.type === 'myth_vs_fact' ? 'selected' : ''}>Myth vs Fact</option>
                          <option value="stat_explosion" ${s.dramaStage.propInsert.type === 'stat_explosion' ? 'selected' : ''}>Stat Explosion</option>
                          <option value="metaphor_diagram" ${s.dramaStage.propInsert.type === 'metaphor_diagram' ? 'selected' : ''}>Metaphor Diagram</option>
                          <option value="timeline_zoom" ${s.dramaStage.propInsert.type === 'timeline_zoom' ? 'selected' : ''}>Timeline Zoom</option>
                          <option value="aha_takeaway" ${s.dramaStage.propInsert.type === 'aha_takeaway' ? 'selected' : ''}>Aha! Save Card</option>
                        </select>
                      </label>
                      <label class="field"><span>หัวข้อบนการ์ด (Headline)</span>
                        <input data-kf="headline" value="${esc(s.dramaStage.propInsert.headline || '')}" placeholder="หัวข้อหลักของการ์ด" />
                      </label>
                    </div>
                    ${
                      s.dramaStage.propInsert.type === 'myth_vs_fact'
                        ? `<div class="grid-2">
                            <label class="field"><span>ความเชื่อผิด (Myth)</span><input data-kf="mythText" value="${esc(s.dramaStage.propInsert.mythText || '')}" /></label>
                            <label class="field"><span>ความจริง (Fact)</span><input data-kf="factText" value="${esc(s.dramaStage.propInsert.factText || '')}" /></label>
                          </div>`
                        : s.dramaStage.propInsert.type === 'stat_explosion'
                          ? `<div class="grid-3">
                              <label class="field"><span>ตัวเลขหลัก (เช่น 200%)</span><input data-kf="statValue" value="${esc(s.dramaStage.propInsert.statValue || '')}" /></label>
                              <label class="field"><span>หน่วยหรือคำขยาย</span><input data-kf="statUnit" value="${esc(s.dramaStage.propInsert.statUnit || '')}" /></label>
                              <label class="field"><span>คำเปรียบเทียบ</span><input data-kf="statComparison" value="${esc(s.dramaStage.propInsert.statComparison || '')}" /></label>
                            </div>`
                          : s.dramaStage.propInsert.type === 'aha_takeaway'
                            ? `<div class="grid-2">
                                <label class="field"><span>ป้าย Badge</span><input data-kf="badge" value="${esc(s.dramaStage.propInsert.badge || 'SAVE THIS')}" /></label>
                                <label class="field"><span>ข้อความเสริม (Subtext)</span><input data-kf="subtext" value="${esc(s.dramaStage.propInsert.subtext || '')}" /></label>
                              </div>`
                            : ''
                    }
                  </div>
                `
                    : ''
                }
                ${
                  s.dramaStage?.backgroundPlate16x9
                    ? `<div style="font-size:12px;color:var(--ok-text);margin-top:6px;">ฉากวาดถูกล็อกไว้: <code>${esc(s.dramaStage.backgroundPlate16x9)}</code></div>`
                    : ''
                }
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  area.innerHTML = `
    <div class="card card-tight" style="margin-bottom:14px;">
      <div class="grid-3">
        <label class="field"><span>ชื่อตอน</span><input id="sbProjTitle" value="${esc(p.title)}" /></label>
        <label class="field"><span>คำโปรย (Subtitle)</span><input id="sbProjSubtitle" value="${esc(p.subtitle || '')}" /></label>
        <label class="field"><span>พาดหัวภาพปก (Thumbnail Headline)</span><input id="sbProjThumbHeadline" value="${esc(p.thumbnail?.headline || p.title)}" /></label>
      </div>
      <div class="telemetry-strip">
        <div class="btn-row">
          <span class="tag mono">${esc(state.activeScriptName || 'ยังไม่บันทึก')}</span>
          <span class="tag mono">${shots.length} ช็อต (${silentCount} เงียบ)</span>
          <span class="tag mono" id="sbTotalDurationPill">ประมาณ ~${totalEstSec.toFixed(1)}s</span>
          <span class="tag tag-ok">Painted Sets: ${paintedCount}/${shots.length}</span>
          ${subBeatsTotal > 0 ? `<span class="tag mono">${subBeatsTotal} SubBeats</span>` : ''}
          ${p.directorStyle ? `<span class="tag mono">${esc(p.directorStyle)}</span>` : ''}
          ${
            sc
              ? `<button type="button" class="btn-ghost btn-xs" id="sbViewScorecardBtn">คะแนน ${sc.overallScore}/100 (Grade ${esc(sc.grade)}) ดูกราฟ 8 ด้าน</button>`
              : '<span class="tag">ยังไม่ตรวจคะแนน</span>'
          }
        </div>
        <button type="button" class="btn-ghost btn-xs" id="sbAddShotBtn">เพิ่มช็อตท้ายตอน</button>
      </div>
    </div>

    <div class="tension-chart-box">
      <div class="tension-header">
        <div style="font-size:13.5px;font-weight:700;">ระดับความตึงเครียดของแต่ละช็อต (คลิกจุดเพื่อข้ามไปช็อตนั้น)</div>
        <div class="btn-row" style="gap:6px;">
          <button type="button" class="btn-ghost btn-xs ${state.storyboardActFilter === 'all' ? 'active' : ''}" data-act-filter="all">ทั้งหมด (${shots.length})</button>
          <button type="button" class="btn-ghost btn-xs ${state.storyboardActFilter === '1' ? 'active' : ''}" data-act-filter="1">Act 1</button>
          <button type="button" class="btn-ghost btn-xs ${state.storyboardActFilter === '2' ? 'active' : ''}" data-act-filter="2">Act 2</button>
          <button type="button" class="btn-ghost btn-xs ${state.storyboardActFilter === '3' ? 'active' : ''}" data-act-filter="3">Act 3</button>
        </div>
      </div>
      <div id="sbTensionSvg">${buildTensionSvg(shots)}</div>
    </div>

    <div id="sbShotsList">${shotsHtml || '<div class="card empty-state"><h4>ไม่มีช็อตในองก์ที่เลือก</h4><p>สลับตัวกรองกลับไปที่ทั้งหมดเพื่อดูทุกช็อต</p></div>'}</div>
  `;

  if (p.knowledgeBlueprint) {
    const bpWrap = document.createElement('div');
    bpWrap.innerHTML = buildKnowledgeBlueprintHtml(p.knowledgeBlueprint);
    const tensionBox = area.querySelector('.tension-chart-box');
    if (tensionBox) area.insertBefore(bpWrap.firstElementChild, tensionBox);
  }

  $('sbProjTitle').addEventListener('input', (e) => { p.title = e.target.value; setScriptDirty(true); });
  $('sbProjSubtitle').addEventListener('input', (e) => { p.subtitle = e.target.value; setScriptDirty(true); });
  $('sbProjThumbHeadline').addEventListener('input', (e) => {
    p.thumbnail = { ...(p.thumbnail || { badge: '2D SHORT DRAMA', colorGradePreset: 'pop_satire', setting: 'meeting_room' }), headline: e.target.value };
    setScriptDirty(true);
  });

  $('sbViewScorecardBtn')?.addEventListener('click', (ev) => {
    openScorecardModal(p.scriptScorecard, `Script Doctor: ${p.title}`, ev.currentTarget);
  });

  $('sbAddShotBtn').addEventListener('click', () => {
    const last = p.shots[p.shots.length - 1];
    const cloned = structuredClone(last);
    cloned.shotId = `s${String(p.shots.length + 1).padStart(2, '0')}`;
    cloned.audio = { ...(cloned.audio || {}), dialogueTh: '' };
    p.shots.push(cloned);
    setScriptDirty(true);
    renderStoryboardEditor();
  });

  area.querySelectorAll('[data-act-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.storyboardActFilter = btn.dataset.actFilter;
      renderStoryboardEditor();
    });
  });

  bindTensionNodeClicks();

  area.querySelectorAll('.shot-card').forEach((card) => {
    const idx = Number(card.dataset.shotIdx);
    const shot = p.shots[idx];

    const refreshShotPreview = () => {
      const col = card.querySelector(`[data-stage-col="${idx}"]`);
      if (col) col.innerHTML = buildShotStagePreviewHtml(shot, p, idx);
      const estEl = card.querySelector(`[data-est-sec="${idx}"]`);
      if (estEl) estEl.textContent = `~${estimateShotSeconds(shot).toFixed(1)}s`;
      const total = p.shots.reduce((acc, s) => acc + estimateShotSeconds(s), 0);
      const totalEl = $('sbTotalDurationPill');
      if (totalEl) totalEl.textContent = `ประมาณ ~${total.toFixed(1)}s`;
    };

    card.querySelector(`[data-toggle-pro="${idx}"]`)?.addEventListener('click', () => {
      if (state.expandedProShots.has(idx)) state.expandedProShots.delete(idx);
      else state.expandedProShots.add(idx);
      const drawer = card.querySelector(`[data-pro-drawer="${idx}"]`);
      const btn = card.querySelector(`[data-toggle-pro="${idx}"]`);
      const open = state.expandedProShots.has(idx);
      drawer?.classList.toggle('hidden', !open);
      btn?.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (btn) btn.lastElementChild.textContent = open ? 'ซ่อน' : 'เปิด';
    });

    card.querySelectorAll('[data-sf]').forEach((el) => {
      const field = el.dataset.sf;
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        setScriptDirty(true);
        if (field === 'dialogueTh') {
          shot.audio = shot.audio || {};
          shot.audio.dialogueTh = el.value;
          const len = el.value.trim().length;
          const cc = card.querySelector(`[data-cc="${idx}"]`);
          if (cc) {
            cc.textContent = `${len}/145 ตัวอักษร`;
            cc.classList.toggle('over', len > 145);
          }
          const audBtn = card.querySelector(`[data-audition="${idx}"]`);
          if (audBtn) audBtn.disabled = len === 0;
          const subPv = card.querySelector(`[data-pv-sub="${idx}"]`);
          if (subPv) {
            subPv.textContent = el.value.trim();
            subPv.classList.toggle('hidden', len === 0);
          }
          const estEl = card.querySelector(`[data-est-sec="${idx}"]`);
          if (estEl) estEl.textContent = `~${estimateShotSeconds(shot).toFixed(1)}s`;
          const total = p.shots.reduce((acc, s) => acc + estimateShotSeconds(s), 0);
          const totalEl = $('sbTotalDurationPill');
          if (totalEl) totalEl.textContent = `ประมาณ ~${total.toFixed(1)}s`;
        } else if (field === 'actorId') {
          shot.performance = shot.performance || {};
          shot.performance.actorId = el.value;
          refreshShotPreview();
        } else if (field === 'voiceEmotionTag') {
          shot.audio = shot.audio || {};
          shot.audio.voiceEmotionTag = el.value;
        } else if (field === 'sceneMode') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.sceneMode = el.value;
          refreshShotPreview();
        } else if (field === 'setting') {
          shot.setting = el.value;
          refreshShotPreview();
        } else if (field === 'actNumber') {
          shot.actNumber = Number(el.value);
          $('sbTensionSvg').innerHTML = buildTensionSvg(p.shots);
          bindTensionNodeClicks();
        } else if (field === 'emotionalTension') {
          shot.emotionalTension = Number(el.value);
          const tv = card.querySelector(`[data-tval="${idx}"]`);
          if (tv) tv.textContent = el.value;
          $('sbTensionSvg').innerHTML = buildTensionSvg(p.shots);
          bindTensionNodeClicks();
        } else if (field === 'locationSlate') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.locationSlate = el.value || undefined;
          const sl = card.querySelector(`[data-pv-slate="${idx}"]`);
          if (sl) {
            sl.textContent = el.value || '';
            sl.classList.toggle('hidden', !el.value);
          }
        } else if (field === 'impactText') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.impactText = el.value || undefined;
          const imp = card.querySelector(`[data-pv-impact="${idx}"]`);
          if (imp) {
            imp.textContent = el.value;
            imp.classList.toggle('hidden', !el.value);
          }
        } else if (field === 'hardSilenceDropSec') {
          shot.audio = shot.audio || {};
          shot.audio.hardSilenceDropSec = Number(el.value) || 0;
          refreshShotPreview();
        } else if (field === 'cameraMove') {
          shot.framing = shot.framing || {};
          shot.framing.cameraMove = el.value;
          refreshShotPreview();
        } else if (field === 'colorGradePreset') {
          shot.lighting = shot.lighting || {};
          shot.lighting.colorGradePreset = el.value;
          refreshShotPreview();
        } else if (field === 'timeOfDay') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.timeOfDay = el.value;
        } else if (field === 'weather') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.weather = el.value;
        } else if (field === 'transitionIn') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.transitionIn = el.value;
        } else if (field === 'sakugaFx') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.sakugaFx = el.value;
        } else if (field === 'acousticSpace') {
          shot.soundDesign = shot.soundDesign || {};
          shot.soundDesign.acousticSpace = el.value;
        } else if (field === 'audioTransition') {
          shot.audio = shot.audio || {};
          const prev = typeof shot.audio.transition === 'object' && shot.audio.transition ? shot.audio.transition : { overlapSec: 0 };
          shot.audio.transition = { ...prev, type: el.value, overlapSec: el.value === 'hard_cut' ? 0 : prev.overlapSec || 0.25 };
        } else if (field === 'bgmIntensity') {
          shot.audio = shot.audio || {};
          shot.audio.bgmIntensity = el.value;
        } else if (field === 'sfxStinger') {
          shot.audio = shot.audio || {};
          shot.audio.sfxStinger = el.value;
        }
      });
    });

    card.querySelectorAll('[data-kf]').forEach((el) => {
      const kField = el.dataset.kf;
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        if (!shot.dramaStage?.propInsert) return;
        shot.dramaStage.propInsert[kField] = el.value;
        setScriptDirty(true);
        if (kField === 'type') renderStoryboardEditor();
        else refreshShotPreview();
      });
    });

    card.querySelector(`[data-audition="${idx}"]`)?.addEventListener('click', async (ev) => {
      stopTableRead();
      const btn = ev.currentTarget;
      const text = shot.audio?.dialogueTh?.trim();
      if (!text) return;
      const actor = (p.actors || []).find((a) => a.id === shot.performance?.actorId);
      btn.disabled = true;
      btn.textContent = 'กำลังสร้าง...';
      try {
        const res = await apiJson('/api/audio/audition', {
          method: 'POST',
          body: JSON.stringify({
            text,
            voiceProfile: actor?.voiceProfile || 'young_male_tech',
            voiceEmotionTag: shot.audio?.voiceEmotionTag || 'calm',
            acousticSpace: shot.soundDesign?.acousticSpace || 'office_room',
            defaultVoice: $('sbRenderVoice').value,
            customVoiceId: actor?.customVoiceId,
          }),
        });
        const audio = $('auditionAudio');
        audio.src = `${res.audioUrl}?t=${Date.now()}`;
        await audio.play();
        toast(`เล่นเสียง ${actor?.name || 'ตัวละคร'} (${res.durationSec.toFixed(1)}s${res.cached ? ', แคช' : ''})`, 'ok');
      } catch (err) {
        toast(`สังเคราะห์เสียงไม่สำเร็จ: ${err.message}`, 'err');
      } finally {
        btn.disabled = false;
        btn.textContent = 'ฟังเสียง';
      }
    });

    card.querySelector(`[data-dup-shot="${idx}"]`)?.addEventListener('click', () => {
      const copy = structuredClone(shot);
      copy.shotId = `${shot.shotId}_copy`;
      p.shots.splice(idx + 1, 0, copy);
      setScriptDirty(true);
      renderStoryboardEditor();
    });

    card.querySelector(`[data-insert-after="${idx}"]`)?.addEventListener('click', () => {
      const next = structuredClone(shot);
      next.shotId = `s${String(p.shots.length + 1).padStart(2, '0')}`;
      next.audio = { ...(next.audio || {}), dialogueTh: '' };
      p.shots.splice(idx + 1, 0, next);
      setScriptDirty(true);
      renderStoryboardEditor();
    });

    card.querySelector(`[data-move-up="${idx}"]`)?.addEventListener('click', () => {
      if (idx <= 0) return;
      [p.shots[idx - 1], p.shots[idx]] = [p.shots[idx], p.shots[idx - 1]];
      setScriptDirty(true);
      renderStoryboardEditor();
    });

    card.querySelector(`[data-move-dn="${idx}"]`)?.addEventListener('click', () => {
      if (idx >= p.shots.length - 1) return;
      [p.shots[idx + 1], p.shots[idx]] = [p.shots[idx], p.shots[idx + 1]];
      setScriptDirty(true);
      renderStoryboardEditor();
    });

    card.querySelector(`[data-del-shot="${idx}"]`)?.addEventListener('click', () => {
      if (p.shots.length <= 1) return;
      p.shots.splice(idx, 1);
      setScriptDirty(true);
      renderStoryboardEditor();
    });
  });
}

function bindTensionNodeClicks() {
  const jump = (idx) => {
    if (state.storyboardActFilter !== 'all') {
      state.storyboardActFilter = 'all';
      renderStoryboardEditor();
    }
    const target = $(`shot-card-${idx}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.focus?.();
    }
  };

  $('sbTensionSvg')?.querySelectorAll('[data-jump-shot]').forEach((node) => {
    node.addEventListener('click', () => jump(Number(node.dataset.jumpShot)));
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        jump(Number(node.dataset.jumpShot));
      }
    });
  });
}

/* ==================== FULL-EPISODE TABLE READ PLAYER ==================== */
function stopTableRead() {
  state.tableRead.cancelled = true;
  state.tableRead.active = false;
  state.tableRead.currentIdx = -1;
  if (state.tableRead.skipNext) {
    state.tableRead.skipNext();
    state.tableRead.skipNext = null;
  }
  const audio = $('auditionAudio');
  if (audio) {
    audio.pause();
    audio.currentTime = 0;
  }
  $('tableReadDock')?.classList.add('hidden');
  document.querySelectorAll('.shot-card.playing-now').forEach((c) => c.classList.remove('playing-now'));
}

async function startFullTableRead() {
  const p = state.activeProject;
  if (!p || !Array.isArray(p.shots)) return;
  if (state.tableRead.active) {
    stopTableRead();
    return;
  }

  const speakingShots = p.shots
    .map((s, idx) => ({ shot: s, idx }))
    .filter(({ shot }) => Boolean(shot.audio?.dialogueTh?.trim()));

  if (!speakingShots.length) {
    toast('ไม่มีช็อตที่มีบทพูดสำหรับอ่านบททั้งตอน', 'warn');
    return;
  }

  state.tableRead.active = true;
  state.tableRead.cancelled = false;
  $('tableReadDock').classList.remove('hidden');

  const audio = $('auditionAudio');

  for (let i = 0; i < speakingShots.length; i++) {
    if (state.tableRead.cancelled) break;
    const { shot, idx } = speakingShots[i];
    const actor = (p.actors || []).find((a) => a.id === shot.performance?.actorId);
    const text = shot.audio.dialogueTh.trim();

    state.tableRead.currentIdx = idx;
    document.querySelectorAll('.shot-card.playing-now').forEach((c) => c.classList.remove('playing-now'));
    const card = $(`shot-card-${idx}`);
    if (card) {
      card.classList.add('playing-now');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    $('trHeading').textContent = `กำลังสังเคราะห์ช็อต #${idx + 1}: ${actor?.name || 'ตัวละคร'}`;
    $('trCounter').textContent = `${i + 1} / ${speakingShots.length}`;
    $('trDialogue').textContent = text;

    try {
      const res = await apiJson('/api/audio/audition', {
        method: 'POST',
        body: JSON.stringify({
          text,
          voiceProfile: actor?.voiceProfile || 'young_male_tech',
          voiceEmotionTag: shot.audio?.voiceEmotionTag || 'calm',
          acousticSpace: shot.soundDesign?.acousticSpace || 'office_room',
          defaultVoice: $('sbRenderVoice').value,
          customVoiceId: actor?.customVoiceId,
        }),
      });
      if (state.tableRead.cancelled) break;

      $('trHeading').textContent = `ช็อต #${idx + 1}: ${actor?.name || 'ตัวละคร'} (${shot.audio?.voiceEmotionTag || 'calm'})`;
      audio.src = `${res.audioUrl}?t=${Date.now()}`;

      await new Promise((resolve) => {
        const done = () => {
          audio.removeEventListener('ended', done);
          audio.removeEventListener('error', done);
          state.tableRead.skipNext = null;
          resolve();
        };
        state.tableRead.skipNext = () => {
          audio.pause();
          done();
        };
        audio.addEventListener('ended', done);
        audio.addEventListener('error', done);
        audio.play().catch(done);
      });
    } catch (err) {
      toast(`ช็อต #${idx + 1} เล่นเสียงไม่สำเร็จ: ${err.message}`, 'warn');
    }
  }

  const finishedCleanly = !state.tableRead.cancelled;
  stopTableRead();
  if (finishedCleanly) {
    toast('อ่านบททั้งตอนจบสมบูรณ์แล้ว', 'ok');
  }
}

async function saveActiveScript() {
  if (!state.activeProject) return;
  try {
    if (state.activeScriptName) {
      await apiJson(`/api/scripts/${encodeURIComponent(state.activeScriptName)}`, {
        method: 'PUT',
        body: JSON.stringify({ project: state.activeProject }),
      });
      toast(`บันทึก episodes/${state.activeScriptName} เรียบร้อยแล้ว`, 'ok');
    } else {
      const res = await apiJson('/api/scripts', {
        method: 'POST',
        body: JSON.stringify({ project: state.activeProject }),
      });
      state.activeScriptName = res.filename;
      toast(`สร้างไฟล์บทใหม่ episodes/${res.filename} แล้ว`, 'ok');
    }
    setScriptDirty(false);
    await loadScripts();
  } catch (err) {
    toast(`บันทึกบทไม่สำเร็จ: ${err.message}`, 'err');
  }
}

async function startCinemaRenderJob({ rawProject, scriptFilename }) {
  try {
    const fmtVal = $('sbRenderFormats')?.value || 'both';
    const formats = fmtVal === 'both' ? ['9:16', '16:9'] : [fmtVal];
    const data = await apiJson('/api/cinema/generate', {
      method: 'POST',
      body: JSON.stringify({
        rawProject,
        scriptFilename,
        formats,
        voice: $('sbRenderVoice')?.value || state.config?.settings?.defaultVoice,
        fps: Number($('sbRenderFps')?.value || 24),
      }),
    });
    toast('ส่งเข้าคิวเรนเดอร์ 2D Cinema แล้ว ติดตามความคืบหน้าได้ในคิวงาน', 'ok');
    attachJobStream(data.jobId);
    switchView('overview');
  } catch (err) {
    toast(`ส่งเรนเดอร์ไม่สำเร็จ: ${err.message}`, 'err');
  }
}

/* ==================== SCREENING ROOM (NATIVE BUTTON EPISODE CARDS) ==================== */
function renderGalleryGrid() {
  const grid = $('galEpisodesGrid');
  const q = state.gallerySearch.trim().toLowerCase();
  const fmt = state.galleryFormatFilter;

  const filtered = state.episodesList.filter((ep) => {
    const matchText =
      !q ||
      String(ep.title || '').toLowerCase().includes(q) ||
      String(ep.slug || '').toLowerCase().includes(q) ||
      String(ep.seriesId || '').toLowerCase().includes(q);
    const matchFmt =
      fmt === 'all' ||
      (fmt === 'dual' && ep.video9x16Url && ep.video16x9Url) ||
      (fmt === '9:16' && (ep.video9x16Url || ep.format === '9:16')) ||
      (fmt === '16:9' && (ep.video16x9Url || ep.format === '16:9'));
    return matchText && matchFmt;
  });

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <h4>ไม่พบวิดีโอที่ตรงกับตัวกรอง</h4>
        <p>ลองล้างคำค้นหาหรือเลือกตัวกรองทุกสัดส่วน</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered
    .map((ep) => {
      const isSelected = state.selectedEpisode?.slug === ep.slug;
      const sc = ep.scriptScorecard;
      return `
        <button type="button" class="ep-card ${isSelected ? 'active' : ''}" data-slug="${esc(ep.slug)}" aria-pressed="${isSelected ? 'true' : 'false'}">
          <div class="ep-thumb-wrap">
            ${ep.thumbnailUrl ? `<img src="${esc(ep.thumbnailUrl)}" width="320" height="180" alt="${esc(ep.title)}" loading="lazy" />` : `<div style="width:100%;height:100%;" aria-hidden="true"></div>`}
            <div class="ep-thumb-badges">
              <span class="tag mono" style="background:rgba(11,12,15,0.9);color:#F3F1EC;border-color:rgba(255,255,255,0.22);">${ep.video9x16Url && ep.video16x9Url ? '9:16 + 16:9' : esc(ep.format)}</span>
              ${sc ? `<span class="tag tag-ok mono">Grade ${esc(sc.grade)}</span>` : ''}
            </div>
          </div>
          <div class="ep-card-body">
            <div class="ep-card-title">${esc(ep.title)}</div>
            <div class="ep-card-meta">
              <span>${ep.durationSeconds || '?'}s | ${ep.shotsCount} ช็อต</span>
              <span class="mono">${ep.sizeMB} MB</span>
            </div>
          </div>
        </button>
      `;
    })
    .join('');

  grid.querySelectorAll('.ep-card').forEach((card) => {
    card.addEventListener('click', () => {
      const ep = state.episodesList.find((x) => x.slug === card.dataset.slug);
      if (ep) selectGalleryEpisode(ep);
    });
  });
}

function selectGalleryEpisode(ep) {
  state.selectedEpisode = ep;
  $('galTitle').textContent = ep.title;

  const hasBoth = Boolean(ep.video9x16Url && ep.video16x9Url);
  const isPortraitCapable = Boolean(ep.video9x16Url || ep.format === '9:16');
  $('galAspectSwitch').style.display = 'flex';
  $('galBtn9x16').classList.toggle('hidden', !hasBoth);
  $('galBtn16x9').classList.toggle('hidden', !hasBoth);
  $('galSafeZoneBtn').classList.toggle('hidden', !isPortraitCapable);

  if (ep.video9x16Url && state.galleryAspect === '9:16') {
    renderGalleryVideo(ep, '9:16');
  } else if (ep.video16x9Url) {
    renderGalleryVideo(ep, '16:9');
  } else {
    renderGalleryVideo(ep, ep.format === '9:16' ? '9:16' : '16:9');
  }

  renderGalleryGrid();

  const kit = ep.viralFandomKit;
  const sc = ep.scriptScorecard;
  const captionFull = kit ? `${kit.socialCaptionTh} ${(kit.hashtags || []).join(' ')}`.trim() : '';

  $('galViralKitArea').innerHTML = `
    <div style="text-align:left;">
      <div class="btn-row" style="margin-bottom:12px;">
        ${ep.video9x16Url ? `<a class="btn-link btn-primary btn-sm" href="/api/download/${encodeURIComponent(ep.slug)}/final_9x16.mp4" download>ดาวน์โหลด 9:16</a>` : ''}
        ${ep.video16x9Url ? `<a class="btn-link btn-secondary btn-sm" href="/api/download/${encodeURIComponent(ep.slug)}/final_16x9.mp4" download>ดาวน์โหลด 16:9</a>` : ''}
        ${!ep.video9x16Url && !ep.video16x9Url ? `<a class="btn-link btn-primary btn-sm" href="/api/download/${encodeURIComponent(ep.slug)}/final.mp4" download>ดาวน์โหลด MP4</a>` : ''}
        ${ep.thumb9x16Url ? `<a class="btn-link btn-ghost btn-sm" href="/api/download/${encodeURIComponent(ep.slug)}/thumbnail_9x16.png" download>ปก 9:16</a>` : ''}
        ${ep.thumb16x9Url ? `<a class="btn-link btn-ghost btn-sm" href="/api/download/${encodeURIComponent(ep.slug)}/thumbnail_16x9.png" download>ปก 16:9</a>` : ep.thumbnailUrl ? `<a class="btn-link btn-ghost btn-sm" href="/api/download/${encodeURIComponent(ep.slug)}/thumbnail.png" download>ปก PNG</a>` : ''}
        ${ep.scriptUrl ? `<button type="button" class="btn-ghost btn-sm" id="galOpenInStoryboardBtn">เปิดบทนี้ในกองถ่าย</button>` : ''}
        <button type="button" class="btn-danger btn-sm" id="galDeleteEpBtn">ลบวิดีโอ</button>
      </div>
      ${sc ? `<div style="margin-bottom:10px;"><button type="button" class="btn-ghost btn-xs" id="galOpenScoreBtn">คะแนนบท ${sc.overallScore}/100 (Grade ${esc(sc.grade)}) ดูกราฟ 8 ด้าน</button></div>` : ''}
      ${
        kit
          ? `
          <div class="dossier-sec">
            <h4>ชุดข้อความโพสต์ (TikTok / Reels / YouTube Shorts)</h4>
            <div class="kv-grid">
              <strong>Audio Hook:</strong><div>"${esc(kit.quotableAudioHookTh)}"</div>
              <strong>Pinned Comment:</strong><div>${esc(kit.pinnedCommentBaitTh)}</div>
              <strong>Easter Egg:</strong><div>${esc(kit.hiddenLoreEasterEgg)}</div>
              <strong>แคปชัน:</strong><div>${esc(captionFull)}</div>
            </div>
            <div class="btn-row" style="margin-top:10px;">
              <button type="button" class="btn-primary btn-sm" id="galCopyAllKitBtn">คัดลอกครบชุด</button>
              <button type="button" class="btn-secondary btn-sm" id="galCopyCapBtn">แคปชัน</button>
              <button type="button" class="btn-ghost btn-sm" id="galCopyPinBtn">ปักหมุด</button>
            </div>
          </div>
        `
          : `<div class="dossier-sec"><div style="font-size:13px;color:var(--muted);">ตอนนี้ยังไม่มีชุดข้อความโพสต์ กดเปิดบทนี้ในกองถ่ายแล้วกดเกลาบทเพื่อสร้างชุดข้อความได้</div></div>`
      }
      ${ep.thumbnailUrl ? `<div style="margin-top:12px;"><div style="font-size:12.5px;color:var(--muted);margin-bottom:6px;">ภาพปก (Thumbnail)</div><img src="${esc(ep.thumbnailUrl)}?t=${Date.now()}" width="480" height="270" alt="ภาพปก ${esc(ep.title)}" style="width:100%;height:auto;max-height:220px;object-fit:contain;border-radius:8px;border:1px solid var(--border);background:var(--bg-stage);" /></div>` : ''}
    </div>
  `;

  $('galOpenScoreBtn')?.addEventListener('click', (ev) => openScorecardModal(sc, ep.title, ev.currentTarget));

  $('galOpenInStoryboardBtn')?.addEventListener('click', async () => {
    try {
      const proj = await apiJson(ep.scriptUrl);
      if (!Array.isArray(proj.shots)) {
        toast('ไฟล์นี้เป็นรูปแบบเก่าที่ไม่มีโครงสร้าง shots', 'warn');
        return;
      }
      state.activeScriptName = null;
      state.activeProject = proj;
      setScriptDirty(true);
      renderStoryboardEditor();
      switchView('storyboard');
      toast(`นำบท "${proj.title}" เข้ากองถ่ายแล้ว กดบันทึกเพื่อเก็บลง episodes/`, 'ok');
    } catch (err) {
      toast(`โหลดบทจากวิดีโอไม่สำเร็จ: ${err.message}`, 'err');
    }
  });

  $('galCopyAllKitBtn')?.addEventListener('click', () => {
    const bundle = `${ep.title}\n\nแคปชัน:\n${captionFull}\n\nคอมเมนต์ปักหมุด:\n${kit.pinnedCommentBaitTh}\n\nAudio Hook:\n"${kit.quotableAudioHookTh}"\n\nEaster Egg:\n${kit.hiddenLoreEasterEgg}`;
    copyText(bundle, 'ชุดข้อความแจกจ่ายครบชุด');
  });
  $('galCopyCapBtn')?.addEventListener('click', () => copyText(captionFull, 'แคปชันโพสต์'));
  $('galCopyPinBtn')?.addEventListener('click', () => copyText(kit.pinnedCommentBaitTh, 'คอมเมนต์ปักหมุด'));
  $('galDeleteEpBtn')?.addEventListener('click', async () => {
    if (!confirm(`ยืนยันลบโฟลเดอร์เรนเดอร์ "${ep.title}" (${ep.slug}) ออกจาก output/?`)) return;
    await apiJson(`/api/episodes/${encodeURIComponent(ep.slug)}`, { method: 'DELETE' });
    toast('ลบโฟลเดอร์วิดีโอแล้ว', 'warn');
    state.selectedEpisode = null;
    $('galPlayerArea').innerHTML = '<div class="empty-state"><h4>เลือกวิดีโอจากคลังด้านล่างเพื่อพรีวิว</h4></div>';
    await Promise.all([loadEpisodes(), loadHealth()]);
  });
}

function renderGalleryVideo(ep, aspect) {
  state.galleryAspect = aspect;
  $('galBtn9x16').classList.toggle('active', aspect === '9:16');
  $('galBtn16x9').classList.toggle('active', aspect === '16:9');
  $('galSafeZoneBtn').classList.toggle('hidden', aspect !== '9:16');
  $('galSafeZoneBtn').classList.toggle('active', state.gallerySafeZone);
  $('galSafeZoneBtn').setAttribute('aria-pressed', state.gallerySafeZone ? 'true' : 'false');

  const src =
    aspect === '9:16'
      ? ep.video9x16Url || ep.videoUrl
      : ep.video16x9Url || ep.videoUrl;

  const safeZoneHtml =
    aspect === '9:16' && state.gallerySafeZone
      ? `
        <div class="safezone-overlay" aria-hidden="true">
          <div class="sz-top">TOP UI SAFE ZONE</div>
          <div class="sz-right"><span>LIKE</span><span>CMT</span><span>SAVE</span><span>SHARE</span></div>
          <div class="sz-bottom">CAPTION &amp; AUDIO SAFE ZONE</div>
        </div>
      `
      : '';

  const stageInner =
    aspect === '9:16'
      ? `
        <div class="phone-bezel">
          <div class="phone-notch" aria-hidden="true"></div>
          <div class="phone-screen-wrap">
            <video id="galVideoEl" controls playsinline width="278" height="494" ${state.galleryLoop ? 'loop' : ''} src="${esc(src)}?t=${Date.now()}"></video>
            ${safeZoneHtml}
          </div>
        </div>
      `
      : `<video id="galVideoEl" controls playsinline width="960" height="540" ${state.galleryLoop ? 'loop' : ''} src="${esc(src)}?t=${Date.now()}"></video>`;

  $('galPlayerArea').innerHTML = `
    <div class="video-stage">${stageInner}</div>
    <div class="player-controls-bar">
      <div class="btn-row">
        <span style="font-size:12.5px;color:var(--muted);">ความเร็วเล่น:</span>
        ${[0.75, 1, 1.25, 1.5]
          .map(
            (spd) =>
              `<button type="button" class="btn-ghost btn-xs ${state.gallerySpeed === spd ? 'active' : ''}" data-vid-speed="${spd}">${spd}x</button>`
          )
          .join('')}
        <button type="button" class="btn-ghost btn-xs ${state.galleryLoop ? 'active' : ''}" id="galLoopBtn" aria-pressed="${state.galleryLoop ? 'true' : 'false'}">เล่นวนซ้ำ</button>
      </div>
      <span class="mono" style="font-size:12px;color:var(--muted);">${esc(aspect)} | ${ep.durationSeconds || '?'}s | ${ep.sizeMB} MB</span>
    </div>
  `;

  const vid = $('galVideoEl');
  if (vid) vid.playbackRate = state.gallerySpeed;

  $('galPlayerArea').querySelectorAll('[data-vid-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.gallerySpeed = Number(btn.dataset.vidSpeed);
      if (vid) vid.playbackRate = state.gallerySpeed;
      $('galPlayerArea').querySelectorAll('[data-vid-speed]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  $('galLoopBtn')?.addEventListener('click', () => {
    state.galleryLoop = !state.galleryLoop;
    if (vid) vid.loop = state.galleryLoop;
    $('galLoopBtn').classList.toggle('active', state.galleryLoop);
    $('galLoopBtn').setAttribute('aria-pressed', state.galleryLoop ? 'true' : 'false');
  });
}

/* ==================== SYSTEM SETTINGS & PAINTED ASSET STUDIO ==================== */
function populateSettingsForm(s) {
  if (!s) return;
  $('setLlmProvider').value = s.defaultLlmProvider || 'gemini';
  $('setLlmModel').value = s.defaultLlmModel || '';
  $('setFallbackModels').value =
    s.fallbackModelsCsv || 'gemini-3.8-flash,gemini-3.7-flash,gemini-3.5-flash-lite';
  if (s.defaultVoice) $('setDefaultVoice').value = s.defaultVoice;
  if (s.defaultDirectorStyle) $('setDefaultDirectorStyle').value = s.defaultDirectorStyle;
  $('setDefaultSecondaryStyle').value = s.defaultSecondaryStyle || '';
  const fmts = Array.isArray(s.defaultFormats) ? s.defaultFormats : ['9:16', '16:9'];
  $('setDefaultFormats').value = fmts.length >= 2 ? 'both' : fmts[0] || 'both';
  $('setDefaultFps').value = String(s.defaultFps || 24);
  $('setTargetSeconds').value = s.defaultTargetSeconds || 65;
  $('setMinScore').value = s.minGreenlightScore || 85;
  $('setConcurrency').value = s.renderConcurrency || 2;
  $('setAutoRewrite').checked = s.autoRewritePass !== false;
}

function populateAssetSeriesFilter() {
  const sel = $('assetSeriesFilter');
  if (!sel) return;
  const seriesSet = new Set([
    ...(state.assets.sprites || []).map((x) => x.series),
    ...(state.assets.sets || []).map((x) => x.series),
  ]);
  const current = sel.value || 'all';
  sel.innerHTML =
    '<option value="all">ทุกซีรีส์</option>' +
    Array.from(seriesSet)
      .sort()
      .map((s) => `<option value="${esc(s)}">${esc(s)}</option>`)
      .join('');
  sel.value = seriesSet.has(current) ? current : 'all';
}

function renderAssetsGallery() {
  const box = $('sysAssetsGallery');
  const q = state.assetSearch.trim().toLowerCase();
  const sFilter = state.assetSeriesFilter;
  const tFilter = state.assetTypeFilter;

  const sprites = (state.assets.sprites || []).filter(
    (sp) =>
      (tFilter === 'all' || tFilter === 'sprites') &&
      (sFilter === 'all' || sp.series === sFilter) &&
      (!q || sp.name.toLowerCase().includes(q) || sp.series.toLowerCase().includes(q))
  );

  const sets = (state.assets.sets || []).filter(
    (st) =>
      (tFilter === 'all' || tFilter === 'sets') &&
      (sFilter === 'all' || st.series === sFilter) &&
      (!q || st.name.toLowerCase().includes(q) || st.series.toLowerCase().includes(q))
  );

  if (!sprites.length && !sets.length) {
    box.innerHTML = '<div class="empty-state"><h4>ไม่พบไฟล์ภาพที่ตรงเงื่อนไข</h4><p>ลองล้างคำค้นหาหรือตรวจสอบไฟล์ใน public/cinema/</p></div>';
    return;
  }

  let html = '';
  if (sprites.length) {
    html += `
      <h3 style="margin:0 0 8px;font-size:14.5px;">สไปรต์ตัวละคร (${sprites.length} ภาพ, คลิกเพื่อขยายและคัดลอก Path)</h3>
      <div class="assets-grid" style="margin-bottom:20px;">
        ${sprites
          .map(
            (sp) => `
          <button type="button" class="asset-tile" data-asset-rel="${esc(sp.relPath)}">
            <img src="${esc(sp.url)}" width="240" height="180" alt="${esc(sp.name)}" loading="lazy" />
            <div class="asset-caption">
              <div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(sp.name)}</div>
              <div style="color:var(--muted);font-size:11.5px;">${esc(sp.series)}${sp.hasV7Rig ? ' | v7 Rig' : ''}</div>
            </div>
          </button>
        `
          )
          .join('')}
      </div>
    `;
  }

  if (sets.length) {
    html += `
      <h3 style="margin:0 0 8px;font-size:14.5px;">ฉากพื้นหลังวาด (Painted Sets, ${sets.length} ภาพ)</h3>
      <div class="assets-grid">
        ${sets
          .map(
            (st) => `
          <button type="button" class="asset-tile set-tile" data-asset-rel="${esc(st.relPath)}">
            <img src="${esc(st.url)}" width="320" height="180" alt="${esc(st.name)}" loading="lazy" />
            <div class="asset-caption">
              <div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(st.name)}</div>
              <div style="color:var(--muted);font-size:11.5px;">${esc(st.series)}</div>
            </div>
          </button>
        `
          )
          .join('')}
      </div>
    `;
  }

  box.innerHTML = html;

  box.querySelectorAll('[data-asset-rel]').forEach((tile) => {
    tile.addEventListener('click', () => {
      const rel = tile.dataset.assetRel;
      const found = [...(state.assets.sprites || []), ...(state.assets.sets || [])].find((x) => x.relPath === rel);
      if (found) openAssetLightbox(found, tile);
    });
  });
}

/* ==================== DIALOGS: LIGHTBOX, SCORECARD & COMMAND PALETTE ==================== */
function openAssetLightbox(asset, triggerEl = null) {
  state.lastFocusedEl = triggerEl || document.activeElement;
  state.lightboxAsset = asset;
  $('lbTitle').textContent = asset.name;
  $('lbImage').src = asset.url;
  $('lbImage').alt = asset.name;
  const isSet = asset.relPath.includes('/sets/');
  $('lbImageWrap').classList.toggle('checker-bg', !isSet);
  $('lbMeta').innerHTML = `
    <span class="tag">${esc(asset.series)}</span>
    <code>${esc(asset.relPath)}</code>
    ${asset.hasV7Rig ? '<span class="tag tag-ok">Live2D v7 Rig</span>' : ''}
  `;
  $('assetLightboxModal').classList.remove('hidden');
  $('lbCloseBtn')?.focus();
}

function openScorecardModal(scorecard, title, triggerEl = null) {
  if (!scorecard) return;
  state.lastFocusedEl = triggerEl || document.activeElement;
  $('scModalTitle').textContent = title || 'รายงาน Script Doctor 8 ด้าน';
  $('scModalBody').innerHTML = renderScorecardBlock(scorecard, title || 'Script Doctor');
  $('scorecardModal').classList.remove('hidden');
  $('scModalCloseBtn')?.focus();
}

function closeAllModals(restoreFocus = true) {
  const anyOpen =
    !$('cmdPaletteModal')?.classList.contains('hidden') ||
    !$('assetLightboxModal')?.classList.contains('hidden') ||
    !$('scorecardModal')?.classList.contains('hidden');

  $('cmdPaletteModal')?.classList.add('hidden');
  $('assetLightboxModal')?.classList.add('hidden');
  $('scorecardModal')?.classList.add('hidden');
  closeMobileNav(restoreFocus);

  if (restoreFocus && anyOpen && state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
    state.lastFocusedEl.focus();
    state.lastFocusedEl = null;
  }
}

function buildCommandPaletteItems(query) {
  const q = query.trim().toLowerCase();
  const items = [
    { label: 'ไปหน้า ภาพรวมและคิวงาน', sub: 'โต๊ะงานหลัก (กด 1)', action: () => switchView('overview') },
    { label: 'ไปหน้า ห้องเขียนบท', sub: 'Writers’ Room (กด 2)', action: () => switchView('writers') },
    { label: 'ไปหน้า เล่าเรื่องให้ความรู้ (Knowledge Studio)', sub: '4 แนวทางและ 5 การ์ดอินโฟกราฟิก (กด 3)', action: () => switchView('knowledge') },
    { label: 'สร้างจักรวาลซีรีส์ใหม่', sub: 'ห้องเขียนบท: Series Forge', action: () => { switchWritersTab('series'); switchView('writers'); } },
    { label: 'ไปหน้า คัมภีร์ซีรีส์และตัวละคร', sub: 'Series Bible Studio (กด 4)', action: () => switchView('series') },
    { label: 'ไปหน้า กองถ่ายและแก้บทช็อต', sub: 'Storyboard NLE (กด 5)', action: () => switchView('storyboard') },
    { label: 'ไปหน้า โรงฉายและชุดแจกจ่าย', sub: 'Screening Room (กด 6)', action: () => switchView('gallery') },
    { label: 'ไปหน้า ตั้งค่าระบบและคลังภาพ', sub: 'System Settings & Assets (กด 7)', action: () => switchView('system') },
    { label: 'สลับโหมดสี (ห้องมืด / โต๊ะไฟ)', sub: 'เปลี่ยนธีมสีหน้าจอทันที', action: () => toggleTheme() },
    { label: 'ทดสอบเชื่อมต่อโมเดลภาษา (LLM Ping)', sub: 'ตรวจสอบการตอบสนองของ API', action: () => runLlmPingTest() },
  ];

  state.scriptsList.forEach((s) => {
    items.push({
      label: `เปิดบท: ${s.title}`,
      sub: `episodes/${s.filename} | ${s.shotsCount} ช็อต${s.grade ? ` | Grade ${s.grade}` : ''}`,
      action: async () => {
        await loadScriptIntoStoryboard(s.filename);
        switchView('storyboard');
      },
    });
  });

  state.seriesList.forEach((b) => {
    items.push({
      label: `เปิดซีรีส์: ${b.seriesTitle}`,
      sub: `${b.seriesId} | ${(b.recurringActors || []).length} ตัวละคร`,
      action: () => {
        selectSeriesById(b.seriesId);
        switchView('series');
      },
    });
  });

  state.episodesList.forEach((ep) => {
    items.push({
      label: `ดูวิดีโอ: ${ep.title}`,
      sub: `${ep.slug} | ${ep.sizeMB} MB`,
      action: () => {
        selectGalleryEpisode(ep);
        switchView('gallery');
      },
    });
  });

  return items.filter((it) => !q || it.label.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q)).slice(0, 14);
}

function renderCommandPaletteResults() {
  const list = buildCommandPaletteItems($('cmdPaletteInput').value);
  state.cmdItems = list;
  if (state.cmdSelectedIdx >= list.length) state.cmdSelectedIdx = 0;

  const box = $('cmdPaletteResults');
  if (!list.length) {
    box.innerHTML = '<div class="empty-state" style="padding:18px;">ไม่พบคำสั่งหรือไฟล์ที่ค้นหา</div>';
    return;
  }

  box.innerHTML = list
    .map(
      (it, idx) => `
      <button type="button" class="cmd-item ${idx === state.cmdSelectedIdx ? 'selected' : ''}" data-cmd-idx="${idx}">
        <div>
          <div style="font-weight:700;font-size:13.5px;">${esc(it.label)}</div>
          <div class="cmd-item-sub">${esc(it.sub)}</div>
        </div>
        <kbd>Enter</kbd>
      </button>
    `
    )
    .join('');

  box.querySelectorAll('.cmd-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.cmdItems[Number(btn.dataset.cmdIdx)];
      closeAllModals(false);
      item?.action();
    });
  });
}

function openCommandPalette(triggerEl = null) {
  state.lastFocusedEl = triggerEl || document.activeElement;
  $('cmdPaletteModal').classList.remove('hidden');
  $('cmdPaletteInput').value = '';
  state.cmdSelectedIdx = 0;
  renderCommandPaletteResults();
  setTimeout(() => $('cmdPaletteInput').focus(), 20);
}

async function runLlmPingTest() {
  const box = $('sysPingResult');
  if (box) {
    box.classList.remove('hidden');
    box.textContent = 'กำลังทดสอบเชื่อมต่อโมเดล...';
  }
  toast('กำลังทดสอบเชื่อมต่อโมเดลภาษา...', 'info');
  try {
    const res = await apiJson('/api/system/test-llm', {
      method: 'POST',
      body: JSON.stringify({
        llmProvider: $('setLlmProvider')?.value,
        llmModel: $('setLlmModel')?.value.trim() || undefined,
      }),
    });
    if (box) box.textContent = `เชื่อมต่อสำเร็จ (${res.provider}/${res.model}, ${res.latencyMs}ms)`;
    toast(`เชื่อมต่อสำเร็จ (${res.provider}/${res.model}, ${res.latencyMs}ms)`, 'ok');
  } catch (err) {
    if (box) box.textContent = `เชื่อมต่อไม่สำเร็จ: ${err.message}`;
    toast(`เชื่อมต่อไม่สำเร็จ: ${err.message}`, 'err');
  }
}

/* ==================== ANTIGRAVITY TWO-WAY BRIDGE ==================== */
async function loadAntigravityBridge() {
  try {
    const data = await apiJson('/api/antigravity/status');
    const stEl = $('agyBridgeStatus');
    const listEl = $('agyConvList');
    if (stEl) {
      const pluginPill = data.pluginInstalled
        ? '<span class="tag tag-ok">Plugin: sakugaforge ติดตั้งแล้ว</span>'
        : '<span class="tag tag-warn">Plugin: ยังไม่พบ</span>';
      const livePill = data.liveConnected
        ? '<span class="tag tag-ok">Antigravity เชื่อมต่อสด</span>'
        : '<span class="tag">Standalone Mode</span>';
      stEl.innerHTML = `<div class="btn-row">${pluginPill}${livePill}</div>`;
    }
    if (listEl) {
      const convs = data.conversations || [];
      if (!convs.length) {
        listEl.innerHTML =
          '<div class="job-meta" style="padding:4px 0;">แชทล่าสุดใน Antigravity จะแสดงที่นี่เมื่อเปิดเชื่อมต่อ</div>';
      } else {
        listEl.innerHTML = convs
          .slice(0, 5)
          .map((c) => {
            const running = c.runState === 'RUN_STATE_RUNNING';
            return `<div class="job-card" style="padding:8px 10px;">
              <div class="job-head" style="margin:0;">
                <span class="job-title" style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.title)}</span>
                <span class="tag ${running ? 'tag-warn' : 'tag-ok'}">${running ? 'กำลังทำงาน' : 'พร้อม'}</span>
              </div>
            </div>`;
          })
          .join('');
      }
    }
  } catch {
    // ignore optional bridge fetch error
  }
}

async function dispatchToAntigravity(promptText, title) {
  try {
    const res = await apiJson('/api/antigravity/dispatch', {
      method: 'POST',
      body: JSON.stringify({ prompt: promptText, title }),
    });
    if (res.ok) {
      toast('ส่งคำสั่งเปิดงานใหม่ใน Antigravity เรียบร้อยแล้ว', 'ok');
      loadAntigravityBridge();
    } else if (res.offline) {
      await copyText(promptText, 'คำสั่งสำหรับ Antigravity');
    }
  } catch (err) {
    toast(`ส่งงานไป Antigravity ไม่สำเร็จ: ${err.message}`, 'err');
  }
}

/* ==================== WIRE EVENT LISTENERS ==================== */
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('.subtab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchWritersTab(btn.dataset.wtab));
});

document.querySelectorAll('[data-jump]').forEach((el) => {
  el.addEventListener('click', () => {
    if (el.dataset.wmode) switchWritersTab(el.dataset.wmode);
    switchView(el.dataset.jump);
  });
});

$('themeToggleBtn')?.addEventListener('click', toggleTheme);
$('sidebarCollapseBtn')?.addEventListener('click', toggleSidebarCollapse);
$('mobileMenuBtn')?.addEventListener('click', () => {
  const open = $('appShell').classList.toggle('mobile-nav-open');
  $('mobileMenuBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
});
$('sidebarBackdrop')?.addEventListener('click', () => closeMobileNav(true));

$('openCmdPaletteBtn')?.addEventListener('click', (ev) => openCommandPalette(ev.currentTarget));
$('cmdPaletteInput')?.addEventListener('input', () => {
  state.cmdSelectedIdx = 0;
  renderCommandPaletteResults();
});
$('cmdPaletteInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    state.cmdSelectedIdx = (state.cmdSelectedIdx + 1) % Math.max(1, state.cmdItems.length);
    renderCommandPaletteResults();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    state.cmdSelectedIdx = (state.cmdSelectedIdx - 1 + state.cmdItems.length) % Math.max(1, state.cmdItems.length);
    renderCommandPaletteResults();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const item = state.cmdItems[state.cmdSelectedIdx];
    closeAllModals(false);
    item?.action();
  }
});

['cmdPaletteModal', 'assetLightboxModal', 'scorecardModal'].forEach((id) => {
  $(id)?.addEventListener('click', (e) => {
    if (e.target === $(id)) closeAllModals(true);
  });
});
$('lbCloseBtn')?.addEventListener('click', () => closeAllModals(true));
$('scModalCloseBtn')?.addEventListener('click', () => closeAllModals(true));
$('lbToggleCheckerBtn')?.addEventListener('click', () => $('lbImageWrap')?.classList.toggle('checker-bg'));
$('lbCopyPathBtn')?.addEventListener('click', () => {
  if (state.lightboxAsset) copyText(state.lightboxAsset.relPath, 'Path ไฟล์ภาพ');
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if ($('cmdPaletteModal').classList.contains('hidden')) openCommandPalette();
    else closeAllModals(true);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    if (state.view === 'storyboard' && state.activeProject) {
      e.preventDefault();
      saveActiveScript();
    } else if (state.view === 'series' && state.workingBible) {
      e.preventDefault();
      saveWorkingSeriesBible();
    }
    return;
  }
  if (e.key === 'Escape') {
    closeAllModals(true);
    return;
  }
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (!e.ctrlKey && !e.metaKey && !e.altKey && !['input', 'textarea', 'select'].includes(tag)) {
    const viewByKey = {
      '1': 'overview',
      '2': 'writers',
      '3': 'knowledge',
      '4': 'series',
      '5': 'storyboard',
      '6': 'gallery',
      '7': 'system',
    };
    if (viewByKey[e.key]) switchView(viewByKey[e.key]);
  }
});

$('quickKnowledgeBtn')?.addEventListener('click', () => switchView('knowledge'));
$('quickNewEpisodeBtn')?.addEventListener('click', () => {
  switchWritersTab('episode');
  switchView('writers');
});
$('liveJobPill')?.addEventListener('click', () => switchView('overview'));
$('globalRefreshBtn')?.addEventListener('click', () => {
  bootstrap();
  toast('รีเฟรชข้อมูลสตูดิโอทั้งหมดแล้ว', 'ok');
});
$('refreshJobsBtn')?.addEventListener('click', loadJobs);
$('clearDoneJobsBtn')?.addEventListener('click', async () => {
  const res = await apiJson('/api/jobs', { method: 'DELETE' });
  toast(`ล้างคิวงานที่เสร็จแล้ว ${res.cleared} รายการ`, 'ok');
  loadJobs();
});
$('overviewTestLlmBtn')?.addEventListener('click', runLlmPingTest);
$('sysTestLlmBtn')?.addEventListener('click', runLlmPingTest);
$('sysRefreshHealthBtn')?.addEventListener('click', loadHealth);
$('sysClearAuditionsBtn')?.addEventListener('click', async () => {
  try {
    const res = await apiJson('/api/system/clear-auditions', { method: 'POST' });
    toast(`ล้างแคชเสียง Audition ${res.clearedFiles} ไฟล์ (คืนพื้นที่ ${res.freedMB} MB)`, 'ok');
    loadHealth();
  } catch (err) {
    toast(`ล้างแคชไม่สำเร็จ: ${err.message}`, 'err');
  }
});
$('sysRefreshAssetsBtn')?.addEventListener('click', loadAssets);
$('galRefreshBtn')?.addEventListener('click', loadEpisodes);
$('seriesNewForgeBtn')?.addEventListener('click', () => {
  switchWritersTab('series');
  switchView('writers');
});
$('seriesSearchInput')?.addEventListener('input', (e) => {
  state.seriesSearch = e.target.value;
  renderSeriesMaster();
});

$('wrPrimaryStyle')?.addEventListener('change', () => {
  renderDirectorDnaCards();
  renderDirectorDnaInspector();
});
$('wrSecondaryStyle')?.addEventListener('change', renderDirectorDnaInspector);

document.querySelectorAll('[data-concept-idea]').forEach((chip) => {
  chip.addEventListener('click', () => {
    $('wrConceptInput').value = chip.dataset.conceptIdea;
    $('wrConceptInput').focus();
  });
});

document.querySelectorAll('[data-premise-idea]').forEach((chip) => {
  chip.addEventListener('click', () => {
    $('wrPremiseInput').value = chip.dataset.premiseIdea;
    $('wrPremiseInput').focus();
  });
});

document.querySelectorAll('[data-kn-topic]').forEach((chip) => {
  chip.addEventListener('click', () => {
    $('knTopicInput').value = chip.dataset.knTopic;
    if (chip.dataset.knFormat) {
      state.selectedKnowledgeFormat = chip.dataset.knFormat;
      renderKnowledgeFormatCards();
    }
    state.lastResearchDossier = null;
    state.lastResearchRawInput = '';
    updateKnowledgeUrlDetector();
    $('knTopicInput').focus();
  });
});

$('knTopicInput')?.addEventListener('input', () => {
  updateKnowledgeUrlDetector();
});

$('knSourceUrlsInput')?.addEventListener('input', () => {
  updateKnowledgeUrlDetector();
});

document.querySelectorAll('[data-agy-preset]').forEach((chip) => {
  chip.addEventListener('click', () => {
    $('agyPromptInput').value = chip.dataset.agyPreset;
    $('agyPromptInput').focus();
  });
});

$('knOpenPqcShowcaseBtn')?.addEventListener('click', async () => {
  const showcase =
    state.scriptsList.find((s) => s.filename === 'knowledge-pqc-quantum-lock-60s.json') ||
    state.scriptsList.find((s) => s.isKnowledge);
  if (!showcase) {
    toast('ยังไม่พบตอนตัวอย่างข่าว PQC ใน episodes/', 'warn');
    return;
  }
  await loadScriptIntoStoryboard(showcase.filename);
  switchView('storyboard');
  toast(`เปิดตอนตัวอย่างข่าว "${showcase.title}" ในกองถ่ายแล้ว`, 'ok');
});

$('knOpenShowcaseBtn')?.addEventListener('click', async () => {
  const showcase =
    state.scriptsList.find((s) => s.filename === 'knowledge-dopamine-casino-60s.json') ||
    state.scriptsList.find((s) => s.isKnowledge);
  if (!showcase) {
    toast('ยังไม่พบตอนตัวอย่างใน episodes/', 'warn');
    return;
  }
  await loadScriptIntoStoryboard(showcase.filename);
  switchView('storyboard');
  toast(`เปิดตอนตัวอย่าง "${showcase.title}" ในกองถ่ายแล้ว`, 'ok');
});

$('knResearchPreviewBtn')?.addEventListener('click', async () => {
  const rawInput = $('knTopicInput')?.value.trim() || '';
  if (!rawInput) {
    toast('กรุณาวางข้อความข่าว ลิงก์ หรือพิมพ์หัวข้อก่อนเริ่มค้นคว้า', 'warn');
    return;
  }
  const extraUrls = extractClientUrls($('knSourceUrlsInput')?.value || '');
  const btn = $('knResearchPreviewBtn');
  btn.disabled = true;
  btn.textContent = 'กำลังค้นคว้าข่าวและเว็บ...';
  $('knDossierCard').innerHTML = `
    <div class="empty-state">
      <h4>กำลังดึงเนื้อหาข่าวและค้นคว้าความรู้เบื้องหลัง...</h4>
      <p>Stage 0-R กำลังอ่านลิงก์ข่าว ค้นหาบริบททางวิทยาศาสตร์/เทคโนโลยี และสังเคราะห์ไทม์ไลน์ให้พร้อมเขียนบท</p>
    </div>
  `;
  try {
    const data = await apiJson('/api/knowledge/research', {
      method: 'POST',
      body: JSON.stringify({
        rawInput,
        extraUrls,
        audienceLevel: $('knAudienceSelect')?.value || 'curious',
      }),
    });
    state.lastResearchDossier = data.dossier;
    state.lastResearchRawInput = rawInput;
    if (data.formattedFacts && $('knFactsInput')) {
      $('knFactsInput').value = data.formattedFacts;
    }
    if (data.dossier?.recommendedFormat) {
      state.selectedKnowledgeFormat = data.dossier.recommendedFormat;
      renderKnowledgeFormatCards();
    }
    renderNewsResearchPreview(data.dossier);
    toast(
      `ค้นคว้าเสร็จแล้ว พบ ${(data.dossier?.sources || []).length} แหล่งอ้างอิง และเติมข้อมูลลงช่องข้อเท็จจริงแล้ว`,
      'ok'
    );
  } catch (err) {
    $('knDossierCard').innerHTML = `
      <div class="empty-state">
        <h4>ค้นคว้าข่าวไม่สำเร็จ</h4>
        <p>${esc(err.message)}</p>
      </div>
    `;
    toast(`ค้นคว้าไม่สำเร็จ: ${err.message}`, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'ค้นคว้าและดูแฟ้มข้อมูลก่อน';
  }
});

$('knRunBtn')?.addEventListener('click', async () => {
  const topic = $('knTopicInput').value.trim();
  if (!topic) {
    toast('กรุณากรอกหัวข้อความรู้หรือวางข้อความข่าวก่อนเริ่มสร้างบท', 'warn');
    return;
  }
  const extraUrls = extractClientUrls($('knSourceUrlsInput')?.value || '');
  const enableResearch = $('knEnableResearchCheck')?.checked !== false;
  const prefetchedDossier =
    state.lastResearchDossier && state.lastResearchRawInput === topic
      ? state.lastResearchDossier
      : undefined;

  try {
    const data = await apiJson('/api/writers-room/jobs/knowledge', {
      method: 'POST',
      body: JSON.stringify({
        topic,
        knowledgeFormat: state.selectedKnowledgeFormat || 'anime_edu_mythbuster',
        secondaryStyle: $('knSecondaryStyle')?.value || undefined,
        audienceLevel: $('knAudienceSelect')?.value || 'curious',
        hookAngle: $('knHookSelect')?.value || 'myth_buster',
        customFacts: $('knFactsInput')?.value.trim() || undefined,
        enableResearch,
        sourceUrls: extraUrls.length ? extraUrls : undefined,
        prefetchedDossier,
        seriesId: $('knSeriesSelect')?.value || undefined,
        targetSeconds: Number($('knDurationSelect')?.value) || 65,
        minScriptScore: Number($('knMinScoreSelect')?.value) || 85,
        enableRewritePass: $('knAutoRewriteCheck')?.checked !== false,
        saveToLibrary: true,
      }),
    });
    toast(
      enableResearch
        ? 'เริ่มค้นคว้าข่าวและสร้างบทอนิเมะ 2D แล้ว ติดตามความคืบหน้าทางด้านขวา'
        : 'เริ่มสร้างบทคลิปให้ความรู้ 6 ขั้นตอนแล้ว',
      'ok'
    );
    startWrElapsedTimer();
    attachJobStream(data.jobId);
  } catch (err) {
    toast(err.message, 'err');
  }
});

$('wrRunEpisodeBtn')?.addEventListener('click', async () => {
  const concept = $('wrConceptInput').value.trim();
  if (!concept) {
    toast('กรุณากรอกพล็อตตอนก่อนเริ่มสร้างบท', 'warn');
    return;
  }
  try {
    const data = await apiJson('/api/writers-room/jobs/episode', {
      method: 'POST',
      body: JSON.stringify({
        concept,
        seriesId: $('wrSeriesSelect').value || undefined,
        episodeNumber: $('wrEpNumInput').value ? Number($('wrEpNumInput').value) : undefined,
        directorStyle: $('wrPrimaryStyle').value,
        secondaryStyle: $('wrSecondaryStyle').value || undefined,
        targetSeconds: Number($('wrDurationSelect').value) || 65,
        minScriptScore: Number($('wrMinScoreSelect').value) || 85,
        enableRewritePass: $('wrAutoRewriteCheck').checked,
        saveToLibrary: true,
      }),
    });
    toast('เริ่มประชุมห้องเขียนบท 5 ขั้นตอนแล้ว', 'ok');
    startWrElapsedTimer();
    attachJobStream(data.jobId);
  } catch (err) {
    toast(err.message, 'err');
  }
});

$('wrRunSeriesBtn')?.addEventListener('click', async () => {
  const premise = $('wrPremiseInput').value.trim();
  if (!premise) {
    toast('กรุณากรอกไอเดียตั้งต้นซีรีส์ก่อนเริ่มสร้าง', 'warn');
    return;
  }
  try {
    const data = await apiJson('/api/writers-room/jobs/series', {
      method: 'POST',
      body: JSON.stringify({
        premise,
        directorStyle: $('wrPrimaryStyle').value,
        secondaryStyle: $('wrSecondaryStyle').value || undefined,
      }),
    });
    toast('เริ่มสร้างคัมภีร์ซีรีส์และตัวละครแล้ว', 'ok');
    startWrElapsedTimer();
    attachJobStream(data.jobId);
  } catch (err) {
    toast(err.message, 'err');
  }
});

$('wrAuditScriptSelect')?.addEventListener('change', async (e) => {
  const fn = e.target.value;
  if (!fn) return;
  try {
    const data = await apiJson(`/api/scripts/${encodeURIComponent(fn)}`);
    $('wrAuditJsonInput').value = JSON.stringify(data.project, null, 2);
  } catch (err) {
    toast(err.message, 'err');
  }
});

$('wrRunAuditBtn')?.addEventListener('click', async () => {
  const btn = $('wrRunAuditBtn');
  let rawProject;
  try {
    rawProject = JSON.parse($('wrAuditJsonInput').value);
  } catch {
    toast('รูปแบบ JSON ไม่ถูกต้อง', 'err');
    return;
  }
  btn.disabled = true;
  btn.textContent = 'กำลังตรวจ 8 ด้าน...';
  try {
    const data = await apiJson('/api/writers-room/audit', {
      method: 'POST',
      body: JSON.stringify({ rawProject, directorStyle: $('wrPrimaryStyle').value }),
    });
    $('wrDossierCard').innerHTML = renderScorecardBlock(
      data.scorecard,
      `ผลตรวจสุขภาพบท: ${rawProject.title || 'Script Audit'}`
    );
    toast(`ตรวจบทเสร็จแล้ว: ${data.scorecard.overallScore}/100 (${data.scorecard.grade})`, 'ok');
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'ตรวจคะแนน 8 ด้าน';
  }
});

$('wrRunPunchUpBtn')?.addEventListener('click', async () => {
  let rawProject;
  try {
    rawProject = JSON.parse($('wrAuditJsonInput').value);
  } catch {
    toast('กรุณาเลือกไฟล์บทหรือวาง JSON ที่ถูกต้องก่อนเกลาบท', 'err');
    return;
  }
  try {
    const filename = $('wrAuditScriptSelect').value || undefined;
    const data = await apiJson('/api/writers-room/jobs/punchup', {
      method: 'POST',
      body: JSON.stringify({
        rawProject,
        filename,
        saveBack: Boolean(filename),
        directorStyle: $('wrPrimaryStyle').value,
        secondaryStyle: $('wrSecondaryStyle').value || undefined,
      }),
    });
    toast('ส่งเข้าคิวเกลาบทแล้ว ติดตามความคืบหน้าทางด้านขวา', 'ok');
    startWrElapsedTimer();
    attachJobStream(data.jobId);
  } catch (err) {
    toast(err.message, 'err');
  }
});

// Storyboard controls
$('sbScriptSelect')?.addEventListener('change', (e) => loadScriptIntoStoryboard(e.target.value));
$('sbReloadListBtn')?.addEventListener('click', async () => {
  await loadScripts();
  if (state.activeScriptName) await loadScriptIntoStoryboard(state.activeScriptName);
  toast('รีโหลดคลังบทแล้ว', 'ok');
});
$('sbTableReadBtn')?.addEventListener('click', startFullTableRead);
$('trStopBtn')?.addEventListener('click', stopTableRead);
$('trNextBtn')?.addEventListener('click', () => {
  if (state.tableRead.skipNext) state.tableRead.skipNext();
});
$('sbStageAspectBtn')?.addEventListener('click', () => {
  state.storyboardAspect = state.storyboardAspect === '16:9' ? '9:16' : '16:9';
  renderStoryboardEditor();
});
$('sbToggleJsonBtn')?.addEventListener('click', () => {
  state.showRawJson = !state.showRawJson;
  renderStoryboardEditor();
});
$('sbDuplicateBtn')?.addEventListener('click', async () => {
  if (!state.activeScriptName) {
    toast('กรุณาบันทึกบทนี้ก่อนทำสำเนา', 'warn');
    return;
  }
  try {
    const res = await apiJson(`/api/scripts/${encodeURIComponent(state.activeScriptName)}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    toast(`คัดลอกบทเป็น episodes/${res.filename} แล้ว`, 'ok');
    await loadScripts();
    await loadScriptIntoStoryboard(res.filename);
  } catch (err) {
    toast(`คัดลอกบทไม่สำเร็จ: ${err.message}`, 'err');
  }
});
$('sbDeleteScriptBtn')?.addEventListener('click', async () => {
  if (!state.activeScriptName) {
    toast('ยังไม่ได้เลือกไฟล์บทที่จะลบ', 'warn');
    return;
  }
  if (!confirm(`ยืนยันลบไฟล์บท episodes/${state.activeScriptName}?`)) return;
  try {
    await apiJson(`/api/scripts/${encodeURIComponent(state.activeScriptName)}`, { method: 'DELETE' });
    toast(`ลบ episodes/${state.activeScriptName} เรียบร้อยแล้ว`, 'warn');
    state.activeScriptName = null;
    state.activeProject = null;
    setScriptDirty(false);
    await Promise.all([loadScripts(), loadHealth()]);
    if (state.scriptsList.length > 0) await loadScriptIntoStoryboard(state.scriptsList[0].filename);
    else renderStoryboardEditor();
  } catch (err) {
    toast(`ลบไฟล์บทไม่สำเร็จ: ${err.message}`, 'err');
  }
});
$('sbOpenRenderBtn')?.addEventListener('click', () => {
  const hidden = $('sbRenderDrawer').classList.toggle('hidden');
  $('sbOpenRenderBtn').setAttribute('aria-expanded', hidden ? 'false' : 'true');
});
$('sbSaveBtn')?.addEventListener('click', saveActiveScript);
$('sbAuditBtn')?.addEventListener('click', async (ev) => {
  if (!state.activeProject) return;
  toast('กำลังส่งบทปัจจุบันเข้า Script Doctor 8 ด้าน...', 'info');
  try {
    const data = await apiJson('/api/writers-room/audit', {
      method: 'POST',
      body: JSON.stringify({ rawProject: state.activeProject }),
    });
    state.activeProject.scriptScorecard = data.scorecard;
    setScriptDirty(true);
    renderStoryboardEditor();
    openScorecardModal(data.scorecard, `ผลตรวจ: ${state.activeProject.title}`, ev.currentTarget);
    toast(`ผลตรวจ: ${data.scorecard.overallScore}/100 (Grade ${data.scorecard.grade})`, 'ok');
  } catch (err) {
    toast(err.message, 'err');
  }
});
$('sbPunchUpBtn')?.addEventListener('click', async () => {
  if (!state.activeProject) return;
  try {
    const data = await apiJson('/api/writers-room/jobs/punchup', {
      method: 'POST',
      body: JSON.stringify({
        rawProject: state.activeProject,
        filename: state.activeScriptName || undefined,
        saveBack: Boolean(state.activeScriptName),
      }),
    });
    switchWritersTab('audit');
    switchView('writers');
    startWrElapsedTimer();
    attachJobStream(data.jobId);
    toast('เริ่มเกลาบทแบบสดแล้ว', 'ok');
  } catch (err) {
    toast(err.message, 'err');
  }
});
$('sbStartRenderBtn')?.addEventListener('click', async () => {
  if (!state.activeProject) return;
  await startCinemaRenderJob({
    rawProject: state.activeProject,
    scriptFilename: state.activeScriptName || undefined,
  });
});

// Gallery controls
$('galBtn9x16')?.addEventListener('click', () => {
  if (state.selectedEpisode) renderGalleryVideo(state.selectedEpisode, '9:16');
});
$('galBtn16x9')?.addEventListener('click', () => {
  if (state.selectedEpisode) renderGalleryVideo(state.selectedEpisode, '16:9');
});
$('galSafeZoneBtn')?.addEventListener('click', () => {
  state.gallerySafeZone = !state.gallerySafeZone;
  if (state.selectedEpisode) renderGalleryVideo(state.selectedEpisode, '9:16');
});
$('galSearchInput')?.addEventListener('input', (e) => {
  state.gallerySearch = e.target.value;
  renderGalleryGrid();
});
$('galFormatFilter')?.addEventListener('change', (e) => {
  state.galleryFormatFilter = e.target.value;
  renderGalleryGrid();
});

// Asset filters
$('assetSearchInput')?.addEventListener('input', (e) => {
  state.assetSearch = e.target.value;
  renderAssetsGallery();
});
$('assetSeriesFilter')?.addEventListener('change', (e) => {
  state.assetSeriesFilter = e.target.value;
  renderAssetsGallery();
});
$('assetTypeFilter')?.addEventListener('change', (e) => {
  state.assetTypeFilter = e.target.value;
  renderAssetsGallery();
});

// Settings submit
$('studioSettingsForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const fmtVal = $('setDefaultFormats').value;
    const defaultFormats = fmtVal === 'both' ? ['9:16', '16:9'] : [fmtVal];
    const res = await apiJson('/api/system/settings', {
      method: 'PUT',
      body: JSON.stringify({
        defaultLlmProvider: $('setLlmProvider').value,
        defaultLlmModel: $('setLlmModel').value.trim(),
        fallbackModelsCsv: $('setFallbackModels').value.trim(),
        defaultVoice: $('setDefaultVoice').value,
        defaultDirectorStyle: $('setDefaultDirectorStyle').value,
        defaultSecondaryStyle: $('setDefaultSecondaryStyle').value || '',
        defaultFormats,
        defaultFps: Number($('setDefaultFps').value) || 24,
        defaultTargetSeconds: Number($('setTargetSeconds').value) || 65,
        minGreenlightScore: Number($('setMinScore').value) || 85,
        renderConcurrency: Number($('setConcurrency').value) || 2,
        autoRewritePass: $('setAutoRewrite').checked,
      }),
    });
    state.config.settings = res.settings;
    toast('บันทึกการตั้งค่าสตูดิโอเรียบร้อยแล้ว', 'ok');
    loadHealth();
  } catch (err) {
    toast(`บันทึกตั้งค่าไม่สำเร็จ: ${err.message}`, 'err');
  }
});

// Antigravity bridge controls
$('agyRefreshBtn')?.addEventListener('click', () => {
  loadAntigravityBridge();
  toast('อัปเดตสถานะการเชื่อมต่อ Antigravity แล้ว', 'ok');
});
$('agyDispatchBtn')?.addEventListener('click', async () => {
  const txt = $('agyPromptInput')?.value.trim();
  if (!txt) {
    toast('กรุณากรอกคำสั่งก่อนส่งให้ Antigravity', 'warn');
    return;
  }
  await dispatchToAntigravity(txt, `SakugaForge Studio: ${txt.slice(0, 36)}`);
  $('agyPromptInput').value = '';
});
$('sbSendAgyBtn')?.addEventListener('click', async () => {
  if (!state.activeProject) return;
  const fn = state.activeScriptName || 'current-script.json';
  const prompt = `ช่วยตรวจสอบและพัฒนาบท SakugaForge ไฟล์ episodes/${fn} ("${state.activeProject.title}") ด้วยเครื่องมือ sakugaforge_open_studio และช่วยดูจุดที่ปรับให้คมชัดขึ้นก่อนเรนเดอร์จริง`;
  await dispatchToAntigravity(prompt, `SakugaForge Review: ${state.activeProject.title}`);
});

bootstrap();
