# SakugaForge Project Rules (Mandatory)

## 1. Mandatory GitHub Release on Every Push (ห้ามลืมเด็ดขาด!)
- **EVERY time changes are pushed to GitHub (`git push origin main`) for SakugaForge**, you MUST ALSO:
  1. Ensure `package.json` `"version"` and the Release badge in `README.md` match the new semantic version `vX.Y.Z` (bump patch/minor/major appropriately if releasing new changes after an existing tag).
  2. Create an annotated Git tag matching that version (`git tag -a vX.Y.Z -m "..."`) and push it (`git push origin vX.Y.Z`).
  3. Publish an official **GitHub Release** via `gh release create vX.Y.Z --title "SakugaForge vX.Y.Z — <Summary>" --notes-file <utf8-notes.md> --latest` (always use a UTF-8 `--notes-file` on Windows PowerShell so Thai text is never garbled!).
  4. Verify with `gh release list --limit 3` and include the clickable GitHub Release URL (`https://github.com/akaradje/SakugaForge/releases/tag/vX.Y.Z`) in the final response.

## 2. Official Project Brand Name
- The official project name is **SakugaForge** (`https://github.com/akaradje/SakugaForge`). Never introduce the old `AutoCartoon` name in new UI, MCP tools, plugin metadata, docs, or release notes.

## 3. Studio Safety & Windows Execution
- On Windows PowerShell inside this repo, always use `npm.cmd` and `node .\node_modules\tsx\dist\cli.mjs ...` instead of `npm` or `npx`.
- Never commit or expose `.env` API keys, `output/` rendered videos, or `series/_studio_settings.json`.
- Preserve locked `spriteRig` configurations and painted background sets (`public/cinema/**/sets/`) whenever modifying or punching up Series episodes.
- Prefer `sakugaforge_studio` MCP tools (`sakugaforge_open_studio`, `sakugaforge_write_episode`, `sakugaforge_forge_series`, `sakugaforge_audit_script`, `sakugaforge_punchup_script`, `sakugaforge_render_episode`) when operating SakugaForge inside Antigravity.
