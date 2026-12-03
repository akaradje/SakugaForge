import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps/app-with-deps';

interface SnapshotData {
  workspaceRoot: string;
  webStudioUrl: string;
  webStudioRunning: boolean;
  counts: {
    series: number;
    scripts: number;
    episodes: number;
    sprites: number;
    sets: number;
  };
  directorStyles: Array<{
    id: string;
    nameTh: string;
    nameEn: string;
    inspirations: string[];
  }>;
  series: Array<{
    seriesId: string;
    seriesTitle: string;
    tagline?: string;
    directorStyle?: string;
    nextEpisodeNumber: number;
    worldLore: string;
    recurringActors: Array<{
      id: string;
      name: string;
      role: string;
      voiceProfile: string;
      psychology?: {
        externalWant?: string;
        internalNeed?: string;
        ghostWound?: string;
        theLie?: string;
        catchphrase?: string;
      };
    }>;
    seasonArc?: Array<{
      episodeNumber: number;
      workingTitle: string;
      arcFunction: string;
      coreConflict: string;
      keyTwistOrPayoff: string;
    }>;
  }>;
  scripts: Array<{
    filename: string;
    absPath: string;
    title: string;
    seriesId: string | null;
    episodeNumber: number | null;
    shotsCount: number;
    score: number | null;
    grade: string | null;
    directorStyle: string | null;
  }>;
  episodes: Array<{
    slug: string;
    title: string;
    format: string;
    has9x16: boolean;
    has16x9: boolean;
    sizeMB: number;
    createdAt: string;
  }>;
}

interface ActiveScriptData {
  filename: string;
  absPath: string;
  project: {
    title: string;
    subtitle?: string;
    seriesId?: string;
    episodeNumber?: number;
    directorStyle?: string;
    actors: Array<{ id: string; name: string; voiceProfile?: string }>;
    shots: Array<{
      shotId: string;
      actNumber: number;
      emotionalTension: number;
      setting: string;
      performance: { actorId: string };
      audio: { dialogueTh?: string; voiceEmotionTag?: string };
      dramaStage?: { sceneMode?: string; locationSlate?: string };
      soundDesign?: { acousticSpace?: string };
    }>;
    scriptScorecard?: {
      overallScore: number;
      grade: string;
      passedGreenlight: boolean;
      verdictTh: string;
      pillars: Record<string, { score: number; note: string }>;
      strengths?: string[];
      weaknesses?: string[];
    };
    viralFandomKit?: {
      quotableAudioHookTh?: string;
      pinnedCommentBaitTh?: string;
      hiddenLoreEasterEgg?: string;
      socialCaptionTh?: string;
      hashtags?: string[];
    };
  };
}

const state = {
  tab: 'overview' as 'overview' | 'scripts' | 'series' | 'outputs',
  snapshot: null as SnapshotData | null,
  activeScript: null as ActiveScriptData | null,
  activeScorecard: null as ActiveScriptData['project']['scriptScorecard'] | null,
  scorecardHeading: '',
  selectedSeriesId: '' as string,
  statusText: 'กำลังเชื่อมต่อ SakugaForge Studio...',
  canMessage: false,
  canContext: false,
  canOpenLinks: false,
};

const app = new App({ name: 'SakugaForge Studio', version: '9.5.0' }, {});

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setStatus(msg: string) {
  state.statusText = msg;
  const el = document.getElementById('statusLine');
  if (el) el.textContent = msg;
}

function fileUriFromPath(winOrPosixPath: string): string {
  const norm = winOrPosixPath.replace(/\\/g, '/');
  return norm.startsWith('/') ? `file://${norm}` : `file:///${norm}`;
}

async function callToolJson<T = Record<string, unknown>>(
  name: string,
  args: Record<string, unknown> = {}
): Promise<T> {
  const res = await app.callServerTool({ name, arguments: args });
  if (res.isError) {
    const errTxt = (res.content || [])
      .map((c) => ('text' in c ? c.text : ''))
      .join(' ');
    throw new Error(errTxt || `Tool ${name} failed`);
  }
  if (res.structuredContent && typeof res.structuredContent === 'object') {
    return res.structuredContent as T;
  }
  const text = (res.content || [])
    .map((c) => ('text' in c ? c.text : ''))
    .join('\n');
  try {
    return JSON.parse(text) as T;
  } catch {
    return { text } as unknown as T;
  }
}

