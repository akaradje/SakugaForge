/* SakugaForge Studio Command Center v9.5 — Full Frontend Controller */
const state = {
  view: 'overview',
  writersTab: 'episode',
  config: null,
  health: null,
  directorStyles: [],
  seriesList: [],
  selectedSeriesId: null,
  scriptsList: [],
  activeScriptName: null,
  activeProject: null,
  showRawJson: false,
  episodesList: [],
  selectedEpisode: null,
  galleryAspect: '9:16',
  assets: { sprites: [], sets: [] },
  jobs: [],
  activeSse: null,
  activeJobId: null,
};

const VIEW_META = {
  overview: ['ภาพรวมสตูดิโอ & คิวงานสด', 'ติดตามสถานะระบบ, คิว AI ห้องเขียนบท และคิวเรนเดอร์แบบเรียลไทม์'],
  writers: ['ห้องเขียนบท AI (Auteur Writers’ Room v9)', 'สังเคราะห์สูตรผู้กำกับ 7 สไตล์ + ตรวจคะแนน 8 ด้าน + ผ่าตัดเกลาบทอัตโนมัติ'],
  series: ['จักรวาลซีรีส์ & จิตวิทยาตัวละคร (Series Bible Studio)', 'ดูแล World Lore, Want/Need/Ghost/Lie, ความสัมพันธ์ และแผนซีซั่น 5 ตอน'],
  storyboard: ['กองถ่าย & แก้บททีละช็อต (Storyboard Editor)', 'แก้บทพูดไทย, กราฟ Tension Curve, ทดลองฟังเสียงพากย์จริง และสั่งเรนเดอร์'],
  gallery: ['คลังวิดีโอ 9:16 / 16:9 & ชุดแจกจ่ายไวรัล', 'พรีวิวทั้งจอมือถือและจอโรง ดาวน์โหลด MP4/PNG และก๊อปปี้ชุดโพสต์ได้ในคลิกเดียว'],
  system: ['ตั้งค่าระบบสตูดิโอ & คลัง Asset ภาพวาด', 'ควบคุม AI Model/Fallback, เสียงพากย์, ตรวจสุขภาพเครื่อง และดูสไปรต์/ฉากวาด'],
};

const SCENE_MODE_OPTIONS = [
  'establishing', 'dialogue_staging', 'two_shot', 'over_the_shoulder',
  'reaction_closeup', 'eye_strip_cutin', 'action_walk', 'prop_insert',
  'split_comedy', 'climax_sakuga',
];

const SETTING_OPTIONS = [
  'meeting_room', 'office_night', 'cafe_rain', 'condo_bedroom', 'bangkok_street',
  'corridor_door', 'war_room', 'rooftop_rain', 'server_vault', 'cyber_alley',
  'sunset_bridge', 'void_interrogation',
];

const EMOTION_OPTIONS = ['deadpan', 'calm', 'sarcastic', 'tense', 'panicked', 'shouting', 'whisper'];

const VOICE_PROFILE_OPTIONS = [
  'young_male_tech', 'pro_female_expert', 'mature_narrator',
  'playful_ai', 'energetic_teen', 'doc_narrator',
];

const $ = (id) => document.getElementById(id);

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toast(message, type = 'info') {
  const stack = $('toastStack');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3800);
}

async function copyText(text, label = 'ข้อความ') {
  try {
    await navigator.clipboard.writeText(text);
    toast(`คัดลอก ${label} ลงคลิปบอร์ดแล้ว!`, 'ok');
  } catch {
    toast('คัดลอกไม่สำเร็จ (เบราว์เซอร์บล็อก Clipboard)', 'warn');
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

/* ==================== NAVIGATION ==================== */
function switchView(viewName) {
  state.view = viewName;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('hidden', sec.id !== `view-${viewName}`);
  });
  const [heading, sub] = VIEW_META[viewName] || ['AutoCartoon Studio', ''];
  $('viewHeading').textContent = heading;
  $('viewSubheading').textContent = sub;

  if (viewName === 'overview') loadJobs();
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
    b.classList.toggle('active', b.dataset.wtab === tab);
  });
  document.querySelectorAll('.wtab-pane').forEach((p) => {
    p.classList.toggle('hidden', p.id !== `wtab-${tab}`);
  });
}

/* ==================== BOOT & DATA LOADERS ==================== */
async function bootstrap() {
  try {
    const cfg = await apiJson('/api/config');
    state.config = cfg;
    state.directorStyles = cfg.directorStyles || [];

    populateSelectsFromConfig(cfg);
    renderDirectorDnaCards();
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
  } catch (err) {
    toast(`โหลดข้อมูลเริ่มต้นไม่สำเร็จ: ${err.message}`, 'err');
  }
}

function populateSelectsFromConfig(cfg) {
  const voiceHtml = (cfg.voices || [])
    .map((v) => `<option value="${esc(v.id)}">${esc(v.label)}</option>`)
    .join('');
  $('sbRenderVoice').innerHTML = voiceHtml;
  $('setDefaultVoice').innerHTML = voiceHtml;

  const stylePrimaryHtml = state.directorStyles
    .map((s) => `<option value="${esc(s.id)}">${esc(s.nameTh)}</option>`)
    .join('');
  const styleSecondaryHtml =
    '<option value="">ไม่ผสม (ใช้สไตล์หลัก 100%)</option>' + stylePrimaryHtml;

  $('wrPrimaryStyle').innerHTML = stylePrimaryHtml;
  $('wrSecondaryStyle').innerHTML = styleSecondaryHtml;
  $('setDefaultDirectorStyle').innerHTML = stylePrimaryHtml;

  if (cfg.settings?.defaultDirectorStyle) {
    $('wrPrimaryStyle').value = cfg.settings.defaultDirectorStyle;
  }
  if (cfg.settings?.defaultVoice) {
    $('sbRenderVoice').value = cfg.settings.defaultVoice;
  }
}

function renderDirectorDnaCards() {
  const selectedId = $('wrPrimaryStyle').value || 'hybrid_viral_auteur';
  $('directorStyleCards').innerHTML = state.directorStyles
    .map(
      (s) => `
      <button type="button" class="dna-card ${s.id === selectedId ? 'selected' : ''}" data-dna="${esc(s.id)}">
        <div class="dna-title">${esc(s.nameTh)}</div>
        <div class="dna-sub">${esc((s.inspirations || []).slice(0, 3).join(' × '))}</div>
      </button>
    `
    )
    .join('');

  $('directorStyleCards').querySelectorAll('.dna-card').forEach((card) => {
    card.addEventListener('click', () => {
      $('wrPrimaryStyle').value = card.dataset.dna;
      renderDirectorDnaCards();
    });
  });
}

async function loadHealth() {
  try {
    const h = await apiJson('/api/system/health');
    state.health = h;

    $('kpiSeries').textContent = h.counts.seriesBibles;
    $('kpiScripts').textContent = h.counts.savedScripts;
    $('kpiEpisodes').textContent = h.counts.renderedEpisodes;
    $('kpiOutputSize').textContent = `พื้นที่ output/ ${h.counts.outputTotalMB} MB`;
    $('kpiAssets').textContent = h.counts.paintedSprites + h.counts.paintedSets;
    $('kpiAssetsSub').textContent = `${h.counts.paintedSprites} สไปรต์ • ${h.counts.paintedSets} ฉากวาด`;

    $('navSeriesBadge').textContent = h.counts.seriesBibles;
    $('navScriptsBadge').textContent = h.counts.savedScripts;
    $('navEpisodesBadge').textContent = h.counts.renderedEpisodes;

    const runBadge = $('navRunningBadge');
    runBadge.textContent = h.counts.runningJobs;
    runBadge.classList.toggle('hidden', h.counts.runningJobs === 0);
    runBadge.classList.toggle('running', h.counts.runningJobs > 0);

    $('sidebarLlmStatus').innerHTML = `
      <span class="dot ${h.llm.hasApiKey ? 'dot-ok' : 'dot-warn'}"></span>
      <span>${esc(h.llm.provider)} / ${esc(h.llm.model)}</span>
    `;

    const chips = [
      {
        ok: h.llm.hasApiKey,
        label: `AI LLM: ${h.llm.provider}/${h.llm.model}${h.llm.hasApiKey ? ' (พร้อมใช้)' : ' (ยังไม่ตั้ง Key)'}`,
      },
      { ok: h.runtime.ffmpegOk, label: `FFmpeg Studio Mastering: ${h.runtime.ffmpegOk ? 'พร้อมใช้' : 'ไม่พบ'}` },
      { ok: h.runtime.pythonOk, label: `Python ${h.runtime.pythonVersion}` },
      { ok: h.runtime.edgeTtsOk, label: `Thai Edge-TTS: ${h.runtime.edgeTtsOk ? 'พร้อมใช้' : 'ยังไม่ได้ติดตั้ง'}` },
      { ok: h.runtime.earshotOk, label: `Earshot 5-Stem Foley: ${h.runtime.earshotOk ? 'พร้อมใช้' : 'Fallback Mode'}` },
    ];

    $('overviewHealthStrip').innerHTML = chips
      .map(
        (c) => `<div class="health-chip ${c.ok ? 'ok' : 'warn'}"><span class="dot ${c.ok ? 'dot-ok' : 'dot-warn'}"></span>${esc(c.label)}</div>`
      )
      .join('');

    $('sysHealthDetail').innerHTML = `
      <div class="kv-grid">
        <strong>Node.js Runtime:</strong><div><code>${esc(h.runtime.nodeVersion)}</code></div>
        <strong>LLM Provider:</strong><div><code>${esc(h.llm.provider)}</code> • Model: <code>${esc(h.llm.model)}</code></div>
        <strong>Fallback Models:</strong><div><code>${esc(h.llm.fallbackModels || '-')}</code></div>
        <strong>Output Max Tokens:</strong><div><code>${esc(h.llm.maxTokens)}</code> tokens (กัน JSON ขาดปลาย)</div>
        <strong>API Key ใน .env:</strong><div>${h.llm.hasApiKey ? '<span class="pill pill-ok">ตั้งค่าแล้ว (ซ่อนคีย์ปลอดภัย)</span>' : '<span class="pill pill-warn">ยังไม่พบใน .env</span>'}</div>
        <strong>FFmpeg Static:</strong><div>${h.runtime.ffmpegOk ? '<span class="pill pill-ok">พร้อมใช้งาน</span>' : '<span class="pill pill-err">ไม่พบ</span>'}</div>
        <strong>Python / Edge-TTS:</strong><div>${h.runtime.pythonOk ? `Python ${esc(h.runtime.pythonVersion)}` : 'ไม่พบ'} • Edge-TTS: ${h.runtime.edgeTtsOk ? '✅' : '⚠️'} • Earshot Foley: ${h.runtime.earshotOk ? '✅' : '⚠️'}</div>
        <strong>คลังงานปัจจุบัน:</strong><div>${h.counts.seriesBibles} ซีรีส์ • ${h.counts.savedScripts} บท • ${h.counts.renderedEpisodes} วิดีโอ (${h.counts.outputTotalMB} MB)</div>
      </div>
    `;
  } catch (err) {
    console.error('Health load failed:', err);
  }
}

