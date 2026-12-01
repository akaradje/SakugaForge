const state = {
  mode: 'cinema',
  eventSource: null,
};

const els = {
  envBadge: document.getElementById('envBadge'),
  modeButtons: document.querySelectorAll('.mode-btn'),
  cinemaSection: document.getElementById('cinemaModeSection'),
  cinemaSeriesSelect: document.getElementById('cinemaSeriesSelect'),
  cinemaConceptInput: document.getElementById('cinemaConceptInput'),
  cinemaFormatsSelect: document.getElementById('cinemaFormatsSelect'),
  cinemaDurationSelect: document.getElementById('cinemaDurationSelect'),
  cinemaJsonInput: document.getElementById('cinemaJsonInput'),
  loadCinemaSampleBtn: document.getElementById('loadCinemaSampleBtn'),
  aiSection: document.getElementById('aiModeSection'),
  jsonSection: document.getElementById('jsonModeSection'),
  form: document.getElementById('generateForm'),
  topicInput: document.getElementById('topicInput'),
  formatSelect: document.getElementById('formatSelect'),
  durationSelect: document.getElementById('durationSelect'),
  providerSelect: document.getElementById('providerSelect'),
  modelInput: document.getElementById('modelInput'),
  apiKeyInput: document.getElementById('apiKeyInput'),
  jsonInput: document.getElementById('jsonInput'),
  jsonFormatSelect: document.getElementById('jsonFormatSelect'),
  jsonFileInput: document.getElementById('jsonFileInput'),
  loadSampleBtn: document.getElementById('loadSampleBtn'),
  voiceSelect: document.getElementById('voiceSelect'),
  submitBtn: document.getElementById('submitBtn'),
  progressCard: document.getElementById('progressCard'),
  progressFill: document.getElementById('progressFill'),
  progressMessage: document.getElementById('progressMessage'),
  logBox: document.getElementById('logBox'),
  steps: document.querySelectorAll('.step'),
  previewTitle: document.getElementById('previewTitle'),
  previewEmpty: document.getElementById('previewEmpty'),
  previewContent: document.getElementById('previewContent'),
  videoPlayer: document.getElementById('videoPlayer'),
  thumbPreview: document.getElementById('thumbPreview'),
  downloadActions: document.getElementById('downloadActions'),
  downloadVideoBtn: document.getElementById('downloadVideoBtn'),
  downloadThumbBtn: document.getElementById('downloadThumbBtn'),
  historyList: document.getElementById('historyList'),
  refreshHistoryBtn: document.getElementById('refreshHistoryBtn'),
};

async function init() {
  try {
    const res = await fetch('/api/config');
    const cfg = await res.json();

    els.voiceSelect.innerHTML = cfg.voices
      .map((v) => `<option value="${v.id}">${v.label}</option>`)
      .join('');

    if (cfg.activeProvider) {
      els.providerSelect.value = cfg.activeProvider;
    }
    els.envBadge.textContent = cfg.hasEnvApiKey
      ? `AI พร้อม (${cfg.activeProvider})`
      : `โหมดพร้อมใช้ (ตั้ง Key หรือใช้ JSON)`;

    // Populate Series Bible selector
    const sRes = await fetch('/api/series');
    if (sRes.ok) {
      const sData = await sRes.json();
      const seriesOpts = (sData.series || [])
        .map(
          (b) =>
            `<option value="${b.seriesId}">${b.seriesTitle} (ถัดไป: EP.${b.nextEpisodeNumber})</option>`
        )
        .join('');
      els.cinemaSeriesSelect.innerHTML =
        '<option value="">ตอนเดี่ยวอิสระ (Standalone Short Film)</option>' + seriesOpts;
    }
  } catch (err) {
    console.error('Failed to load config:', err);
  }

  await loadHistory();
}

els.modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    els.modeButtons.forEach((b) => b.classList.toggle('active', b === btn));
    els.cinemaSection.classList.toggle('hidden', state.mode !== 'cinema');
    els.aiSection.classList.toggle('hidden', state.mode !== 'ai');
    els.jsonSection.classList.toggle('hidden', state.mode !== 'json');
  });
});

els.loadCinemaSampleBtn.addEventListener('click', async () => {
  const res = await fetch('/api/cinema/sample');
  if (!res.ok) {
    alert('ไม่พบไฟล์ตัวอย่าง Cinema');
    return;
  }
  els.cinemaJsonInput.value = await res.text();
});

els.loadSampleBtn.addEventListener('click', async () => {
  const res = await fetch('/api/sample-script');
  if (!res.ok) {
    alert('ไม่พบไฟล์ตัวอย่าง');
    return;
  }
  const text = await res.text();
  els.jsonInput.value = text;
});

els.jsonFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  els.jsonInput.value = await file.text();
});

els.refreshHistoryBtn.addEventListener('click', () => loadHistory());

function updateStepper(stepNumber, status) {
  els.steps.forEach((el) => {
    const n = Number(el.dataset.step);
    el.classList.remove('active', 'done');
    if (status === 'done' || n < stepNumber) {
      el.classList.add('done');
    } else if (n === stepNumber) {
      el.classList.add('active');
    }
  });
}

function showPreview(ep) {
  els.previewTitle.textContent = ep.title || ep.slug;
  els.previewEmpty.classList.add('hidden');
  els.previewContent.classList.remove('hidden');
  els.downloadActions.classList.remove('hidden');

  els.videoPlayer.src = `${ep.videoUrl}?t=${Date.now()}`;
  els.videoPlayer.load();

  if (ep.thumbnailUrl) {
    els.thumbPreview.src = `${ep.thumbnailUrl}?t=${Date.now()}`;
    els.thumbPreview.parentElement.classList.remove('hidden');
    els.downloadThumbBtn.href = `/api/download/${encodeURIComponent(ep.slug)}/thumbnail.png`;
    els.downloadThumbBtn.classList.remove('hidden');
  } else {
    els.thumbPreview.parentElement.classList.add('hidden');
    els.downloadThumbBtn.classList.add('hidden');
  }

  els.downloadVideoBtn.href = `/api/download/${encodeURIComponent(ep.slug)}/final.mp4`;
}

