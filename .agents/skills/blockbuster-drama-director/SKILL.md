---
name: blockbuster-drama-director
description: Master screenwriting, directing, 9:16 Vertical IMAX cinematography, SakugaAlive v17.0 facial acting direction, Hollywood 5-Stem audio design, and continuous serialized drama production playbook for SakugaForge blockbuster vertical short dramas.
---

# Blockbuster Vertical Drama Director Skill (SakugaForge v17.0)

Use this skill whenever designing, writing, polishing, directing, or continuously producing theatrical 9:16 vertical short dramas (60–110s episodes, serialized arcs) inside `d:\SakugaForge`.

---

## 1. The 7-Auteur Screenwriting & Directing Synthesis

Every script MUST fuse these 7 cinematic disciplines instead of generic AI storytelling:

1. **Alfred Hitchcock (Bomb Under the Table — Dramatic Irony)**:
   - Reveal the murder mechanism / danger clue to the audience *before* the ambush (e.g., show the vent + dummy rope + bolted bed + milk saucer BEFORE the 3 AM stakeout). Suspense beats cheap surprise every single time.
2. **David Fincher (Ice-Cold Precision & Spatial Forensics)**:
   - Every visual cut communicates an undeniable physical fact. Zero filler "recap narration". Camera moves are motivated, surgical, and locked to key evidence focal points.
3. **Denis Villeneuve (Monumental 9:16 Vertical Scale)**:
   - Treat the 9:16 portrait frame as **Vertical IMAX**, not cropped widescreen. Use towering architecture (staircases, rain-streaked arched windows, ceiling-to-bed vertical kill axes) so vertical height creates awe and dread.
4. **Bong Joon-ho (Vertical Power Geography)**:
   - Encode power dynamics along the Y-axis: in Act I, the antagonist & threat loom HIGH while the victim sits LOW. In Act III, flip the vertical axis completely as the hero strikes UPWARD and stands ABOVE the defeated culprit.
5. **Christopher Nolan (Cross-Cutting & Audio Architecture)**:
   - Use **J-Cuts** (`transition: { type: "j_cut", overlapSec: 0.25..0.38 }`) to pull dialogue across cuts seamlessly, and carve one **Hard Silence Drop** (`hardSilenceDropSec: 0.7..0.95`) immediately before the Act III climax strike so the impact detonates with maximum theatrical contrast.
6. **Conan Doyle / Rian Johnson (Fair-Play Setup & Payoff)**:
   - Minimum **2 explicit Chekhov's Gun setups** in Act I/II that physically pay off in Act III (`storyArchitecture.setupPayoffs`). Never pull a solution out of thin air.
7. **ufotable × Makoto Shinkai × Arcane (Painted Cinema Aesthetics)**:
   - Deep chiaroscuro lighting (cool storm/noir shadows colliding with warm brass/amber key light), tactile painterly brushwork, luminous forensic deduction webs (`deduction_web`), volumetric light shafts (`flashlight_beam`), and 2s surgical climax bursts (`sakugaBurst`).

---

## 2. Structural Architecture for 75–95s Vertical Episodes

Follow this tight 3-Act vertical retention pacing (11–14 shots, 16–22 visual beats):

| Act | Time Window | Purpose | Camera & Editing Grammar |
|---|---|---|---|
| **Cold Open + Title** | `0–11s` | In-media-res sensory hook (`0–2s` shock visual + urgent whisper/question) -> Hard cut into `blockbuster_opening` Title Drop (`3.0–3.5s`). | `dolly_push_3d`, `rack_focus_bg_to_fg`, `flash_cut` or `shutter_slam` into title card. |
| **Act I: Threat & Setup** | `11–26s` | Establish antagonist vertical dominance + protagonist arrival + impossible problem. | `j_cut` entry, high-to-low vertical blocking, `truck_right` / `dolly_push_3d`. |
| **Act II: Investigation & Deduction** | `26–54s` | Fair-play clue trail (3–4 physical clues), escalating tension, villain confrontation, and visual `deduction_web` connecting all clues along the vertical axis. | Mix `flashlight_beam`, `whip_cut`, `match_cut_zoom`, `vertigo_dolly_zoom` on confrontation, `deduction_web` with `deductionNodes`. |
| **Act III: Silence Drop & Climax** | `54–74s` | Ambush tension -> **0.8–0.9s Hard Silence Drop** -> Climax strike (`viper_strike_fx` + `sakugaBurst` + `impactShake: 0.9` + `flash_cut`). | `shutter_slam` on reveal -> `flash_cut` on strike -> aftermath low-angle reveal (`luma_fade`). |
| **Denouement & Serialized Cliffhanger** | `74–90s` | Protagonist verdict + next-case physical clue (e.g. crimson ledger / ring / coordinates) + `blockbuster_cliffhanger` card teasing EP.(N+1). | `luma_fade` -> `match_cut_zoom` to eyes -> `blockbuster_cliffhanger` with `nextEpisodeTeaser`. |