async function loadSeries() {
  const data = await apiJson('/api/series');
  state.seriesList = data.series || [];
  $('navSeriesBadge').textContent = state.seriesList.length;

  const opts =
    '<option value="">ตอนเดี่ยวอิสระ (Standalone Short Film)</option>' +
    state.seriesList
      .map(
        (b) =>
          `<option value="${esc(b.seriesId)}">${esc(b.seriesTitle)} (ตอนถัดไป: EP.${b.nextEpisodeNumber})</option>`
      )
      .join('');
  $('wrSeriesSelect').innerHTML = opts;

  if (!state.selectedSeriesId && state.seriesList.length > 0) {
    state.selectedSeriesId = state.seriesList[0].seriesId;
  }
  renderSeriesMaster();
}

async function loadScripts() {
  const data = await apiJson('/api/scripts');
  state.scriptsList = data.scripts || [];
  $('navScriptsBadge').textContent = state.scriptsList.length;

  const sbOpts = state.scriptsList
    .map((s) => {
      const scoreTag = s.score !== null ? ` [${s.score}/100 ${s.grade || ''}]` : '';
      return `<option value="${esc(s.filename)}">${esc(s.title)}${scoreTag} (${s.shotsCount} ช็อต)</option>`;
    })
    .join('');
  $('sbScriptSelect').innerHTML = sbOpts || '<option value="">ยังไม่มีไฟล์บทใน episodes/</option>';
  $('wrAuditScriptSelect').innerHTML =
    '<option value="">-- เลือกไฟล์บทใน episodes/ หรือวาง JSON เอง --</option>' + sbOpts;

  if (state.activeScriptName && state.scriptsList.some((s) => s.filename === state.activeScriptName)) {
    $('sbScriptSelect').value = state.activeScriptName;
  }
}

async function loadEpisodes() {
  const data = await apiJson('/api/episodes');
  state.episodesList = data.episodes || [];
  $('navEpisodesBadge').textContent = state.episodesList.length;
  renderGalleryGrid();
  if (!state.selectedEpisode && state.episodesList.length > 0) {
    selectGalleryEpisode(state.episodesList[0]);
  }
}