async function refreshSnapshot() {
  setStatus('กำลังโหลดข้อมูล SakugaForge Studio...');
  try {
    const snap = await callToolJson<SnapshotData>('sakugaforge_app_snapshot');
    state.snapshot = snap;
    if (!state.selectedSeriesId && snap.series.length > 0) {
      state.selectedSeriesId = snap.series[0].seriesId;
    }
    setStatus(
      `พร้อมใช้งาน • ${snap.counts.series} ซีรีส์ • ${snap.counts.scripts} บท • ${snap.counts.episodes} วิดีโอ`
    );
    render();
  } catch (err) {
    setStatus(`โหลดไม่สำเร็จ: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function openScript(filename: string) {
  setStatus(`กำลังเปิดบท ${filename}...`);
  try {
    const data = await callToolJson<ActiveScriptData>('sakugaforge_app_get_script', {
      filename,
    });
    state.activeScript = data;
    state.activeScorecard = data.project.scriptScorecard || null;
    state.scorecardHeading = data.project.title;
    state.tab = 'scripts';
    setStatus(`เปิดบท "${data.project.title}" (${data.project.shots.length} ช็อต)`);
    render();
  } catch (err) {
    setStatus(`เปิดบทไม่สำเร็จ: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function sendToAntigravityChat(promptText: string, label: string) {
  if (state.canMessage) {
    try {
      await app.sendMessage({
        role: 'user',
        content: [{ type: 'text', text: promptText }],
      });
      setStatus(`ส่งคำสั่ง "${label}" เข้าแชท Antigravity แล้ว!`);
      return;
    } catch (err) {
      setStatus(`ส่งข้อความไม่สำเร็จ: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  // Fallback when in global full-page view without a conversation
  try {
    await navigator.clipboard.writeText(promptText);
    setStatus(`คัดลอกคำสั่ง "${label}" แล้ว — นำไปวางในแชท Antigravity ได้เลย!`);
  } catch {
    setStatus(`คำสั่งพร้อมใช้: ${promptText.slice(0, 80)}...`);
  }
}

async function attachContextToChat(text: string) {
  if (!state.canContext) return;
  try {
    await app.updateModelContext({
      content: [{ type: 'text', text }],
    });
    setStatus('แนบข้อมูลบทเข้าข้อความถัดไปของ Antigravity แล้ว!');
  } catch {
    // ignore
  }
}

async function openFileInAntigravityPane(absPath: string) {
  try {
    const uri = fileUriFromPath(absPath);
    await (app as unknown as {
      request: (req: unknown, schema?: unknown) => Promise<unknown>;
    }).request({
      method: 'com.google.antigravity/toggle-aux-pane',
      params: { tabType: 'fileView', uri },
    });
    setStatus(`เปิดไฟล์ใน Side Pane แล้ว`);
  } catch {
    setStatus(`พาธไฟล์: ${absPath}`);
  }
}

async function openWebStudio() {
  setStatus('กำลังตรวจสอบ/เปิด Web Studio (http://localhost:3456)...');
  try {
    const res = await callToolJson<{ ok: boolean; url: string }>(
      'sakugaforge_app_start_web_studio'
    );
    const url = res.url || 'http://localhost:3456';
    if (state.canOpenLinks) {
      await app.openLink({ url });
      setStatus(`เปิด Web Studio ที่ ${url} แล้ว!`);
    } else {
      setStatus(`Web Studio พร้อมใช้งานที่ ${url}`);
    }
    await refreshSnapshot();
  } catch (err) {
    setStatus(`เปิด Web Studio ไม่สำเร็จ: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function renderScorecardHtml(
  sc: ActiveScriptData['project']['scriptScorecard'],
  title: string
): string {
  if (!sc) return '';
  const labels: Array<[string, string]> = [
    ['hookPower', '⚡ 1. Hook 0–2.5s'],
    ['causalityTightness', '🔗 2. But/Therefore'],
    ['characterDepth', '🧠 3. จิตวิทยาตัวละคร'],
    ['subtextShowDontTell', '🧊 4. Subtext'],
    ['emotionalPacingAndWhiplash', '🎢 5. Pacing/Whiplash'],
    ['dialogueCraftThai', '💬 6. ภาษาพูดไทย'],
    ['cliffhangerZeigarnik', '🪝 7. Cliffhanger'],
    ['viralShareAndFandom', '🔥 8. Viral/Fandom'],
  ];
  return `
    <div class="card score-card">
      <div class="row-between">
        <div>
          <div class="title-sm">🏆 Script Doctor: ${esc(title)}</div>
          <div class="muted">${esc(sc.verdictTh)}</div>
        </div>
        <div class="grade-pill ${sc.passedGreenlight ? 'ok' : 'warn'}">${esc(sc.grade)} • ${sc.overallScore}/100</div>
      </div>
      <div class="pillars">
        ${labels
          .map(([k, lbl]) => {
            const p = sc.pillars?.[k];
            if (!p) return '';
            return `<div class="pillar">
              <div class="row-between"><span>${esc(lbl)}</span><strong>${p.score}</strong></div>
              <div class="bar"><div class="fill" style="width:${Math.min(100, p.score)}%"></div></div>
            </div>`;
          })
          .join('')}
      </div>
    </div>
  `;
}

function render() {
  const root = document.getElementById('appRoot');
  if (!root) return;
  const snap = state.snapshot;

  let bodyHtml = '';
  if (!snap) {
    bodyHtml = `<div class="card muted" style="text-align:center;padding:24px;">กำลังเชื่อมต่อข้อมูลจาก SakugaForge Studio...</div>`;
  } else if (state.tab === 'overview') {
    bodyHtml = `
      <div class="kpi-row">
        <div class="kpi"><div class="kpi-n">${snap.counts.series}</div><div class="kpi-l">ซีรีส์</div></div>
        <div class="kpi"><div class="kpi-n">${snap.counts.scripts}</div><div class="kpi-l">บทพร้อมถ่าย</div></div>
        <div class="kpi"><div class="kpi-n">${snap.counts.episodes}</div><div class="kpi-l">วิดีโอ</div></div>
        <div class="kpi"><div class="kpi-n">${snap.counts.sprites + snap.counts.sets}</div><div class="kpi-l">Assets</div></div>
      </div>
      ${state.activeScorecard ? renderScorecardHtml(state.activeScorecard, state.scorecardHeading) : ''}
      <div class="card">
        <div class="row-between" style="margin-bottom:8px;">
          <div class="title-sm">🎬 บทล่าสุดในคลัง episodes/</div>
          <button class="btn-ghost" data-go-tab="scripts">ดูทั้งหมด</button>
        </div>
        <div class="list">
          ${snap.scripts
            .slice(0, 5)
            .map(
              (s) => `
            <div class="list-row">
              <div style="min-width:0;flex:1;">
                <div class="row-title">${esc(s.title)}</div>
                <div class="muted">${esc(s.filename)} • ${s.shotsCount} ช็อต ${s.score !== null ? `• 🏆 ${s.score}/100 (${esc(s.grade)})` : ''}</div>
              </div>
              <button class="btn-primary" data-open-script="${esc(s.filename)}">เปิดแก้บท</button>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
      <div class="card">
        <div class="title-sm" style="margin-bottom:8px;">⚡ สั่งงานด่วนร่วมกับ Antigravity</div>
        <div class="btn-wrap">
          <button class="btn-accent" id="actWriteNewEp">✍️ ให้ Antigravity ประชุมเขียนบทตอนใหม่ (Grade S)</button>
          <button class="btn-ghost" id="actForgeSeries">🌌 ให้ Antigravity สร้างจักรวาลซีรีส์ใหม่</button>
          <button class="btn-ghost" id="actOpenWeb">🌐 เปิด Web Studio เต็มจอ (${snap.webStudioRunning ? 'ออนไลน์' : 'เปิดเซิร์ฟเวอร์'})</button>
        </div>
      </div>
    `;
  } else if (state.tab === 'scripts') {
    const active = state.activeScript;
    bodyHtml = `
      <div class="card">
        <div class="row-between" style="gap:8px;flex-wrap:wrap;">
          <select id="scriptPicker" style="flex:1;min-width:200px;">
            <option value="">-- เลือกไฟล์บทใน episodes/ --</option>
            ${snap.scripts
              .map(
                (s) =>
                  `<option value="${esc(s.filename)}" ${active?.filename === s.filename ? 'selected' : ''}>${esc(s.title)} (${s.shotsCount} ช็อต${s.score !== null ? ` • ${s.score}/100` : ''})</option>`
              )
              .join('')}
          </select>
          ${
            active
              ? `<div class="btn-wrap">
                  <button class="btn-primary" id="btnSaveScript">💾 บันทึกบท</button>
                  <button class="btn-accent" id="btnAskPunchUp">✨ ส่ง Antigravity ผ่าตัดเกลาบท</button>
                  <button class="btn-ok" id="btnAskRender">🎬 สั่ง Antigravity เรนเดอร์ 9:16+16:9</button>
                  <button class="btn-ghost" id="btnOpenFilePane">📄 เปิดไฟล์</button>
                </div>`
              : ''
          }
        </div>
      </div>
      ${active?.project.scriptScorecard ? renderScorecardHtml(active.project.scriptScorecard, active.project.title) : ''}
      ${
        active
          ? `<div class="list">
              ${active.project.shots
                .map((sh, i) => {
                  const actor = active.project.actors.find((a) => a.id === sh.performance?.actorId);
                  const dlg = sh.audio?.dialogueTh || '';
                  return `
                  <div class="card shot-row" data-sidx="${i}">
                    <div class="row-between" style="margin-bottom:6px;">
                      <div><strong>#${i + 1} ${esc(sh.shotId)}</strong> <span class="tag">Act ${sh.actNumber}</span> <span class="tag">${esc(actor?.name || sh.performance?.actorId)}</span> <span class="tag">T${sh.emotionalTension}</span></div>
                      <button class="btn-ghost" data-audition-idx="${i}" ${!dlg.trim() ? 'disabled' : ''}>🔊 ฟังเสียง</button>
                    </div>
                    <textarea class="dlg-input" rows="2" data-dlg-idx="${i}" placeholder="(ช็อตเงียบ Show Don't Tell)">${esc(dlg)}</textarea>
                  </div>
                `;
                })
                .join('')}
            </div>`
          : `<div class="card muted" style="text-align:center;padding:20px;">เลือกไฟล์บทด้านบนเพื่ออ่าน แก้บทพูดไทย ทดลองฟังเสียง และส่งให้ Antigravity ทำงานต่อ</div>`
      }
    `;
  } else if (state.tab === 'series') {
    const sel =
      snap.series.find((b) => b.seriesId === state.selectedSeriesId) || snap.series[0];
    bodyHtml = `
      <div class="card">
        <div class="btn-wrap">
          ${snap.series
            .map(
              (b) =>
                `<button class="${sel?.seriesId === b.seriesId ? 'btn-primary' : 'btn-ghost'}" data-pick-series="${esc(b.seriesId)}">${esc(b.seriesTitle)} (EP.${b.nextEpisodeNumber})</button>`
            )
            .join('')}
        </div>
      </div>
      ${
        sel
          ? `<div class="card">
              <div class="title-sm">${esc(sel.seriesTitle)} <code>${esc(sel.seriesId)}</code></div>
              <div class="muted" style="margin:4px 0 8px;">${esc(sel.worldLore)}</div>
              <div class="title-sm" style="margin:10px 0 6px;">🧠 ตัวละครหลัก (${sel.recurringActors.length})</div>
              <div class="list">
                ${sel.recurringActors
                  .map(
                    (a) => `<div class="list-row">
                    <div>
                      <strong>${esc(a.name)}</strong> <span class="tag">${esc(a.role)}</span>
                      ${a.psychology?.externalWant ? `<div class="muted">Want: ${esc(a.psychology.externalWant)}</div>` : ''}
                      ${a.psychology?.catchphrase ? `<div class="muted">คำติดปาก: "${esc(a.psychology.catchphrase)}"</div>` : ''}
                    </div>
                  </div>`
                  )
                  .join('')}
              </div>
              ${
                sel.seasonArc?.length
                  ? `<div class="title-sm" style="margin:12px 0 6px;">📅 ผังซีซั่น 1 (คลิกสั่ง Antigravity เขียนบททันที)</div>
                    <div class="list">
                      ${sel.seasonArc
                        .map(
                          (ep) => `<div class="list-row">
                          <div style="flex:1;"><strong>EP.${ep.episodeNumber}: ${esc(ep.workingTitle)}</strong><div class="muted">${esc(ep.coreConflict)}</div></div>
                          <button class="btn-accent" data-send-ep="${ep.episodeNumber}">🤖 เขียน EP.${ep.episodeNumber}</button>
                        </div>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </div>`
          : ''
      }
    `;
  } else if (state.tab === 'outputs') {
    bodyHtml = `
      <div class="card">
        <div class="row-between">
          <div>
            <div class="title-sm">🌐 SakugaForge Web Studio Control Center</div>
            <div class="muted">${esc(snap.webStudioUrl)} • ${snap.webStudioRunning ? 'กำลังออนไลน์พร้อมใช้งาน' : 'พร้อมเปิดเซิร์ฟเวอร์อัตโนมัติ'}</div>
          </div>
          <button class="btn-primary" id="actOpenWeb2">🌐 เปิดเว็บเต็มจอ</button>
        </div>
      </div>
      <div class="card">
        <div class="title-sm" style="margin-bottom:8px;">🎬 วิดีโอที่เรนเดอร์แล้ว (${snap.episodes.length} ตอน)</div>
        <div class="list">
          ${snap.episodes
            .map(
              (ep) => `<div class="list-row">
              <div>
                <div class="row-title">${esc(ep.title)}</div>
                <div class="muted">${esc(ep.slug)} • ${ep.has9x16 ? '9:16 ' : ''}${ep.has16x9 ? '16:9' : ep.format} • ${ep.sizeMB} MB</div>
              </div>
              <span class="tag">พร้อมแจกจ่าย</span>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  root.innerHTML = `
    <header class="hdr">
      <div class="brand">
        <span class="logo">SF</span>
        <div>
          <div class="brand-name">SakugaForge Studio</div>
          <div class="muted" id="statusLine">${esc(state.statusText)}</div>
        </div>
      </div>
      <button class="btn-ghost" id="btnRefreshAll">🔄</button>
    </header>
    <nav class="tabs">
      <button class="tab ${state.tab === 'overview' ? 'active' : ''}" data-tab="overview">📊 ภาพรวม</button>
      <button class="tab ${state.tab === 'scripts' ? 'active' : ''}" data-tab="scripts">🎞️ บท &amp; เสียง</button>
      <button class="tab ${state.tab === 'series' ? 'active' : ''}" data-tab="series">📚 ซีรีส์</button>
      <button class="tab ${state.tab === 'outputs' ? 'active' : ''}" data-tab="outputs">🎬 คลังวิดีโอ</button>
    </nav>
    <main class="body">${bodyHtml}</main>
    <audio id="mcpAudio" hidden></audio>
  `;

  // Wire listeners
  root.querySelector('#btnRefreshAll')?.addEventListener('click', refreshSnapshot);
  root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      state.tab = b.dataset.tab as typeof state.tab;
      render();
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-go-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      state.tab = b.dataset.goTab as typeof state.tab;
      render();
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-open-script]').forEach((b) => {
    b.addEventListener('click', () => openScript(b.dataset.openScript!));
  });
  root.querySelector('#actOpenWeb')?.addEventListener('click', openWebStudio);
  root.querySelector('#actOpenWeb2')?.addEventListener('click', openWebStudio);
  root.querySelector('#actWriteNewEp')?.addEventListener('click', () => {
    sendToAntigravityChat(
      'ใช้เครื่องมือ SakugaForge Writers Room v9 (sakugaforge_write_episode) ช่วยคิดและเขียนบทหนังสั้นตอนใหม่ระดับ Grade S ให้หน่อยครับ',
      'เขียนบทตอนใหม่'
    );
  });
  root.querySelector('#actForgeSeries')?.addEventListener('click', () => {
    sendToAntigravityChat(
      'ใช้เครื่องมือ sakugaforge_forge_series ช่วยสร้างจักรวาลซีรีส์ใหม่พร้อมตัวละครเชิงจิตวิทยา 3 ตัวและผังซีซั่น 5 ตอนให้หน่อยครับ',
      'สร้างจักรวาลซีรีส์ใหม่'
    );
  });

  // Scripts tab wiring
  const picker = root.querySelector<HTMLSelectElement>('#scriptPicker');
  picker?.addEventListener('change', () => {
    if (picker.value) openScript(picker.value);
  });
  root.querySelectorAll<HTMLTextAreaElement>('[data-dlg-idx]').forEach((ta) => {
    ta.addEventListener('input', () => {
      const idx = Number(ta.dataset.dlgIdx);
      if (state.activeScript?.project.shots[idx]) {
        state.activeScript.project.shots[idx].audio.dialogueTh = ta.value;
      }
    });
  });
  root.querySelector('#btnSaveScript')?.addEventListener('click', async () => {
    if (!state.activeScript) return;
    setStatus('กำลังบันทึกบทลง episodes/...');
    try {
      await callToolJson('sakugaforge_app_save_script', {
        filename: state.activeScript.filename,
        project: state.activeScript.project,
      });
      setStatus(`💾 บันทึก episodes/${state.activeScript.filename} สำเร็จแล้ว!`);
      if (state.canContext) {
        await attachContextToChat(
          `ผู้ใช้เพิ่งแก้ไขและบันทึกไฟล์บท SakugaForge: episodes/${state.activeScript.filename} ("${state.activeScript.project.title}")`
        );
      }
    } catch (err) {
      setStatus(`บันทึกไม่สำเร็จ: ${err instanceof Error ? err.message : String(err)}`);
    }
  });
  root.querySelector('#btnAskPunchUp')?.addEventListener('click', () => {
    if (!state.activeScript) return;
    sendToAntigravityChat(
      `ใช้เครื่องมือ sakugaforge_punchup_script ผ่าตัดเกลาบท episodes/${state.activeScript.filename} ให้คะแนนพุ่งระดับ Grade S พร้อมสรุปคะแนน Before -> After ให้หน่อยครับ`,
      'AI ผ่าตัดเกลาบท'
    );
  });
  root.querySelector('#btnAskRender')?.addEventListener('click', () => {
    if (!state.activeScript) return;
    sendToAntigravityChat(
      `ใช้เครื่องมือ sakugaforge_render_episode เรนเดอร์บท episodes/${state.activeScript.filename} เป็นวิดีโอ 9:16 และ 16:9 ให้หน่อยครับ`,
      'สั่งเรนเดอร์ 9:16 + 16:9'
    );
  });
  root.querySelector('#btnOpenFilePane')?.addEventListener('click', () => {
    if (state.activeScript?.absPath) {
      openFileInAntigravityPane(state.activeScript.absPath);
    }
  });
  root.querySelectorAll<HTMLButtonElement>('[data-audition-idx]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!state.activeScript) return;
      const idx = Number(btn.dataset.auditionIdx);
      const sh = state.activeScript.project.shots[idx];
      const text = sh?.audio?.dialogueTh?.trim();
      if (!text) return;
      const actor = state.activeScript.project.actors.find(
        (a) => a.id === sh.performance?.actorId
      );
      btn.disabled = true;
      btn.textContent = '⏳...';
      try {
        const res = await callToolJson<{ dataUrl: string; durationSec: number }>(
          'sakugaforge_app_audition_line',
          {
            text,
            voiceProfile: actor?.voiceProfile || 'young_male_tech',
            voiceEmotionTag: sh.audio?.voiceEmotionTag || 'calm',
            acousticSpace: sh.soundDesign?.acousticSpace || 'office_room',
          }
        );
        const audio = document.getElementById('mcpAudio') as HTMLAudioElement | null;
        if (audio && res.dataUrl) {
          audio.src = res.dataUrl;
          await audio.play();
          setStatus(`🔊 เล่นเสียง ${actor?.name || 'ตัวละคร'} (${res.durationSec.toFixed(1)}s)`);
        }
      } catch (err) {
        setStatus(`ฟังเสียงไม่สำเร็จ: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        btn.disabled = false;
        btn.textContent = '🔊 ฟังเสียง';
      }
    });
  });

  // Series tab wiring
  root.querySelectorAll<HTMLButtonElement>('[data-pick-series]').forEach((b) => {
    b.addEventListener('click', () => {
      state.selectedSeriesId = b.dataset.pickSeries!;
      render();
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-send-ep]').forEach((b) => {
    b.addEventListener('click', () => {
      const sel = snap?.series.find((x) => x.seriesId === state.selectedSeriesId);
      const epNum = Number(b.dataset.sendEp);
      const plan = sel?.seasonArc?.find((e) => e.episodeNumber === epNum);
      if (!sel || !plan) return;
      sendToAntigravityChat(
        `ใช้ sakugaforge_write_episode เขียนบท EP.${epNum} ของซีรีส์ "${sel.seriesId}" ตามแผน "${plan.workingTitle}": ${plan.coreConflict} จุดหักมุม: ${plan.keyTwistOrPayoff}`,
        `เขียนบท EP.${epNum}`
      );
    });
  });
}

// Register handlers BEFORE app.connect() per SEP-1865 / Antigravity MCP App lifecycle!
app.ontoolinput = (params) => {
  const args = (params?.arguments || {}) as Record<string, unknown>;
  if (typeof args.tab === 'string') {
    state.tab = args.tab as typeof state.tab;
  }
  setStatus('กำลังรับข้อมูลจาก Antigravity...');
  render();
};

app.ontoolresult = (result) => {
  const sc = (result?.structuredContent || {}) as Record<string, unknown>;
  if (sc.snapshot && typeof sc.snapshot === 'object') {
    state.snapshot = sc.snapshot as SnapshotData;
    if (!state.selectedSeriesId && state.snapshot.series.length > 0) {
      state.selectedSeriesId = state.snapshot.series[0].seriesId;
    }
  }
  if (sc.activeScript && typeof sc.activeScript === 'object') {
    state.activeScript = sc.activeScript as ActiveScriptData;
    state.tab = 'scripts';
  }
  if (sc.scorecard && typeof sc.scorecard === 'object') {
    state.activeScorecard = sc.scorecard as ActiveScriptData['project']['scriptScorecard'];
    state.scorecardHeading = String(sc.title || 'Script Doctor Scorecard');
  }
  if (typeof sc.tab === 'string') {
    state.tab = sc.tab as typeof state.tab;
  }
  if (state.snapshot) {
    setStatus(
      `พร้อมใช้งาน • ${state.snapshot.counts.series} ซีรีส์ • ${state.snapshot.counts.scripts} บท • ${state.snapshot.counts.episodes} วิดีโอ`
    );
  }
  render();
};

app.onhostcontextchanged = (ctx) => {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function init() {
  render();
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

  const caps = app.getHostCapabilities();
  state.canMessage = Boolean(caps?.message);
  state.canContext = Boolean(caps?.updateModelContext);
  state.canOpenLinks = Boolean(caps?.openLinks);

  if (!state.snapshot) {
    await refreshSnapshot();
  }
}

init().catch((err) => {
  setStatus(`MCP App connect error: ${err instanceof Error ? err.message : String(err)}`);
});