### Thai Dialogue & Vertical Subtitle Craft Rules
- Keep spoken Thai lines **punchy, cinematic, natural** (no robotic "อธิบายยาวๆ" lectures). Target **12–28 syllables per shot** so scenes breathe.
- Avoid literal English commas `,` in Thai dialogue; use spaces or `...` for natural acting beats.
- Because 9:16 subtitles render cleanly via `CinemaCaptions` (`blockbuster_vertical` mode, `text-wrap: balance`), avoid trailing 1-word dangling clauses at the end of a long sentence so every caption stays strictly **1–2 crisp balanced lines** above the TikTok UI safe zone.

---

## 3. Directing Living Characters with SakugaAlive™ v18.0 (Neural 3D LivePortrait Engine)

Every painted 9:16 plate in `depth_packs/` is automatically scanned by `scripts/alive_face_builder.py` (MediaPipe 478-Point multi-scale CLAHE anime detector -> `alive_rig.json` + `alive_debug.jpg`), and then animated by **`scripts/live_portrait_animator.py`** using real **Neural 3D Implicit-Keypoint LivePortrait FP16 ONNX** (`facefusion/models-3.0.0`, running locally on DirectML RTX GPU at **0 API cost**):

- **Real 3D Skull & Neck Physics**: Rigid 3D head pitch/yaw/roll (`R(pitch, yaw, roll)`) passed through `live_portrait_stitcher.onnx` so shoulders and collars stay rock-solid with zero rubber-neck distortion.
- **Neural Phoneme Lip-Sync & Jaw Articulation**: `live_portrait_lip_retargeter.onnx` + F1/F2 spectral formant analysis (`eee`/`woo`) from shot audio (`voiceOffsetSec`-aligned, strictly sealing lips during silence, `prePauseSec`, `postHoldSec`, and `hardSilenceDropSec`).
- **Neural Painted-Anime Eyelid Blinks & Gaze**: `live_portrait_eye_retargeter.onnx` generates realistic eyelid folds & curved lashes (even behind gold-rimmed glasses!) + iris gaze (`eyeDartTarget`) + emotional brows.
- **Zero-Rebuild Caching**: Clips are cached as crisp 12fps-on-twos -> 24fps H.264 MP4s (`crf 15`) under `public/cinema/<slug>/live_clips/` by SHA-256 hash. Environment, clue, prop, and deduction beats continue using `SakugaDepth™` 2.5D neural parallax + f/1.4 optical bokeh.