async function loadAssets() {
  try {
    const data = await apiJson('/api/assets');
    state.assets = data;
    renderAssetsGallery();
  } catch (err) {
    console.error('Assets load failed:', err);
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
    console.error('Jobs load failed:', err);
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

function attachJobStream(jobId, onComplete) {
  if (state.activeSse) {
    state.activeSse.close();
  }
  state.activeJobId = jobId;
  const es = new EventSource(`/api/jobs/${encodeURIComponent(jobId)}/events`);
  state.activeSse = es;

  es.onmessage = async (ev) => {
    const job = JSON.parse(ev.data);
    // Update job in local array
    const idx = state.jobs.findIndex((j) => j.id === job.id);
    if (idx >= 0) state.jobs[idx] = job;
    else state.jobs.unshift(job);

    showLiveJobPill(job);
    renderJobsList();

    // Update Writers' Room live box if this is a Writers' Room job
    if (job.kind.startsWith('writers_')) {
      renderWritersLiveProgress(job);
    }

    if (job.status === 'done') {
      es.close();
      state.activeSse = null;
      toast(`✅ งานเสร็จสมบูรณ์: ${job.title}`, 'ok');
      await Promise.all([loadHealth(), loadSeries(), loadScripts(), loadEpisodes()]);

      if (job.kind === 'writers_episode' && job.result?.project) {
        renderEpisodeDossier(job.result);
      } else if (job.kind === 'writers_series' && job.result?.bible) {
        renderSeriesDossier(job.result);
      } else if (job.kind === 'writers_punchup' && job.result?.project) {
        renderPunchUpDossier(job.result);
        if (state.activeScriptName && job.result.savedFilename === state.activeScriptName) {
          state.activeProject = job.result.project;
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
      toast(`❌ เกิดข้อผิดพลาด: ${job.error || job.message}`, 'err');
      loadHealth();
    }
  };
}

function renderJobsList() {
  const el = $('jobsList');
  if (!state.jobs.length) {
    el.innerHTML = '<div class="empty-state">ยังไม่มีงานในคิว — เริ่มจากห้องเขียนบท AI หรือเลือกบทในกองถ่ายได้เลยครับ</div>';
    return;
  }

  el.innerHTML = state.jobs
    .map((j) => {
      const badgeCls =
        j.status === 'done' ? 'pill-ok' : j.status === 'error' ? 'pill-err' : 'pill-warn';
      const badgeTxt =
        j.status === 'done' ? 'สำเร็จ' : j.status === 'error' ? 'ผิดพลาด' : `${j.progress}% กำลังทำ`;
      const lastLogs = (j.logs || [])
        .slice(-4)
        .map((l) => `<div>[${esc(l.time)}] ${esc(l.message)}</div>`)
        .join('');
      return `
        <div class="job-card">
          <div class="job-head">
            <div class="job-title">${esc(j.title)}</div>
            <div class="btn-row">
              <span class="pill ${badgeCls}">${badgeTxt}</span>
              ${j.status !== 'running' ? `<button type="button" class="btn-ghost btn-sm" data-del-job="${esc(j.id)}">✕</button>` : ''}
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
}

function renderWritersLiveProgress(job) {
  $('wrLiveBox').classList.remove('hidden');
  $('wrLiveTitle').textContent =
    job.status === 'done'
      ? `✅ ${job.title}`
      : job.status === 'error'
        ? `❌ ${job.title}`
        : `📡 ${job.title}`;
  $('wrLivePct').textContent = `${job.progress}%`;
  $('wrProgressFill').style.width = `${job.progress}%`;
  $('wrLiveMsg').textContent = job.message;
  $('wrLiveLog').innerHTML = (job.logs || [])
    .map((l) => `<div>[${esc(l.time)}] (${l.progress}%) ${esc(l.message)}</div>`)
    .join('');
  $('wrLiveLog').scrollTop = $('wrLiveLog').scrollHeight;

  document.querySelectorAll('.st-node').forEach((n) => {
    const num = Number(n.dataset.st);
    n.classList.remove('active', 'done');
    if (job.status === 'done' || num < job.stepNumber) n.classList.add('done');
    else if (num === job.stepNumber) n.classList.add('active');
  });
}

/* ==================== WRITERS' ROOM ACTIONS & DOSSIER ==================== */
function renderScorecardBlock(sc, heading) {
  if (!sc) return '';
  const cls = sc.overallScore >= 85 ? '' : sc.overallScore >= 75 ? 'warn' : 'low';
  const pillarRows = [
    ['hookPower', '⚡ 1. เปิดฉากหยุดนิ้ว 0–2.5 วิ'],
    ['causalityTightness', '🔗 2. เหตุผล But / Therefore'],
    ['characterDepth', '🧠 3. จิตวิทยาตัวละคร'],
    ['subtextShowDontTell', '🧊 4. Show Don’t Tell & Subtext'],
    ['emotionalPacingAndWhiplash', '🎢 5. อารมณ์ & Tonal Whiplash'],
    ['dialogueCraftThai', '💬 6. คมภาษาพูดไทย'],
    ['cliffhangerZeigarnik', '🪝 7. จบค้าง Zeigarnik Effect'],
    ['viralShareAndFandom', '🔥 8. ศักยภาพไวรัล & แฟนด้อม'],
  ];

  const pillarsHtml = pillarRows
    .map(([k, label]) => {
      const p = sc.pillars?.[k];
      if (!p) return '';
      const fcls = p.score >= 85 ? '' : p.score >= 75 ? 'mid' : 'low';
      return `
        <div class="pillar-item">
          <div class="pillar-head"><span>${esc(label)}</span><span>${p.score}/100</span></div>
          <div class="pillar-bar"><div class="pillar-fill ${fcls}" style="width:${Math.min(100, p.score)}%"></div></div>
          <div class="pillar-note">${esc(p.note)}</div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="score-banner ${sc.passedGreenlight ? '' : 'warn'}">
      <div class="grade-box ${cls}">
        <span class="g-let">${esc(sc.grade)}</span>
        <span class="g-num">${sc.overallScore}/100</span>
      </div>
      <div style="flex:1;min-width:220px;">
        <h3 style="margin:0 0 4px;">${esc(heading)}</h3>
        <div style="font-size:13.5px;color:#E2E8F0;margin-bottom:6px;">${esc(sc.verdictTh)}</div>
        <div class="btn-row">
          <span class="pill ${sc.passedGreenlight ? 'pill-ok' : 'pill-warn'}">${sc.passedGreenlight ? '✅ ผ่านเกณฑ์ GREENLIGHT' : '⚠️ ควรผ่าตัดเกลาบทเพิ่ม'}</span>
          <span class="pill pill-blue">🔄 Auto Rewrite: ${sc.rewriteRoundsPerformed || 0} รอบ</span>
        </div>
      </div>
    </div>
    <div class="pillars-grid">${pillarsHtml}</div>
    <div class="dossier-sec">
      <h4>🩺 ข้อสังเกตจาก Script Doctor</h4>
      <div class="grid-2">
        <div>
          <strong style="color:#6EE7B7;">จุดแข็งระดับรางวัล:</strong>
          <ul style="margin:6px 0 0 18px;padding:0;font-size:13px;">${(sc.strengths || []).map((s) => `<li>${esc(s)}</li>`).join('') || '<li>-</li>'}</ul>
        </div>
        <div>
          <strong style="color:#FCA5A5;">จุดที่ควรลับคม:</strong>
          <ul style="margin:6px 0 0 18px;padding:0;font-size:13px;">${(sc.weaknesses || []).map((w) => `<li>${esc(w)}</li>`).join('') || '<li>ไม่มีจุดอ่อนวิกฤต</li>'}</ul>
        </div>
      </div>
    </div>
  `;
}

function renderEpisodeDossier(result) {
  const project = result.project;
  const sc = result.scorecard || project.scriptScorecard;
  const arch = result.storyArchitecture || project.storyArchitecture;
  const kit = result.viralFandomKit || project.viralFandomKit;
  const savedName = result.savedFilename;

  let html = renderScorecardBlock(sc, `🎬 ${project.title}`);

  if (arch) {
    html += `
      <div class="dossier-sec">
        <h4>🏛 สถาปัตยกรรมเรื่อง (Story Architecture)</h4>
        <div class="kv-grid">
          <strong>Logline:</strong><div>${esc(arch.logline)}</div>
          <strong>แก่นเรื่อง:</strong><div>${esc(arch.themeQuestion)}</div>
          <strong>Hook 0–2.5 วิ:</strong><div>[${esc(arch.openingHook?.type)}] ${esc(arch.openingHook?.first2SecVisual)}</div>
          <strong>Dramatic Irony:</strong><div>${esc(arch.dramaticIrony)}</div>
          <strong>Moral Dilemma:</strong><div>${esc(arch.moralDilemma)}</div>
          <strong>สัญลักษณ์ภาพ:</strong><div>${esc(arch.spatialOrVisualMetaphor)}</div>
          ${arch.rejectedClicheNote ? `<strong>Cliché ที่ตัดทิ้ง:</strong><div>${esc(arch.rejectedClicheNote)}</div>` : ''}
        </div>
      </div>
    `;
  }

  if (kit) {
    const fullCaption = `${kit.socialCaptionTh} ${(kit.hashtags || []).join(' ')}`.trim();
    html += `
      <div class="dossier-sec">
        <h4>🔥 ชุดเครื่องมือปั้นไวรัลและแฟนด้อม (Viral Fandom Kit)</h4>
        <div class="kv-grid">
          <strong>ประโยคทอง TikTok:</strong><div>"${esc(kit.quotableAudioHookTh)}"</div>
          <strong>คอมเมนต์ปักหมุด:</strong><div>${esc(kit.pinnedCommentBaitTh)}</div>
          <strong>Easter Egg ลับ:</strong><div>${esc(kit.hiddenLoreEasterEgg)}</div>
          <strong>แคปชันพร้อมโพสต์:</strong><div>${esc(fullCaption)}</div>
        </div>
        <div class="btn-row" style="margin-top:10px;">
          <button type="button" class="btn-ghost btn-sm" id="copyWrCaptionBtn">📋 คัดลอกแคปชัน</button>
          <button type="button" class="btn-ghost btn-sm" id="copyWrCommentBtn">💬 คัดลอกคอมเมนต์ปักหมุด</button>
        </div>
      </div>
    `;
  }

  html += `
    <div class="dossier-sec">
      <h4>🎬 ขั้นตอนต่อไป (${(project.shots || []).length} ช็อต${savedName ? ` • บันทึกที่ episodes/${esc(savedName)}` : ''})</h4>
      <div class="btn-row">
        <button type="button" class="btn-accent" id="wrOpenStoryboardBtn">🎞️ เปิดแก้บททีละช็อต &amp; ทดลองฟังเสียง</button>
        <button type="button" class="btn-green" id="wrDirectRenderBtn">🚀 สั่งเรนเดอร์ 9:16 + 16:9 ทันที</button>
      </div>
    </div>
  `;

  $('wrDossierCard').innerHTML = html;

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
    <div class="dossier-sec" style="border-color:rgba(16,185,129,0.5);">
      <h4>✨ ผลการผ่าตัดเกลาบท (Before ➜ After)</h4>
      <div style="font-size:17px;font-weight:700;">
        เดิม ${before.overallScore}/100 (${esc(before.grade)}) ➜ ใหม่ ${after.overallScore}/100 (${esc(after.grade)})
        <span class="pill ${diff >= 0 ? 'pill-ok' : 'pill-warn'}" style="margin-left:8px;">${diff >= 0 ? `+${diff}` : diff} คะแนน</span>
      </div>
    </div>
  `;
  renderEpisodeDossier(result);
  $('wrDossierCard').innerHTML = banner + $('wrDossierCard').innerHTML;
}

function renderSeriesDossier(result) {
  const bible = result.bible;
  const castHtml = (bible.recurringActors || [])
    .map((a) => {
      const p = a.psychology;
      return `
        <div class="psych-card">
          <div style="font-weight:700;font-size:15px;color:#FDE68A;margin-bottom:4px;">${esc(a.name)} (${esc(a.id)})</div>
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
        <td><strong>EP.${ep.episodeNumber}</strong><br/>${esc(ep.arcFunction)}</td>
        <td><strong>${esc(ep.workingTitle)}</strong><br/>${esc(ep.coreConflict)}</td>
        <td>${esc(ep.keyTwistOrPayoff)}</td>
        <td>${esc(ep.cliffhangerSeed)}</td>
      </tr>
    `
    )
    .join('');

  $('wrDossierCard').innerHTML = `
    <div class="score-banner">
      <div class="grade-box"><span class="g-let">🌌</span><span class="g-num">NEW IP</span></div>
      <div style="flex:1;">
        <h3 style="margin:0 0 4px;">${esc(bible.seriesTitle)}</h3>
        <div style="font-size:13.5px;color:#CBD5E1;">${esc(bible.tagline || '')}</div>
        <div class="btn-row" style="margin-top:8px;">
          <button type="button" class="btn-accent btn-sm" id="openNewSeriesBtn">📚 เปิดแก้ไขใน Series Bible Studio</button>
        </div>
      </div>
    </div>
    <div class="dossier-sec">
      <h4>🌍 World Lore (${esc(bible.seriesId)})</h4>
      <div style="font-size:13.5px;line-height:1.5;">${esc(bible.worldLore)}</div>
    </div>
    <div class="dossier-sec">
      <h4>🧠 ตัวละครหลัก (${(bible.recurringActors || []).length} ตัว)</h4>
      <div class="psych-grid">${castHtml}</div>
    </div>
    ${seasonHtml ? `<div class="dossier-sec"><h4>📅 แผนซีซั่น 1 (Season Arc)</h4><table class="data-table"><thead><tr><th>ตอน</th><th>ชื่อตอน &amp; ปมหลัก</th><th>จุดพลิกเกม</th><th>Cliffhanger</th></tr></thead><tbody>${seasonHtml}</tbody></table></div>` : ''}
  `;

  $('openNewSeriesBtn')?.addEventListener('click', () => {
    state.selectedSeriesId = bible.seriesId;
    renderSeriesMaster();
    switchView('series');
  });
}

/* ==================== SERIES BIBLE STUDIO (CRUD) ==================== */
function renderSeriesMaster() {
  const listEl = $('seriesMasterList');
  if (!state.seriesList.length) {
    listEl.innerHTML = '<div class="empty-state">ยังไม่มีคัมภีร์ซีรีส์</div>';
    return;
  }
  listEl.innerHTML = state.seriesList
    .map(
      (b) => `
      <button type="button" class="master-item ${b.seriesId === state.selectedSeriesId ? 'active' : ''}" data-sid="${esc(b.seriesId)}">
        <div class="m-title">${esc(b.seriesTitle)}</div>
        <div class="m-sub">${esc(b.seriesId)} • ${(b.recurringActors || []).length} ตัวละคร • ถัดไป EP.${b.nextEpisodeNumber}</div>
      </button>
    `
    )
    .join('');

  listEl.querySelectorAll('.master-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedSeriesId = btn.dataset.sid;
      renderSeriesMaster();
    });
  });

  const active = state.seriesList.find((b) => b.seriesId === state.selectedSeriesId) || state.seriesList[0];
  if (active) renderSeriesDetail(active);
}

function renderSeriesDetail(bible) {
  const pane = $('seriesDetailPane');
  const working = structuredClone(bible);

  const actorCards = (working.recurringActors || [])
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
            ${sprUrl ? `<img class="sprite-avatar" src="${esc(sprUrl)}" alt="${esc(a.name)}" />` : `<div class="sprite-avatar" style="display:grid;place-items:center;font-weight:700;">${esc(a.name.slice(0, 2))}</div>`}
            <div style="flex:1;">
              <div style="font-weight:700;font-size:15px;color:#FDE68A;">${esc(a.name)} <code>${esc(a.id)}</code></div>
              <div style="font-size:12px;color:var(--muted);">${esc(a.role)} • ${esc(a.archetype)} ${sprUrl ? '• <span style="color:#6EE7B7;">Painted Sprite Rig ✅</span>' : ''}</div>
            </div>
          </div>
          <label class="field"><span>Voice Profile</span>
            <select data-af="voiceProfile">${VOICE_PROFILE_OPTIONS.map((vp) => `<option value="${vp}" ${a.voiceProfile === vp ? 'selected' : ''}>${vp}</option>`).join('')}</select>
          </label>
          <label class="field"><span>External Want (เป้าหมายภายนอก)</span><input data-pf="externalWant" value="${esc(p.externalWant)}" /></label>
          <label class="field"><span>Internal Need (สิ่งที่ใจต้องการจริง)</span><input data-pf="internalNeed" value="${esc(p.internalNeed)}" /></label>
          <label class="field"><span>Ghost Wound (บาดแผลอดีต)</span><input data-pf="ghostWound" value="${esc(p.ghostWound)}" /></label>
          <label class="field"><span>The Lie (ความเชื่อผิดๆ)</span><input data-pf="theLie" value="${esc(p.theLie)}" /></label>
          <label class="field"><span>Speech Pattern (สไตล์พูดไทย)</span><input data-pf="speechPattern" value="${esc(p.speechPattern)}" /></label>
          <label class="field"><span>Catchphrase (คำติดปากไวรัล)</span><input data-pf="catchphrase" value="${esc(p.catchphrase || '')}" /></label>
          <label class="field"><span>Secret / Hidden Card (ไพ่ลับ)</span><input data-pf="secretOrHiddenCard" value="${esc(p.secretOrHiddenCard || '')}" /></label>
        </div>
      `;
    })
    .join('');

  const relRows = (working.relationships || [])
    .map(
      (r) => `
      <tr>
        <td><strong>${esc(r.fromActorId)} ⇄ ${esc(r.toActorId)}</strong><br/><span class="pill pill-blue">${esc(r.powerBalance)} • trust ${r.trustLevel}</span></td>
        <td>${esc(r.surfaceDynamic)}</td>
        <td>${esc(r.hiddenSubtext)}</td>
      </tr>
    `
    )
    .join('');

  const seasonRows = (working.seasonArc || [])
    .map(
      (ep) => `
      <tr>
        <td><strong>EP.${ep.episodeNumber}</strong><br/><span style="font-size:11.5px;color:var(--muted);">${esc(ep.arcFunction)}</span></td>
        <td><strong>${esc(ep.workingTitle)}</strong><br/>${esc(ep.coreConflict)}</td>
        <td>${esc(ep.keyTwistOrPayoff)}</td>
        <td>
          <button type="button" class="btn-accent btn-sm" data-write-ep="${ep.episodeNumber}" data-write-plot="${esc(`${ep.workingTitle}: ${ep.coreConflict} จุดหักมุม: ${ep.keyTwistOrPayoff}`)}">✍️ เขียนบท EP.${ep.episodeNumber}</button>
        </td>
      </tr>
    `
    )
    .join('');

  pane.innerHTML = `
    <div class="card-header">
      <div>
        <h3 style="margin:0;">📚 ${esc(working.seriesTitle)} <code>${esc(working.seriesId)}</code></h3>
        <div style="font-size:12.5px;color:var(--muted);margin-top:2px;">สร้างแล้ว ${(working.episodes || []).length} ตอน • ตอนถัดไป: EP.${working.nextEpisodeNumber}</div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn-primary btn-sm" id="sbSaveBibleBtn">💾 บันทึกคัมภีร์ซีรีส์</button>
        <button type="button" class="btn-danger btn-sm" id="sbDeleteBibleBtn">🗑 ลบซีรีส์</button>
      </div>
    </div>

    <div class="grid-2">
      <label class="field"><span>ชื่อซีรีส์</span><input id="edSeriesTitle" value="${esc(working.seriesTitle)}" /></label>
      <label class="field"><span>สไตล์ผู้กำกับประจำซีรีส์</span>
        <select id="edSeriesStyle">${state.directorStyles.map((s) => `<option value="${esc(s.id)}" ${(working.directorStyle || 'hybrid_viral_auteur') === s.id ? 'selected' : ''}>${esc(s.nameTh)}</option>`).join('')}</select>
      </label>
    </div>
    <label class="field"><span>Tagline</span><input id="edSeriesTagline" value="${esc(working.tagline || '')}" /></label>
    <label class="field"><span>World Lore (โลกและกติกาของเรื่อง)</span><textarea id="edSeriesLore" rows="3">${esc(working.worldLore)}</textarea></label>
    <label class="field"><span>กฎโทนเรื่อง (บรรทัดละ 1 กฎ)</span><textarea id="edSeriesToneRules" rows="3">${esc((working.toneRules || []).join('\n'))}</textarea></label>

    <div class="dossier-sec">
      <h4>🧠 ตัวละครหลักและจิตวิทยาเชิงลึก (${(working.recurringActors || []).length} ตัว)</h4>
      <div class="psych-grid" id="edActorsGrid">${actorCards}</div>
    </div>

    ${relRows ? `<div class="dossier-sec"><h4>⚡ แผนผังความสัมพันธ์ (Relationship Matrix)</h4><table class="data-table"><thead><tr><th>คู่ตัวละคร</th><th>ฉากหน้า</th><th>ความจริงใต้น้ำ (Subtext)</th></tr></thead><tbody>${relRows}</tbody></table></div>` : ''}

    ${seasonRows ? `<div class="dossier-sec"><h4>📅 ผังซีซั่น 1 (คลิกเพื่อส่งเข้าห้องเขียนบท AI ทันที)</h4><table class="data-table"><thead><tr><th>ตอน</th><th>ชื่อตอน &amp; ปมหลัก</th><th>จุดพลิกเกม</th><th>ดำเนินการ</th></tr></thead><tbody>${seasonRows}</tbody></table></div>` : ''}

    <div class="dossier-sec">
      <h4>📖 ประวัติตอนที่บันทึกไว้ (${(working.episodes || []).length} ตอน)</h4>
      ${
        (working.episodes || []).length
          ? `<ul style="margin:0 0 0 18px;padding:0;font-size:13px;line-height:1.6;">${working.episodes
              .map((e) => `<li><strong>EP.${e.episodeNumber} ${esc(e.title)}</strong>: ${esc(e.summary)}<br/><span style="color:#FCD34D;">Cliffhanger: ${esc(e.cliffhanger)}</span></li>`)
              .join('')}</ul>`
          : '<div style="font-size:13px;color:var(--muted);">ยังไม่มีตอนที่เรนเดอร์บันทึกในซีรีส์นี้</div>'
      }
    </div>
  `;

  pane.querySelectorAll('[data-write-ep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('wrSeriesSelect').value = working.seriesId;
      $('wrPrimaryStyle').value = working.directorStyle || 'hybrid_viral_auteur';
      renderDirectorDnaCards();
      $('wrConceptInput').value = btn.dataset.writePlot;
      $('wrEpNumInput').value = btn.dataset.writeEp;
      switchWritersTab('episode');
      switchView('writers');
      toast(`ดึงแผน EP.${btn.dataset.writeEp} ของ "${working.seriesTitle}" เข้าห้องเขียนบทแล้ว!`, 'ok');
    });
  });

  $('sbSaveBibleBtn').addEventListener('click', async () => {
    try {
      working.seriesTitle = $('edSeriesTitle').value.trim();
      working.directorStyle = $('edSeriesStyle').value;
      working.tagline = $('edSeriesTagline').value.trim();
      working.worldLore = $('edSeriesLore').value.trim();
      working.toneRules = $('edSeriesToneRules')
        .value.split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      pane.querySelectorAll('#edActorsGrid .psych-card').forEach((card) => {
        const idx = Number(card.dataset.actorIdx);
        const actor = working.recurringActors[idx];
        if (!actor) return;
        const vp = card.querySelector('[data-af="voiceProfile"]')?.value;
        if (vp) actor.voiceProfile = vp;
        const psych = { ...(actor.psychology || { fatalFlaw: 'ใจอ่อน', arcStage: 'status_quo' }) };
        card.querySelectorAll('[data-pf]').forEach((inp) => {
          psych[inp.dataset.pf] = inp.value.trim();
        });
        if (psych.externalWant && psych.internalNeed && psych.ghostWound && psych.theLie && psych.speechPattern) {
          actor.psychology = psych;
        }
      });

      delete working.nextEpisodeNumber;
      await apiJson(`/api/series/${encodeURIComponent(working.seriesId)}`, {
        method: 'PUT',
        body: JSON.stringify(working),
      });
      toast(`บันทึกคัมภีร์ซีรีส์ "${working.seriesTitle}" เรียบร้อยแล้ว!`, 'ok');
      await loadSeries();
    } catch (err) {
      toast(`บันทึกคัมภีร์ไม่สำเร็จ: ${err.message}`, 'err');
    }
  });

  $('sbDeleteBibleBtn').addEventListener('click', async () => {
    if (!confirm(`ยืนยันลบคัมภีร์ซีรีส์ "${working.seriesTitle}" (${working.seriesId})?`)) return;
    try {
      await apiJson(`/api/series/${encodeURIComponent(working.seriesId)}`, { method: 'DELETE' });
      toast('ลบคัมภีร์ซีรีส์แล้ว', 'warn');
      state.selectedSeriesId = null;
      await loadSeries();
    } catch (err) {
      toast(`ลบไม่สำเร็จ: ${err.message}`, 'err');
    }
  });
}

/* ==================== STORYBOARD & SHOT-BY-SHOT EDITOR ==================== */
async function loadScriptIntoStoryboard(filename) {
  if (!filename) return;
  try {
    const data = await apiJson(`/api/scripts/${encodeURIComponent(filename)}`);
    state.activeScriptName = data.filename;
    state.activeProject = data.project;
    $('sbScriptSelect').value = data.filename;
    renderStoryboardEditor();
  } catch (err) {
    toast(`โหลดไฟล์บทไม่สำเร็จ: ${err.message}`, 'err');
  }
}

function buildTensionSvg(shots) {
  if (!shots.length) return '';
  const w = 680;
  const h = 84;
  const pad = 22;
  const pts = shots.map((s, i) => {
    const x = shots.length === 1 ? w / 2 : pad + (i / (shots.length - 1)) * (w - pad * 2);
    const t = Math.max(0, Math.min(10, Number(s.emotionalTension || 5)));
    const y = h - pad - (t / 10) * (h - pad * 2);
    return { x, y, t, id: s.shotId || `s${i + 1}` };
  });
  const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const dots = pts
    .map(
      (p) =>
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#F59E0B" stroke="#090E1A" stroke-width="2" />
         <text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" fill="#E2E8F0" font-size="10.5" font-weight="700">${p.t}</text>`
    )
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:84px;display:block;">
      <polyline points="${line}" fill="none" stroke="#FF6B35" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
    </svg>
  `;
}

function renderStoryboardEditor() {
  const area = $('sbEditorArea');
  const p = state.activeProject;
  if (!p) {
    area.innerHTML = '<div class="card empty-state"><div class="empty-emoji">🎞️</div><h4>เลือกไฟล์บทด้านบนเพื่อเริ่มแก้ไข</h4></div>';
    return;
  }

  if (state.showRawJson) {
    area.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3>{ } Raw CinemaProject JSON (${esc(state.activeScriptName || 'unsaved')})</h3>
          <button type="button" class="btn-accent btn-sm" id="applyRawJsonBtn">✅ นำ JSON นี้เข้า Storyboard</button>
        </div>
        <textarea id="sbRawJsonBox" rows="24" class="code-box">${esc(JSON.stringify(p, null, 2))}</textarea>
      </div>
    `;
    $('applyRawJsonBtn').addEventListener('click', () => {
      try {
        state.activeProject = JSON.parse($('sbRawJsonBox').value);
        state.showRawJson = false;
        renderStoryboardEditor();
        toast('อัปเดต Storyboard จาก JSON เรียบร้อยแล้ว', 'ok');
      } catch (err) {
        toast(`JSON ไม่ถูกต้อง: ${err.message}`, 'err');
      }
    });
    return;
  }

  const sc = p.scriptScorecard;
  const shots = p.shots || [];
  const actorOpts = (p.actors || [])
    .map((a) => `<option value="${esc(a.id)}">${esc(a.name)} (${esc(a.id)})</option>`)
    .join('');

  const shotsHtml = shots
    .map((s, idx) => {
      const dlg = s.audio?.dialogueTh || '';
      const chars = dlg.trim().length;
      const mode = s.dramaStage?.sceneMode || 'dialogue_staging';
      const slate = s.dramaStage?.locationSlate || '';
      const impact = s.dramaStage?.impactText || '';
      const bg = s.dramaStage?.backgroundPlate16x9 || '';
      const silence = Number(s.audio?.hardSilenceDropSec || 0);
      return `
        <div class="shot-card" data-shot-idx="${idx}">
          <div class="shot-card-head">
            <div class="btn-row">
              <span class="shot-num-badge">ช็อต #${idx + 1} (${esc(s.shotId)})</span>
              <span class="pill pill-blue">Act ${s.actNumber || 1}</span>
              ${bg ? '<span class="pill pill-ok">🖼 Painted Set</span>' : ''}
              ${s.dramaStage?.propInsert ? `<span class="pill pill-warn">📱 Insert: ${esc(s.dramaStage.propInsert.type)}</span>` : ''}
            </div>
            <div class="btn-row">
              <button type="button" class="btn-accent btn-sm" data-audition="${idx}" ${!chars ? 'disabled' : ''}>🔊 ฟังเสียงพากย์</button>
              <button type="button" class="btn-ghost btn-sm" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''}>⬆</button>
              <button type="button" class="btn-ghost btn-sm" data-move-dn="${idx}" ${idx === shots.length - 1 ? 'disabled' : ''}>⬇</button>
              <button type="button" class="btn-danger btn-sm" data-del-shot="${idx}" ${shots.length <= 1 ? 'disabled' : ''}>ลบ</button>
            </div>
          </div>

          <label class="field">
            <span>บทพูดภาษาไทย (เว้นว่าง = ช็อตเงียบ Show Don’t Tell) — <strong class="char-count ${chars > 145 ? 'over' : ''}" data-cc="${idx}">${chars}/145 ตัวอักษร</strong></span>
            <textarea rows="2" data-sf="dialogueTh" placeholder="เว้นว่างถ้าเป็นช็อตเงียบเล่าด้วยภาพและเสียง Foley...">${esc(dlg)}</textarea>
          </label>

          <div class="grid-4">
            <label class="field"><span>ตัวละครพูด</span>
              <select data-sf="actorId">${(p.actors || []).map((a) => `<option value="${esc(a.id)}" ${s.performance?.actorId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
            </label>
            <label class="field"><span>อารมณ์เสียงพากย์</span>
              <select data-sf="voiceEmotionTag">${EMOTION_OPTIONS.map((em) => `<option value="${em}" ${s.audio?.voiceEmotionTag === em ? 'selected' : ''}>${em}</option>`).join('')}</select>
            </label>
            <label class="field"><span>โหมดกล้อง (Scene Mode)</span>
              <select data-sf="sceneMode">${SCENE_MODE_OPTIONS.map((m) => `<option value="${m}" ${mode === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
            </label>
            <label class="field"><span>ฉาก (Setting)</span>
              <select data-sf="setting">${SETTING_OPTIONS.map((st) => `<option value="${st}" ${s.setting === st ? 'selected' : ''}>${st}</option>`).join('')}</select>
            </label>
          </div>

          <div class="grid-4">
            <label class="field"><span>องก์ (Act)</span>
              <select data-sf="actNumber">
                <option value="1" ${s.actNumber === 1 ? 'selected' : ''}>Act 1 (ปูเรื่อง/Hook)</option>
                <option value="2" ${s.actNumber === 2 ? 'selected' : ''}>Act 2 (ปะทะ/พลิกเกม)</option>
                <option value="3" ${s.actNumber === 3 ? 'selected' : ''}>Act 3 (ไคลแมกซ์/จบค้าง)</option>
              </select>
            </label>
            <label class="field"><span>ความตึงเครียด: <strong data-tval="${idx}">${s.emotionalTension ?? 5}</strong>/10</span>
              <input type="range" min="1" max="10" step="0.5" value="${s.emotionalTension ?? 5}" data-sf="emotionalTension" />
            </label>
            <label class="field"><span>ป้ายเวลา/สถานที่ (Slate)</span>
              <input data-sf="locationSlate" value="${esc(slate)}" placeholder="เช่น ห้องประชุมชั้น 18 • 10:15 น." />
            </label>
            <label class="field"><span>Impact Text / Silence Drop (s)</span>
              <div class="grid-2" style="gap:6px;">
                <input data-sf="impactText" value="${esc(impact)}" placeholder="ตึง!!" />
                <input type="number" step="0.1" min="0" max="2" data-sf="hardSilenceDropSec" value="${silence}" title="Hard Silence Drop (sec)" />
              </div>
            </label>
          </div>
        </div>
      `;
    })
    .join('');

  area.innerHTML = `
    <div class="card" style="margin-bottom:14px;">
      <div class="grid-3">
        <label class="field"><span>ชื่อตอน</span><input id="sbProjTitle" value="${esc(p.title)}" /></label>
        <label class="field"><span>คำโปรย (Subtitle)</span><input id="sbProjSubtitle" value="${esc(p.subtitle || '')}" /></label>
        <label class="field"><span>พาดหัวภาพปก (Thumbnail Headline)</span><input id="sbProjThumbHeadline" value="${esc(p.thumbnail?.headline || p.title)}" /></label>
      </div>
      <div class="btn-row" style="justify-content:space-between;">
        <div class="btn-row">
          <span class="pill pill-blue">📂 ${esc(state.activeScriptName || 'ยังไม่บันทึก')}</span>
          <span class="pill">${shots.length} ช็อต</span>
          ${p.directorStyle ? `<span class="pill pill-warn">🎬 ${esc(p.directorStyle)}</span>` : ''}
          ${sc ? `<span class="pill ${sc.passedGreenlight ? 'pill-ok' : 'pill-warn'}">🏆 Script Doctor: ${sc.overallScore}/100 (${esc(sc.grade)})</span>` : '<span class="pill">ยังไม่ตรวจคะแนน</span>'}
        </div>
        <button type="button" class="btn-ghost btn-sm" id="sbAddShotBtn">+ เพิ่มช็อตท้ายตอน</button>
      </div>
    </div>

    <div class="tension-chart-box">
      <div style="font-size:12.5px;font-weight:700;color:#CBD5E1;margin-bottom:4px;">📈 กราฟความตึงเครียดตลอดตอน (Emotional Tension Curve 1–10)</div>
      <div id="sbTensionSvg">${buildTensionSvg(shots)}</div>
    </div>

    <div id="sbShotsList">${shotsHtml}</div>
  `;

  $('sbProjTitle').addEventListener('input', (e) => { p.title = e.target.value; });
  $('sbProjSubtitle').addEventListener('input', (e) => { p.subtitle = e.target.value; });
  $('sbProjThumbHeadline').addEventListener('input', (e) => {
    p.thumbnail = { ...(p.thumbnail || { badge: '2D SHORT DRAMA', colorGradePreset: 'pop_satire', setting: 'meeting_room' }), headline: e.target.value };
  });

  $('sbAddShotBtn').addEventListener('click', () => {
    const last = p.shots[p.shots.length - 1];
    const cloned = structuredClone(last);
    cloned.shotId = `s${String(p.shots.length + 1).padStart(2, '0')}`;
    cloned.audio = { ...(cloned.audio || {}), dialogueTh: '' };
    p.shots.push(cloned);
    renderStoryboardEditor();
  });

  // Bind every shot field
  area.querySelectorAll('.shot-card').forEach((card) => {
    const idx = Number(card.dataset.shotIdx);
    const shot = p.shots[idx];

    card.querySelectorAll('[data-sf]').forEach((el) => {
      const field = el.dataset.sf;
      el.addEventListener('input', () => {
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
        } else if (field === 'actorId') {
          shot.performance = shot.performance || {};
          shot.performance.actorId = el.value;
        } else if (field === 'voiceEmotionTag') {
          shot.audio = shot.audio || {};
          shot.audio.voiceEmotionTag = el.value;
        } else if (field === 'sceneMode') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.sceneMode = el.value;
        } else if (field === 'setting') {
          shot.setting = el.value;
        } else if (field === 'actNumber') {
          shot.actNumber = Number(el.value);
        } else if (field === 'emotionalTension') {
          shot.emotionalTension = Number(el.value);
          const tv = card.querySelector(`[data-tval="${idx}"]`);
          if (tv) tv.textContent = el.value;
          $('sbTensionSvg').innerHTML = buildTensionSvg(p.shots);
        } else if (field === 'locationSlate') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.locationSlate = el.value || undefined;
        } else if (field === 'impactText') {
          shot.dramaStage = shot.dramaStage || { actorsOnStage: [] };
          shot.dramaStage.impactText = el.value || undefined;
        } else if (field === 'hardSilenceDropSec') {
          shot.audio = shot.audio || {};
          shot.audio.hardSilenceDropSec = Number(el.value) || 0;
        }
      });
    });

    // Live Voice Audition button!
    card.querySelector(`[data-audition="${idx}"]`)?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const text = shot.audio?.dialogueTh?.trim();
      if (!text) return;
      const actor = (p.actors || []).find((a) => a.id === shot.performance?.actorId);
      btn.disabled = true;
      btn.textContent = '⏳ สังเคราะห์...';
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
        toast(`🔊 เล่นเสียง ${actor?.name || 'ตัวละคร'} (${res.durationSec.toFixed(1)}s${res.cached ? ' • แคช' : ''})`, 'ok');
      } catch (err) {
        toast(`สังเคราะห์เสียงไม่สำเร็จ: ${err.message}`, 'err');
      } finally {
        btn.disabled = false;
        btn.textContent = '🔊 ฟังเสียงพากย์';
      }
    });

    card.querySelector(`[data-move-up="${idx}"]`)?.addEventListener('click', () => {
      if (idx <= 0) return;
      [p.shots[idx - 1], p.shots[idx]] = [p.shots[idx], p.shots[idx - 1]];
      renderStoryboardEditor();
    });
    card.querySelector(`[data-move-dn="${idx}"]`)?.addEventListener('click', () => {
      if (idx >= p.shots.length - 1) return;
      [p.shots[idx + 1], p.shots[idx]] = [p.shots[idx], p.shots[idx + 1]];
      renderStoryboardEditor();
    });
    card.querySelector(`[data-del-shot="${idx}"]`)?.addEventListener('click', () => {
      if (p.shots.length <= 1) return;
      p.shots.splice(idx, 1);
      renderStoryboardEditor();
    });
  });
}

