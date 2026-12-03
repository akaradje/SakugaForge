import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

async function buildMcpAppHtml() {
  const entry = path.resolve(process.cwd(), 'mcp', 'ui', 'studio-app.ts');
  const outDir = path.resolve(process.cwd(), 'mcp', 'dist');
  const outHtml = path.join(outDir, 'studio-app.html');
  fs.mkdirSync(outDir, { recursive: true });

  const bundled = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2020',
    minify: true,
    platform: 'browser',
  });

  const jsCode = bundled.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SakugaForge Studio — Antigravity MCP App</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 12px;
    background: var(--color-background-primary, #0B1020);
    color: var(--color-text-primary, #F1F5F9);
    font-family: var(--font-sans, system-ui, -apple-system, 'Segoe UI', sans-serif);
    font-size: 13.5px;
    line-height: 1.45;
  }
  .hdr {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--color-border-primary, #253352);
    margin-bottom: 10px;
  }
  .brand { display: flex; align-items: center; gap: 10px; }
  .logo {
    width: 34px; height: 34px; border-radius: 9px;
    background: linear-gradient(135deg, #FF6B35, #F59E0B);
    color: #0B1020; font-weight: 800; font-size: 14px;
    display: grid; place-items: center; flex-shrink: 0;
  }
  .brand-name { font-weight: 700; font-size: 15px; }
  .muted { color: var(--color-text-secondary, #94A3B8); font-size: 12px; }
  .tabs { display: flex; gap: 6px; margin-bottom: 12px; flex-wrap: wrap; }
  .tab {
    background: var(--color-background-secondary, #151E35);
    color: var(--color-text-secondary, #94A3B8);
    border: 1px solid var(--color-border-primary, #253352);
    border-radius: 8px; padding: 6px 11px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }
  .tab.active {
    background: #FF6B35; color: #FFF; border-color: #FF6B35;
  }
  .card {
    background: var(--color-background-secondary, #151E35);
    border: 1px solid var(--color-border-primary, #253352);
    border-radius: 11px; padding: 12px; margin-bottom: 10px;
  }
  .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
  .kpi {
    background: var(--color-background-secondary, #151E35);
    border: 1px solid var(--color-border-primary, #253352);
    border-radius: 10px; padding: 10px; text-align: center;
  }
  .kpi-n { font-size: 20px; font-weight: 800; }
  .kpi-l { font-size: 11.5px; color: var(--color-text-secondary, #94A3B8); }
  .row-between { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .title-sm { font-weight: 700; font-size: 13.5px; }
  .row-title { font-weight: 600; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .list { display: flex; flex-direction: column; gap: 7px; }
  .list-row {
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    padding: 8px 10px; border-radius: 8px;
    background: var(--color-background-tertiary, rgba(15, 23, 42, 0.45));
    border: 1px solid var(--color-border-secondary, rgba(148, 163, 184, 0.2));
  }
  .btn-wrap { display: flex; gap: 6px; flex-wrap: wrap; }
  button {
    cursor: pointer; border-radius: 8px; border: 1px solid transparent;
    padding: 6px 10px; font-size: 12px; font-weight: 600;
  }
  button:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-primary { background: #FF6B35; color: #FFF; }
  .btn-accent { background: #F59E0B; color: #0B1020; }
  .btn-ok { background: #10B981; color: #042016; }
  .btn-ghost {
    background: transparent;
    color: var(--color-text-primary, #E2E8F0);
    border-color: var(--color-border-primary, #334155);
  }
  select, textarea {
    width: 100%; border-radius: 8px; padding: 7px 9px;
    background: var(--color-background-primary, #0D1426);
    color: var(--color-text-primary, #F1F5F9);
    border: 1px solid var(--color-border-primary, #334155);
    font-family: inherit; font-size: 13px;
  }
  .tag {
    display: inline-block; font-size: 11px; padding: 1px 6px; border-radius: 999px;
    background: rgba(56, 189, 248, 0.16); color: #7DD3FC; margin-right: 4px;
  }
  .grade-pill {
    padding: 5px 11px; border-radius: 999px; font-weight: 800; font-size: 13px;
  }
  .grade-pill.ok { background: rgba(16, 185, 129, 0.2); color: #34D399; border: 1px solid #10B981; }
  .grade-pill.warn { background: rgba(245, 158, 11, 0.2); color: #FBBF24; border: 1px solid #F59E0B; }
  .pillars { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; margin-top: 10px; }
  .pillar { font-size: 11.5px; }
  .bar { height: 6px; border-radius: 999px; background: rgba(148,163,184,0.2); overflow: hidden; margin-top: 3px; }
  .fill { height: 100%; background: #10B981; }
  code { background: rgba(56,189,248,0.14); color: #7DD3FC; padding: 1px 5px; border-radius: 5px; font-size: 11.5px; }
</style>
</head>
<body>
  <div id="appRoot"></div>
  <script>${jsCode}</script>
</body>
</html>`;

  fs.writeFileSync(outHtml, html, 'utf-8');
  console.log(`Built single-file MCP App UI: ${outHtml} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
}

buildMcpAppHtml().catch((err) => {
  console.error(err);
  process.exit(1);
});