### Mandatory Acting Direction Per Beat (Never Animate the Wrong Character!)
For EVERY character beat inside `shot.visualBeats`, explicitly direct:
1. **`aliveSpeakerFaceIndex`** (`0 | 1 | -1`):
   - `0` (default): Foreground primary face (`F0`) speaks, blinks, nods, and breathes.
   - `1`: Secondary face (`F1`, e.g., partner standing in doorway in a 2-shot) speaks while `F0` listens silently (blinks, breathes, darts eyes!).
   - `-1`: **Silent reaction / entry / listening beat** — mouth stays closed while character still naturally blinks, darts eyes, breathes, and reacts (e.g. when a detective enters during the villain's voiceover or a silent action shot!).
2. **`aliveActingIntensity`** (`0.0..1.5`, default `1.0`):
   - Use `0.75–0.90` on extreme macro close-ups (`score > 8.0`, e.g., giant glasses close-up) for subtle Fincher restraint.
   - Use `1.0–1.2` on medium/close-up dialogue and intense confrontations.
   - Use `0` only on non-living statues/portraits if ever needed.
3. **`cutStyle` Choreography**:
   - `hard_cut`: Standard crisp cinema cut.
   - `whip_cut`: High-speed directional whip-slide + motion blur (clue-to-clue links, rapid reactions).
   - `flash_cut`: 3-frame warm exposure flash (lightning strikes, climax blows, shock reveals).
   - `shutter_slam`: 2-frame 35mm blackout + lens punch (dread reveals, threat emerging in darkness).
   - `match_cut_zoom`: Momentum zoom-bridge pulling viewer into eyes or key evidence.
   - `luma_fade`: Luminous highlight-bloom dissolve (aftermath judgment, memory shifts, finale bridge).
   - `dissolve`: Soft crossfade for passage of time.

### Mandatory Visual QA Check on New Episodes
After generating new character plates and running `alive_face_builder.py`, ALWAYS visually inspect `depth_packs/*/alive_debug.jpg` via `read_file` to confirm:
- Every character face has accurate cyan eye ovals, green irises, and red mouth ovals.
- Non-face / prop / landscape plates have `0` faces (if any false positive occurs, write `alive_override.json` with `{"faces": []}`).

---

## 4. Hollywood 5-Stem Audio Rules (Zero "Ding-Ding" Law!)

NEVER allow cheap electronic UI tones, Casio sine pings, or bright chimes inside a blockbuster drama:
- **ALWAYS set `"bgmMode": "earshot_adaptive"`** on dramatic films.
- **FORBIDDEN SFX**: `alert`, `ding`, `glitch_hit`, `pop`, `fail`, `coin/bright`, `note/fm_bell`, `glass/clink` (unless an actual glass breaks on screen!).
- **PIN EVERY EARSHOT `soundId` EXPLICITLY** inside `shot.soundDesign`:
  - **BGM Beds**: `drone/dark`, `pad/strings`, `drone/tension`, `drone/deep`.
  - **Ambience**: `rain/window`, `rain/heavy`, `wind/night`, `room/tone`.
  - **Cinema Stingers**: `braam/brass`, `braam/swell`, `braam/hit`, `pro_sub_drop/low`, `riser/shepard`, `boom/deep`, `boom/heavy`, `timpani/hit`.
  - **Tactile Foley**: `thunder/crack`, `thunder/roll`, `lock/latch`, `footsteps/wood`, `door/creak`, `whistle/person`, `cloth/rustle`, `whoosh/heavy`, `impact/wood`, `paper/page_turn`, `glass/shatter`.
- Target final mastered mix: `-14.5 ± 1.0 LUFS`, `0 clipped samples`, `vocal_clarity_score >= 95`, `clean: true`.

---

## 5. Continuous Serialized Production Workflow (EP.1 → EP.2 → EP.N)

To produce episodes continuously with locked cast continuity and zero drift:

1. **Check Series Bible**: Read `series/<seriesId>.bible.json` (locked cast visual anchors, voices, resolved threads, active cliffhanger).
2. **Draft Next Episode JSON**: Write `episodes/<slug>.json` following this skill (`presentationMode: "blockbuster_vertical"`, `seriesId`, `episodeNumber`, `storyArchitecture`, `viralFandomKit`, pinned Earshot `soundId`s, and beat-level `aliveSpeakerFaceIndex` + `cutStyle`).
3. **Generate Consistent 9:16 Painted Plates (`1080×1920`)**:
   - Always anchor prompts to `public/cinema/<ep1-slug>/refs/cast_master_sheet.png` (and any new EP-specific villain/witness sheet).
   - Generate via Gemini ImageGen API or user's signed-in Gemini Web (`browser` subagent using `locator.screenshot()` on lightbox `<img>`, max 2–3 prompts per message).
   - Save plates under `public/cinema/<slug>/frames/` and visually verify clean 9:16 framing (zero embedded text/borders/watermarks).
4. **Run the 1-Command Continuous Production CLI**:
   ```powershell
   npm.cmd run produce -- --script episodes/<slug>.json --formats 9:16 --tts-provider edge-tts --concurrency 2 --update-bible
   ```
   This single command runs:
   - Schema + Series Bible + Audio Hygiene pre-flight audit
   - `SakugaDepth` 2.5D neural depth & normal maps
   - `SakugaAlive` v17.0 automatic face rigging (`alive_rig.json` + `alive_debug.jpg`)
   - `SakugaHybrid` surgical climax bursts
   - Hollywood 5-Stem `-14 LUFS` audio master & Earshot cleanliness audit
   - Parallel cached 24fps WebGL2 rendering + Channel Shield 3-layer watermark + IMAX Cover Poster (`thumbnail_9x16.png`)
   - Motion Entropy QA Contact Sheet + `tiktok_upload_pack.txt` + Series Bible continuity update!
5. **Visual Proof QA Before Delivery**:
   - Inspect `output/<slug>/qa/contact_sheet.jpg`, `output/<slug>/thumbnail_9x16.png`, and a 6-frame `0.15s` speaking/blinking strip from `final_9x16.mp4` to prove natural lip-sync, eye blinks, zero caption orphans, and zero watermark collisions.
   - Deliver clickable MP4 link, Cover link, `tiktok_upload_pack.txt`, copy-paste TikTok Caption + Hashtags, and Pinned Comment (`รู้บ้าง อินบ้าง` / `@roobanginbang`).