/* ==================== RENDER TRIGGER ==================== */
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
    toast('🎬 ส่งเข้าคิวเรนเดอร์ 2D Cinema Engine แล้ว! ติดตามสดได้ที่แถบด้านบน', 'ok');
    attachJobStream(data.jobId);
    switchView('overview');
  } catch (err) {
    toast(`ส่งเรนเดอร์ไม่สำเร็จ: ${err.message}`, 'err');
  }
}

/* ==================== VIDEO GALLERY & DISTRIBUTION ==================== */
function renderGalleryGrid() {
  const grid = $('galEpisodesGrid');
  if (!state.episodesList.length) {
    grid.innerHTML = '<div class="empty-state">ยังไม่มีวิดีโอที่เรนเดอร์เสร็จ</div>';
    return;
  }

  grid.innerHTML = state.episodesList
    .map(
      (ep) => `
      <div class="ep-card" data-slug="${esc(ep.slug)}">
        ${ep.thumbnailUrl ? `<img src="${esc(ep.thumbnailUrl)}" alt="${esc(ep.title)}" />` : `<div style="aspect-ratio:16/9;background:#040711;display:grid;place-items:center;">🎬</div>`}
        <div class="ep-card-body">
          <div class="ep-card-title" title="${esc(ep.title)}">${esc(ep.title)}</div>
          <div class="ep-card-meta">
            <span>${ep.video9x16Url ? '9:16 ' : ''}${ep.video16x9Url ? '16:9' : ep.format} • ${ep.durationSeconds || '?'}s</span>
            <span>${ep.sizeMB} MB</span>
          </div>
        </div>
      </div>
    `
    )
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
  $('galTitle').textContent = `🎬 ${ep.title}`;

  const hasBoth = Boolean(ep.video9x16Url && ep.video16x9Url);
  $('galAspectSwitch').style.display = hasBoth ? 'flex' : 'none';
  if (ep.video9x16Url && state.galleryAspect === '9:16') {
    renderGalleryVideo(ep, '9:16');
  } else if (ep.video16x9Url) {
    renderGalleryVideo(ep, '16:9');
  } else {
    renderGalleryVideo(ep, ep.format === '9:16' ? '9:16' : '16:9');
  }

  const kit = ep.viralFandomKit;
  const sc = ep.scriptScorecard;
  const captionFull = kit ? `${kit.socialCaptionTh} ${(kit.hashtags || []).join(' ')}`.trim() : '';

  $('galViralKitArea').innerHTML = `
    <div style="text-align:left;">
      <div class="btn-row" style="margin-bottom:12px;">
        ${ep.video9x16Url ? `<a class="btn-green btn-sm" style="text-decoration:none;" href="/api/download/${encodeURIComponent(ep.slug)}/final_9x16.mp4" download>⬇ MP4 9:16</a>` : ''}
        ${ep.video16x9Url ? `<a class="btn-accent btn-sm" style="text-decoration:none;" href="/api/download/${encodeURIComponent(ep.slug)}/final_16x9.mp4" download>⬇ MP4 16:9</a>` : ''}
        ${!ep.video9x16Url && !ep.video16x9Url ? `<a class="btn-green btn-sm" style="text-decoration:none;" href="/api/download/${encodeURIComponent(ep.slug)}/final.mp4" download>⬇ ดาวน์โหลด MP4</a>` : ''}
        ${ep.thumbnailUrl ? `<a class="btn-ghost btn-sm" style="text-decoration:none;" href="/api/download/${encodeURIComponent(ep.slug)}/thumbnail.png" download>🖼 ปก PNG</a>` : ''}
        <button type="button" class="btn-danger btn-sm" id="galDeleteEpBtn">🗑 ลบไฟล์เรนเดอร์</button>
      </div>
      ${sc ? `<div style="margin-bottom:10px;"><span class="pill pill-ok">🏆 Script Score: ${sc.overallScore}/100 (${esc(sc.grade)})</span></div>` : ''}
      ${
        kit
          ? `
          <div class="dossier-sec">
            <h4>🔥 ชุดโพสต์ TikTok / Reels / YouTube Shorts</h4>
            <div class="kv-grid">
              <strong>Audio Hook:</strong><div>"${esc(kit.quotableAudioHookTh)}"</div>
              <strong>Pinned Comment:</strong><div>${esc(kit.pinnedCommentBaitTh)}</div>
              <strong>Easter Egg:</strong><div>${esc(kit.hiddenLoreEasterEgg)}</div>
              <strong>แคปชัน:</strong><div>${esc(captionFull)}</div>
            </div>
            <div class="btn-row" style="margin-top:10px;">
              <button type="button" class="btn-accent btn-sm" id="galCopyCapBtn">📋 คัดลอกแคปชัน</button>
              <button type="button" class="btn-ghost btn-sm" id="galCopyPinBtn">💬 คัดลอกคอมเมนต์ปักหมุด</button>
            </div>
          </div>
        `
          : `<div class="dossier-sec"><div style="font-size:13px;color:var(--muted);">ตอนเก่าก่อนเวอร์ชัน v9 — ยังไม่มี Viral Fandom Kit (สามารถเปิดไฟล์ในกองถ่ายแล้วกด "AI ผ่าตัดเกลาบท" เพื่อสร้างชุดไวรัลได้ทันที)</div></div>`
      }
      ${ep.thumbnailUrl ? `<div style="margin-top:12px;"><div style="font-size:12.5px;color:var(--muted);margin-bottom:6px;">ภาพปกอัตโนมัติ (Thumbnail)</div><img src="${esc(ep.thumbnailUrl)}?t=${Date.now()}" style="width:100%;max-height:220px;object-fit:contain;border-radius:10px;border:1px solid var(--border);background:#040711;" /></div>` : ''}
    </div>
  `;

  $('galCopyCapBtn')?.addEventListener('click', () => copyText(captionFull, 'แคปชันโพสต์'));
  $('galCopyPinBtn')?.addEventListener('click', () => copyText(kit.pinnedCommentBaitTh, 'คอมเมนต์ปักหมุด'));
  $('galDeleteEpBtn')?.addEventListener('click', async () => {
    if (!confirm(`ยืนยันลบโฟลเดอร์เรนเดอร์ "${ep.title}" (${ep.slug}) ออกจาก output/?`)) return;
    await apiJson(`/api/episodes/${encodeURIComponent(ep.slug)}`, { method: 'DELETE' });
    toast('ลบโฟลเดอร์วิดีโอแล้ว', 'warn');
    state.selectedEpisode = null;
    $('galPlayerArea').innerHTML = '<div class="empty-emoji">🍿</div><p>เลือกวิดีโอด้านล่างเพื่อพรีวิว</p>';
    await Promise.all([loadEpisodes(), loadHealth()]);
  });
}