async function loadHistory() {
  try {
    const res = await fetch('/api/episodes');
    const data = await res.json();
    const list = data.episodes || [];

    if (list.length === 0) {
      els.historyList.innerHTML =
        '<div style="color:#64748B;font-size:14px;">ยังไม่มีประวัติวิดีโอ — ลองสร้างตอนแรกได้เลย!</div>';
      return;
    }

    els.historyList.innerHTML = '';
    list.forEach((ep, idx) => {
      const card = document.createElement('div');
      card.className = 'history-card';
      card.innerHTML = `
        ${
          ep.thumbnailUrl
            ? `<img class="history-thumb" src="${ep.thumbnailUrl}" alt="${ep.title}" />`
            : `<div class="history-thumb"></div>`
        }
        <div class="history-info">
          <div class="history-title" title="${ep.title}">${ep.title}</div>
          <div class="history-meta">
            <span>${ep.format} • ${ep.durationSeconds || '?'}s</span>
            <span>${ep.sizeMB} MB</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => showPreview(ep));
      els.historyList.appendChild(card);

      // Auto-preview the newest episode on first load if preview is empty
      if (idx === 0 && els.previewContent.classList.contains('hidden')) {
        showPreview(ep);
      }
    });
  } catch (err) {
    console.error('Failed to load history:', err);
  }
}

els.form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const payload = {
    mode: state.mode,
    voice: els.voiceSelect.value,
  };

  let endpoint = '/api/generate';

  if (state.mode === 'cinema') {
    endpoint = '/api/cinema/generate';
    const rawJsonText = els.cinemaJsonInput.value.trim();
    const concept = els.cinemaConceptInput.value.trim();
    if (rawJsonText) {
      try {
        payload.rawProject = JSON.parse(rawJsonText);
      } catch {
        alert('รูปแบบ Cinema JSON ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
        return;
      }
    } else if (concept) {
      payload.concept = concept;
      if (els.cinemaSeriesSelect.value) {
        payload.seriesId = els.cinemaSeriesSelect.value;
      }
      payload.targetSeconds = Number(els.cinemaDurationSelect.value) || 60;
      payload.llmProvider = els.providerSelect.value;
      if (els.modelInput.value.trim()) payload.llmModel = els.modelInput.value.trim();
      if (els.apiKeyInput.value.trim()) payload.llmApiKey = els.apiKeyInput.value.trim();
    } else {
      alert('กรุณากรอกพล็อตเรื่องหรือกดโหลดตัวอย่าง Cinema JSON ก่อนครับ');
      return;
    }
    const fmtVal = els.cinemaFormatsSelect.value;
    payload.formats = fmtVal === 'both' ? ['9:16', '16:9'] : [fmtVal];
    payload.fps = 24;
  } else if (state.mode === 'ai') {
    const topic = els.topicInput.value.trim();
    if (!topic) {
      alert('กรุณากรอกหัวข้อเรื่องก่อนครับ');
      return;
    }
    payload.topic = topic;
    payload.format = els.formatSelect.value;
    payload.targetMinutes = Number(els.durationSelect.value);
    payload.llmProvider = els.providerSelect.value;
    if (els.modelInput.value.trim()) payload.llmModel = els.modelInput.value.trim();
    if (els.apiKeyInput.value.trim()) payload.llmApiKey = els.apiKeyInput.value.trim();
  } else {
    try {
      payload.rawScript = JSON.parse(els.jsonInput.value);
      payload.format = els.jsonFormatSelect.value;
    } catch {
      alert('รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
  }

  els.submitBtn.disabled = true;
  els.submitBtn.textContent = '⏳ กำลังผลิตวิดีโอ...';
  els.progressCard.classList.remove('hidden');
  els.progressFill.style.width = '5%';
  els.progressMessage.textContent = 'กำลังส่งงานเข้าสู่ระบบ...';
  els.logBox.innerHTML = '';

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'ไม่สามารถเริ่มงานได้');
    }

    if (state.eventSource) state.eventSource.close();
    const es = new EventSource(`/api/jobs/${data.jobId}/events`);
    state.eventSource = es;

    es.onmessage = (msg) => {
      const job = JSON.parse(msg.data);
      updateStepper(job.stepNumber, job.status);
      els.progressFill.style.width = `${job.progress}%`;
      els.progressMessage.textContent = job.message;
      els.logBox.innerHTML = job.logs
        .map((l) => `<div>[${l.time}] (${l.progress}%) ${l.message}</div>`)
        .join('');
      els.logBox.scrollTop = els.logBox.scrollHeight;

      if (job.status === 'done') {
        es.close();
        els.submitBtn.disabled = false;
        els.submitBtn.textContent = '🚀 สร้างวิดีโออัตโนมัติ';
        if (job.result) {
          showPreview(job.result);
        }
        loadHistory();
      } else if (job.status === 'error') {
        es.close();
        els.submitBtn.disabled = false;
        els.submitBtn.textContent = '🚀 สร้างวิดีโออัตโนมัติ';
      }
    };
  } catch (err) {
    els.progressMessage.textContent = `❌ ${err.message}`;
    els.submitBtn.disabled = false;
    els.submitBtn.textContent = '🚀 สร้างวิดีโออัตโนมัติ';
  }
});

init();