function renderGalleryVideo(ep, aspect) {
  state.galleryAspect = aspect;
  $('galBtn9x16').classList.toggle('active', aspect === '9:16');
  $('galBtn16x9').classList.toggle('active', aspect === '16:9');
  const src =
    aspect === '9:16'
      ? ep.video9x16Url || ep.videoUrl
      : ep.video16x9Url || ep.videoUrl;
  $('galPlayerArea').innerHTML = `
    <div class="video-stage ${aspect === '9:16' ? 'portrait' : ''}">
      <video controls playsinline src="${esc(src)}?t=${Date.now()}"></video>
    </div>
  `;
}

/* ==================== SYSTEM SETTINGS & ASSETS ==================== */
function populateSettingsForm(s) {
  if (!s) return;
  $('setLlmProvider').value = s.defaultLlmProvider || 'gemini';
  $('setLlmModel').value = s.defaultLlmModel || '';
  $('setFallbackModels').value = s.fallbackModelsCsv || 'gemini-2.5-flash,gemini-2.5-pro';
  if (s.defaultVoice) $('setDefaultVoice').value = s.defaultVoice;
  if (s.defaultDirectorStyle) $('setDefaultDirectorStyle').value = s.defaultDirectorStyle;
  $('setTargetSeconds').value = s.defaultTargetSeconds || 65;
  $('setMinScore').value = s.minGreenlightScore || 85;
  $('setConcurrency').value = s.renderConcurrency || 2;
  $('setAutoRewrite').checked = s.autoRewritePass !== false;
}

function renderAssetsGallery() {
  const box = $('sysAssetsGallery');
  const { sprites = [], sets = [] } = state.assets;
  if (!sprites.length && !sets.length) {
    box.innerHTML = '<div class="empty-state">ยังไม่พบไฟล์ภาพใน public/cinema/</div>';
    return;
  }

  box.innerHTML = `
    <h4 style="margin:0 0 8px;color:#FDE68A;">🧑‍🎨 สไปรต์ตัวละครวาดสตูดิโอ (${sprites.length} ภาพ)</h4>
    <div class="assets-grid" style="margin-bottom:20px;">
      ${sprites
        .map(
          (sp) => `
        <div class="asset-tile">
          <img src="${esc(sp.url)}" alt="${esc(sp.name)}" loading="lazy" />
          <div class="asset-caption">
            <div style="font-weight:700;">${esc(sp.name)}</div>
            <div style="color:var(--muted);font-size:11px;">${esc(sp.series)} ${sp.hasV7Rig ? '• <span style="color:#6EE7B7;">v7 Rig ✅</span>' : ''}</div>
          </div>
        </div>
      `
        )
        .join('')}
    </div>
    <h4 style="margin:0 0 8px;color:#FDE68A;">🏙 ฉากพื้นหลังอนิเมะ (Painted Background Sets — ${sets.length} ภาพ)</h4>
    <div class="assets-grid">
      ${sets
        .map(
          (st) => `
        <div class="asset-tile set-tile">
          <img src="${esc(st.url)}" alt="${esc(st.name)}" loading="lazy" />
          <div class="asset-caption">
            <div style="font-weight:700;">${esc(st.name)}</div>
            <div style="color:var(--muted);font-size:11px;">${esc(st.series)}</div>
          </div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

async function runLlmPingTest() {
  const box = $('sysPingResult');
  box.classList.remove('hidden');
  box.textContent = '⏳ กำลังทดสอบเชื่อมต่อ AI LLM...';
  try {
    const res = await apiJson('/api/system/test-llm', {
      method: 'POST',
      body: JSON.stringify({
        llmProvider: $('setLlmProvider').value,
        llmModel: $('setLlmModel').value.trim() || undefined,
      }),
    });
    box.textContent = `✅ เชื่อมต่อสำเร็จ! (${res.provider}/${res.model} • ${res.latencyMs}ms)`;
    toast(`✅ เชื่อมต่อ AI สำเร็จ (${res.latencyMs}ms)`, 'ok');
  } catch (err) {
    box.textContent = `❌ เชื่อมต่อไม่สำเร็จ: ${err.message}`;
    toast(`เชื่อมต่อ AI ไม่สำเร็จ: ${err.message}`, 'err');
  }
}

/* ==================== WIRE EVENT LISTENERS ==================== */
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('.subtab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchWritersTab(btn.dataset.wtab));
});

document.querySelectorAll('.shortcut-card').forEach((card) => {
  card.addEventListener('click', () => {
    if (card.dataset.wmode) switchWritersTab(card.dataset.wmode);
    switchView(card.dataset.jump);
  });
});

$('quickNewEpisodeBtn').addEventListener('click', () => {
  switchWritersTab('episode');
  switchView('writers');
});
$('quickRenderBtn').addEventListener('click', () => switchView('storyboard'));
$('liveJobPill').addEventListener('click', () => switchView('overview'));
$('globalRefreshBtn').addEventListener('click', () => {
  bootstrap();
  toast('รีเฟรชข้อมูลสตูดิโอทั้งหมดแล้ว', 'ok');
});
$('refreshJobsBtn').addEventListener('click', loadJobs);
$('overviewTestLlmBtn').addEventListener('click', () => {
  switchView('system');
  runLlmPingTest();
});
$('sysTestLlmBtn').addEventListener('click', runLlmPingTest);
$('sysRefreshHealthBtn').addEventListener('click', loadHealth);
$('sysRefreshAssetsBtn').addEventListener('click', loadAssets);
$('galRefreshBtn').addEventListener('click', loadEpisodes);
$('seriesNewForgeBtn').addEventListener('click', () => {
  switchWritersTab('series');
  switchView('writers');
});

$('wrPrimaryStyle').addEventListener('change', renderDirectorDnaCards);

$('wrRunEpisodeBtn').addEventListener('click', async () => {
  const concept = $('wrConceptInput').value.trim();
  if (!concept) {
    toast('กรุณากรอกพล็อตตอนก่อนเริ่มห้องเขียนบทครับ', 'warn');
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
    toast('🧠 เปิดประชุมห้องเขียนบท 5 ขั้นตอนแบบ Live Stream แล้ว!', 'ok');
    attachJobStream(data.jobId);
  } catch (err) {
    toast(err.message, 'err');
  }
});

$('wrRunSeriesBtn').addEventListener('click', async () => {
  const premise = $('wrPremiseInput').value.trim();
  if (!premise) {
    toast('กรุณากรอกไอเดียตั้งต้นซีรีส์ก่อนครับ', 'warn');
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
    toast('🌌 เริ่มสร้างจักรวาลซีรีส์และจิตวิทยาตัวละครแล้ว!', 'ok');
    attachJobStream(data.jobId);
  } catch (err) {
    toast(err.message, 'err');
  }
});

$('wrAuditScriptSelect').addEventListener('change', async (e) => {
  const fn = e.target.value;
  if (!fn) return;
  try {
    const data = await apiJson(`/api/scripts/${encodeURIComponent(fn)}`);
    $('wrAuditJsonInput').value = JSON.stringify(data.project, null, 2);
  } catch (err) {
    toast(err.message, 'err');
  }
});

$('wrRunAuditBtn').addEventListener('click', async () => {
  const btn = $('wrRunAuditBtn');
  let rawProject;
  try {
    rawProject = JSON.parse($('wrAuditJsonInput').value);
  } catch {
    toast('รูปแบบ JSON ไม่ถูกต้อง', 'err');
    return;
  }
  btn.disabled = true;
  btn.textContent = '⏳ กำลังตรวจ 8 ด้าน...';
  try {
    const data = await apiJson('/api/writers-room/audit', {
      method: 'POST',
      body: JSON.stringify({ rawProject, directorStyle: $('wrPrimaryStyle').value }),
    });
    $('wrDossierCard').innerHTML = renderScorecardBlock(
      data.scorecard,
      `🩺 ผลตรวจสุขภาพบท: ${rawProject.title || 'Script Audit'}`
    );
    toast(`ตรวจบทเสร็จแล้ว: ${data.scorecard.overallScore}/100 (${data.scorecard.grade})`, 'ok');
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = '🩺 ตรวจคะแนน 8 ด้าน (Script Doctor)';
  }
});

$('wrRunPunchUpBtn').addEventListener('click', async () => {
  let rawProject;
  try {
    rawProject = JSON.parse($('wrAuditJsonInput').value);
  } catch {
    toast('กรุณาเลือกไฟล์บทหรือวาง JSON ที่ถูกต้องก่อนผ่าตัดเกลาบท', 'err');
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
    toast('✨ ส่งเข้าห้องผ่าตัดเกลาบท AI แล้ว! ติดตามความคืบหน้าสดทางด้านขวา', 'ok');
    attachJobStream(data.jobId);
  } catch (err) {
    toast(err.message, 'err');
  }
});

// Storyboard controls
$('sbScriptSelect').addEventListener('change', (e) => loadScriptIntoStoryboard(e.target.value));
$('sbReloadListBtn').addEventListener('click', async () => {
  await loadScripts();
  if (state.activeScriptName) await loadScriptIntoStoryboard(state.activeScriptName);
  toast('รีโหลดคลังบทแล้ว', 'ok');
});
$('sbToggleJsonBtn').addEventListener('click', () => {
  state.showRawJson = !state.showRawJson;
  renderStoryboardEditor();
});
$('sbOpenRenderBtn').addEventListener('click', () => {
  $('sbRenderDrawer').classList.toggle('hidden');
});
$('sbSaveBtn').addEventListener('click', async () => {
  if (!state.activeProject) return;
  try {
    if (state.activeScriptName) {
      await apiJson(`/api/scripts/${encodeURIComponent(state.activeScriptName)}`, {
        method: 'PUT',
        body: JSON.stringify({ project: state.activeProject }),
      });
      toast(`💾 บันทึก episodes/${state.activeScriptName} เรียบร้อยแล้ว!`, 'ok');
    } else {
      const res = await apiJson('/api/scripts', {
        method: 'POST',
        body: JSON.stringify({ project: state.activeProject }),
      });
      state.activeScriptName = res.filename;
      toast(`💾 สร้างไฟล์บทใหม่ episodes/${res.filename} แล้ว!`, 'ok');
    }
    await loadScripts();
  } catch (err) {
    toast(`บันทึกบทไม่สำเร็จ: ${err.message}`, 'err');
  }
});
$('sbAuditBtn').addEventListener('click', async () => {
  if (!state.activeProject) return;
  toast('🩺 กำลังส่งบทปัจจุบันเข้า Script Doctor 8 ด้าน...', 'info');
  try {
    const data = await apiJson('/api/writers-room/audit', {
      method: 'POST',
      body: JSON.stringify({ rawProject: state.activeProject }),
    });
    state.activeProject.scriptScorecard = data.scorecard;
    renderStoryboardEditor();
    $('wrDossierCard').innerHTML = renderScorecardBlock(
      data.scorecard,
      `🩺 ผลตรวจ: ${state.activeProject.title}`
    );
    switchWritersTab('audit');
    switchView('writers');
    toast(`ผลตรวจ: ${data.scorecard.overallScore}/100 (Grade ${data.scorecard.grade})`, 'ok');
  } catch (err) {
    toast(err.message, 'err');
  }
});
$('sbPunchUpBtn').addEventListener('click', async () => {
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
    attachJobStream(data.jobId);
    toast('✨ เริ่ม AI ผ่าตัดเกลาบทแบบสดแล้ว!', 'ok');
  } catch (err) {
    toast(err.message, 'err');
  }
});
$('sbStartRenderBtn').addEventListener('click', async () => {
  if (!state.activeProject) return;
  await startCinemaRenderJob({
    rawProject: state.activeProject,
    scriptFilename: state.activeScriptName || undefined,
  });
});

// Gallery Aspect Switcher
$('galBtn9x16').addEventListener('click', () => {
  if (state.selectedEpisode) renderGalleryVideo(state.selectedEpisode, '9:16');
});
$('galBtn16x9').addEventListener('click', () => {
  if (state.selectedEpisode) renderGalleryVideo(state.selectedEpisode, '16:9');
});

// Studio Settings Form
$('studioSettingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const res = await apiJson('/api/system/settings', {
      method: 'PUT',
      body: JSON.stringify({
        defaultLlmProvider: $('setLlmProvider').value,
        defaultLlmModel: $('setLlmModel').value.trim(),
        fallbackModelsCsv: $('setFallbackModels').value.trim(),
        defaultVoice: $('setDefaultVoice').value,
        defaultDirectorStyle: $('setDefaultDirectorStyle').value,
        defaultTargetSeconds: Number($('setTargetSeconds').value) || 65,
        minGreenlightScore: Number($('setMinScore').value) || 85,
        renderConcurrency: Number($('setConcurrency').value) || 2,
        autoRewritePass: $('setAutoRewrite').checked,
      }),
    });
    state.config.settings = res.settings;
    toast('💾 บันทึกการตั้งค่าสตูดิโอเรียบร้อยแล้ว!', 'ok');
    loadHealth();
  } catch (err) {
    toast(`บันทึกตั้งค่าไม่สำเร็จ: ${err.message}`, 'err');
  }
});

/* ==================== ANTIGRAVITY TWO-WAY BRIDGE ==================== */
async function loadAntigravityBridge() {
  try {
    const data = await apiJson('/api/antigravity/status');
    const stEl = $('agyBridgeStatus');
    const listEl = $('agyConvList');
    if (stEl) {
      const pluginPill = data.pluginInstalled
        ? '<span class="pill pill-ok">🔌 Plugin: sakugaforge ติดตั้งแล้ว</span>'
        : '<span class="pill pill-warn">Plugin: ยังไม่พบ</span>';
      const livePill = data.liveConnected
        ? '<span class="pill pill-ok">🤖 Antigravity Live Connected</span>'
        : '<span class="pill pill-blue">Standalone Mode (คัดลอกคำสั่งเข้า Antigravity ได้)</span>';
      stEl.innerHTML = `<div class="btn-row">${pluginPill}${livePill}</div>`;
    }
    if (listEl) {
      const convs = data.conversations || [];
      if (!convs.length) {
        listEl.innerHTML =
          '<div class="job-meta" style="padding:6px 0;">เมื่อสั่งงานผ่าน Antigravity หรือเปิดผ่าน Sidebar/Side Pane แชทล่าสุดจะปรากฏที่นี่</div>';
      } else {
        listEl.innerHTML = convs
          .slice(0, 5)
          .map((c) => {
            const running = c.runState === 'RUN_STATE_RUNNING';
            return `<div class="job-card" style="padding:8px 10px;">
              <div class="job-head" style="margin:0;">
                <span class="job-title" style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.title)}</span>
                <span class="pill ${running ? 'pill-warn' : 'pill-ok'}">${running ? 'กำลังทำงาน' : 'พร้อม'}</span>
              </div>
            </div>`;
          })
          .join('');
      }
    }
  } catch {
    // ignore
  }
}

async function dispatchToAntigravity(promptText, title) {
  try {
    const res = await apiJson('/api/antigravity/dispatch', {
      method: 'POST',
      body: JSON.stringify({ prompt: promptText, title }),
    });
    if (res.ok) {
      toast('🤖 ส่งคำสั่งเปิดงานใหม่ใน Antigravity เรียบร้อยแล้ว!', 'ok');
      loadAntigravityBridge();
    } else if (res.offline) {
      await copyText(promptText, 'คำสั่งสำหรับ Antigravity');
    }
  } catch (err) {
    toast(`ส่งงานไป Antigravity ไม่สำเร็จ: ${err.message}`, 'err');
  }
}

$('agyRefreshBtn')?.addEventListener('click', () => {
  loadAntigravityBridge();
  toast('อัปเดตสถานะการเชื่อมต่อ Antigravity แล้ว', 'ok');
});

$('agyDispatchBtn')?.addEventListener('click', async () => {
  const txt = $('agyPromptInput')?.value.trim();
  if (!txt) {
    toast('กรุณากรอกคำสั่งก่อนส่งให้ Antigravity ครับ', 'warn');
    return;
  }
  await dispatchToAntigravity(txt, `SakugaForge Studio: ${txt.slice(0, 36)}`);
  $('agyPromptInput').value = '';
});

$('sbSendAgyBtn')?.addEventListener('click', async () => {
  if (!state.activeProject) return;
  const fn = state.activeScriptName || 'current-script.json';
  const prompt = `ช่วยตรวจสอบและพัฒนาบท SakugaForge ไฟล์ episodes/${fn} ("${state.activeProject.title}") ด้วยเครื่องมือ sakugaforge_open_studio และช่วยดูจุดที่ปรับให้สนุก/ไวรัลยิ่งขึ้นก่อนเรนเดอร์จริงครับ`;
  await dispatchToAntigravity(prompt, `SakugaForge Review: ${state.activeProject.title}`);
});

bootstrap();
