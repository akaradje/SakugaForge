import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { generateCinemaPlate } from '../connectors/image-gen';

interface PlateSpec {
  ep: string;
  slug: string;
  fileName: string;
  prompt: string;
  isPortrait?: boolean;
  /** Attach cast_master_sheet.png to lock Phakin & Rin visual identity 100% identically across EP.1–EP.7! */
  useCastRef?: boolean;
  /** Optional custom reference image path relative to public/ */
  extraRefRel?: string;
}

const CAST_REF_ABS = path.resolve(
  process.cwd(),
  'public',
  'cinema',
  'locked-room-whistle-3am-ep1',
  'refs',
  'cast_master_sheet.png'
);

// Clean descriptive painterly anime film style (zero copyrighted franchise names -> 100% Azure safety pass!)
const STYLE_CORE =
  'High-budget Japanese theatrical anime film painting, lush painterly oil-anime brushwork, dramatic chiaroscuro cinema lighting, cinematic depth of field, wet night reflections, full-bleed vertical 9:16 portrait framing, no text, no letters, no numbers, no subtitles, no speech bubbles, no watermarks, no borders.';

const LIP_SYNC_PORTRAIT_LAW =
  'Portrait framing: character faces camera at a frontal or soft three-quarter angle (under 18 degrees turn, never side profile), lips gently closed and relaxed in a calm natural mouth expression (never shouting or wide-open mouth), chin and mouth completely unobstructed by hands or props.';

// Locked Season 1 Recurring Cast Visual DNA
const DNA_PHAKIN =
  'Detective Phakin (the male detective on the left of the reference image: early-30s handsome Thai male detective, damp tousled black hair parted slightly to the side, sharp intense eyes, dark arched eyebrows, subtle light stubble on strong jawline, wearing an obsidian-black high-collar detective trench coat over a dark charcoal turtleneck sweater)';
const DNA_RIN =
  'Lieutenant Rin (the young woman with sleek black bob hair in the reference image: mid-20s sharp Thai female forensics detective, jet-black chin-length bob hair tucked behind one ear, intelligent dark eyes, wearing a fitted slate-grey tailored blazer over a dark shirt)';
const DNA_WICHAI =
  'Deputy Chief Wichai (mid-50s imposing dignified Thai senior police commander, salt-and-pepper hair combed smoothly back, sharp calm commanding eyes, wearing a dark khaki trench coat over a tailored formal dark suit, holding an antique brass pocket watch)';

const ALL_PLATES: PlateSpec[] = [
  // ==================== EP.2: THE YELLOW ROOM 33F (17 PLATES) ====================
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b01_skyline_yellow_flash_9x16.png',
    prompt:
      'Towering architectural exterior view looking up at a luxury glass skyscraper penthouse in Bangkok during midnight rain. One warm golden-amber yellow laboratory suite on the 33rd floor glows brightly against deep sapphire-cobalt stormy clouds and silver rain streaks. Empty exterior cityscape, no people.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b02_lalin_shaken_9x16.png',
    isPortrait: true,
    prompt:
      'Medium close-up portrait of Dr. Lalin (30-year-old Thai female scientist, dark brown hair tied in a slightly loose neat low bun, tiny white adhesive strip near left eyebrow, wearing an ivory white laboratory coat over a dark blouse), seated inside a warm golden-amber modern penthouse hallway with rainy cobalt skyscraper windows blurred behind her, worried glistening eyes.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b03_yellow_vault_door_9x16.png',
    prompt:
      'Dramatic vertical close-up of a heavy reinforced brushed-steel security vault door frame with thick magnetic deadbolts slightly ajar, revealing a glowing golden-amber yellow laboratory interior through the narrow steel gap, warm amber light shafts clashing with cold cobalt hallway rain reflections. Architectural detail, no people.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b04_pakorn_guard_smug_9x16.png',
    isPortrait: true,
    prompt:
      'Low-angle vertical medium portrait of Pakorn (late-30s broad-shouldered Thai male head of building security, short neatly cropped black hair, faint tiny line above left eyebrow, crisp dark navy executive suit, white dress shirt, black tie, black titanium smartwatch on wrist), standing confidently in a golden-amber and brushed-steel luxury penthouse corridor, subtle composed smirk.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b05_phakin_yellow_glare_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Close-up theatrical portrait of ${DNA_PHAKIN} inside a warm golden-amber yellow modern penthouse laboratory with rainy midnight cobalt Bangkok skyline lights blurred behind him, holding his brass tactical flashlight low near chest level far below his chin, intense focused detective gaze.`,
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b06_thermal_blood_scan_9x16.png',
    prompt:
      'High-angle vertical forensic laboratory detail inside a golden-yellow modern room: black gloved hands holding a sleek cyan-glowing thermal imaging camera illuminating a dark ruby liquid trace and scattered broken amber glass lamp fragments on polished pale stone floor, vivid cyan scan light contrasting with warm amber walls. Still life forensic insert, no people.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b07_rin_tablet_alert_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Close-up portrait of ${DNA_RIN} inside a warm golden-amber yellow modern penthouse laboratory, soft cyan light from her forensic tablet held low out of frame illuminating her sharp focused face, urgent alert eyes looking toward camera.`,
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b08_timer_lamp_capsule_9x16.png',
    prompt:
      'Macro vertical evidence close-up: black leather-gloved fingers using fine steel laboratory tweezers to lift a small brass-and-copper electronic timer coil out of broken amber glass pieces inside a modern suspended ceiling lamp fixture, crisp spotlight beam and floating dust particles. Still life prop detail, no faces.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b09_pakorn_sweat_glint_9x16.png',
    isPortrait: true,
    extraRefRel: 'cinema/locked-room-yellow-room-ep2/frames/b04_pakorn_guard_smug_9x16.png',
    prompt:
      'Using the same late-30s broad-shouldered Thai male security chief in dark navy executive suit and black tie from the reference image: tense dramatic close-up portrait inside the golden-amber and midnight-cobalt penthouse hallway, faint perspiration near his temple under dramatic amber rim light and cool blue window reflections, narrowed anxious eyes.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b10_deduction_yellow_axis_9x16.png',
    prompt:
      'Monumental vertical wide architectural interior cutaway of a tall 33rd-floor golden-amber yellow penthouse laboratory from high ceiling to polished stone floor: broken amber glass ceiling lamp hanging high at top, heavy closed steel storm shutter on left window overlooking rainy cobalt Bangkok skyline, small clue marker on stone floor below, and a silhouetted detective in black trench coat standing by the steel doorway at lower right shining a warm beam upward.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b11_uv_cuff_reveal_9x16.png',
    prompt:
      'Macro vertical forensic detail of a dark navy tailored suit jacket sleeve cuff and wrist wearing a sleek black titanium smartwatch bathed in a sharp violet-cyan UV inspection light beam: tiny glittering golden-amber glass flecks sparkle vividly along the dark fabric weave and metallic watch bezel. Prop close-up, no faces.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b12_phakin_accuse_front_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Dramatic frontal close-up portrait of ${DNA_PHAKIN} in a dark midnight-cobalt and golden-amber skyscraper hallway, holding a small violet-cyan UV inspection light low near chest level far below his chin, cool unwavering eyes locked straight ahead at camera.`,
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b13_phakin_takedown_33f_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Dynamic vertical mystery action scene inside the glowing golden-amber 33rd-floor skyscraper glass corridor with rainy midnight Bangkok towers outside floor-to-ceiling windows: ${DNA_PHAKIN} in swirling obsidian trench coat reaches swiftly forward intercepting a dark-suited suspect's wristwatch amid golden dust sparks and dramatic rim light, Phakin's sharp determined face clearly centered in the upper half facing forward.`,
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b14_phakin_skyline_verdict_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Monumental vertical cinematic composition: ${DNA_PHAKIN} stands tall in upper foreground inside the golden-amber 33rd-floor glass penthouse hallway with calm solemn eyes while far behind him in blurred cobalt rain-lit depth, uniformed officers escort a dark-suited suspect down the corridor.`,
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b15_watch_wax_seal_9x16.png',
    prompt:
      'Macro vertical close-up of black gloved fingers holding a sleek black titanium smartwatch above a glowing cyan forensics tablet: the round watch face glows deep ruby red displaying a minimal symbolic wax-seal clock-face emblem with coiled serpent border (purely geometric icon, zero letters or text) reflecting red light onto wet glass. Prop detail, no faces.',
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'b16_rin_cliffhanger_face_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Intense dramatic close-up portrait of ${DNA_RIN} illuminated from below by deep crimson-and-cyan light reflections from her forensic tablet, towering rainy midnight Bangkok skyscraper glass windows behind her, sharp determined eyes facing camera.`,
  },
  {
    ep: 'ep2',
    slug: 'locked-room-yellow-room-ep2',
    fileName: 'poster_imax_9x16.png',
    useCastRef: true,
    prompt: `Monumental 9:16 theatrical movie poster key art (ZERO text anywhere): ${DNA_PHAKIN} and ${DNA_RIN} standing side-by-side backlit inside the glowing golden-amber yellow glass laboratory on the 33rd floor overlooking stormy midnight cobalt Bangkok skyscrapers and Chao Phraya river lights, sparkling golden amber glass fragments drifting in dramatic volumetric light beams, clean darker space at top and bottom margins.`,
  },

  // ==================== EP.3: THE INVISIBLE MAN GALLERY (14 PLATES) ====================
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b01_white_gallery_laser_9x16.png',
    prompt:
      'Towering vertical architectural interior view inside an ultra-modern snow-white marble and floor-to-ceiling glass art gallery in Bangkok during midnight rain: vivid ruby-red security light beams slice geometrically across the pristine alabaster hall around a tilted white marble classical bust with a deep ruby paint splash on the plinth, rainy blue neon reflections outside. Empty gallery, no people.',
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b02_weera_curator_shock_9x16.png',
    isPortrait: true,
    prompt:
      'Medium close-up portrait of Curator Weera (50-year-old refined Thai male museum curator, neatly combed greying hair, thin silver round eyeglasses, light grey wool suit jacket and black silk scarf), standing inside a stark white marble art gallery with glowing red security light lines and rainy night glass behind him, startled worried eyes.',
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b03_glass_entrance_rain_9x16.png',
    prompt:
      'Dramatic vertical close-up of the single towering frameless glass double-door entrance of a minimalist snow-white art gallery streaked with heavy midnight rain, thin crimson security beam crossing the brushed-steel magnetic lock and neon reflections on polished white marble floor. Architectural shot, no people.',
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b04_phakin_gallery_white_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Dramatic vertical portrait of ${DNA_PHAKIN} standing inside the minimalist snow-white marble contemporary art gallery with vivid crimson security light beams and rainy midnight blue glass towering behind him, razor-calm detective gaze facing camera.`,
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b05_rin_gallery_scan_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Close-up portrait of ${DNA_RIN} inside the stark snow-white marble art gallery, crisp cyan glow from her handheld forensic scanner held low below frame lighting her sharp focused face, crimson gallery spotlights glowing behind her.`,
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b06_wet_marble_tracks_9x16.png',
    prompt:
      'High-angle vertical forensic close-up of gleaming wet dark rubber boot footprints and twin heavy hand-trolley wheel tracks leading across pristine white marble art gallery floor illuminated by a sharp cyan forensic spotlight and crimson gallery reflections. Still life floor clue, no people.',
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b07_thaen_courier_smug_9x16.png',
    isPortrait: true,
    prompt:
      'Medium close-up portrait of Thaen (late-20s lean sly Thai male art delivery courier, dark hair under a clean dark gallery cap, wearing a dark long-sleeve utility shirt with a crisp hi-vis silver-striped dark delivery uniform vest), standing beside a tall wooden museum shipping crate in a sleek white service corridor, cool calculating eyes facing camera.',
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b08_sculpt_crate_wax_9x16.png',
    prompt:
      'Macro vertical evidence close-up of heavy brushed-iron latches on a tall wooden museum art shipping crate resting on a steel hand trolley, bright warm flashlight beam revealing a glossy smear of melted crimson sealing wax right beside the metal hinge. Prop close-up, no people.',
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b09_deduction_gallery_blindspot_9x16.png',
    prompt:
      'Monumental high-angle vertical architectural overview inside the pristine white marble glass art gallery: tall rainy glass doorway at top center, four silhouetted gallery staff standing near the entrance, clear wet trolley wheel tracks running straight down center past them to a large wooden art crate at lower left, dramatic crimson security laser grid.',
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b10_phakin_laser_confront_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Intense vertical portrait of ${DNA_PHAKIN} in the sleek white gallery loading bay bathed in vivid crimson emergency spotlights and icy sapphire rain reflections from glass doors behind him, unwavering commanding gaze facing camera.`,
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b11_phakin_crate_intercept_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Dynamic vertical mystery action frame inside the white marble gallery loading bay: ${DNA_PHAKIN} steps swiftly forward using his brass-headed walking cane to halt a steel delivery trolley as the tall wooden art crate tips open spilling white packing foam and a glowing red-sealed envelope amid bright crimson reflections, Phakin's fierce face clearly centered in upper half facing forward.`,
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b12_wax_spectrometer_clue_9x16.png',
    prompt:
      'Macro vertical forensic detail of black gloved fingers holding a broken crimson wax seal stamped with an antique clock-gear and serpent emblem beneath a glowing cyan handheld optical spectrometer beam, tiny golden vintage oil droplets shimmering on the glossy red wax surface. Prop close-up, no faces, no text.',
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'b13_rin_train_alert_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Intense dramatic close-up portrait of ${DNA_RIN} illuminated from below by cyan forensic scanner glow and warm crimson light inside the rainy midnight glass art gallery, urgent alert eyes facing camera.`,
  },
  {
    ep: 'ep3',
    slug: 'locked-room-invisible-man-ep3',
    fileName: 'poster_imax_9x16.png',
    useCastRef: true,
    prompt: `Monumental 9:16 theatrical movie poster key art (ZERO text anywhere): stark snow-white glass Bangkok art gallery at midnight in heavy rain sliced by vivid crimson security light beams, ${DNA_PHAKIN} standing sharp in foreground while a mysterious silhouetted uniformed courier pushing a wooden art crate fades into glass reflections behind him, clean top and bottom framing.`,
  },

  // ==================== EP.4: THE SEALED SLEEPER TRAIN (11 PLATES) ====================
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b01_train_mist_tunnel_9x16.png',
    prompt:
      'Monumental vertical establishing shot of a vintage deep emerald-green and polished brass overnight luxury sleeper train gliding into a dramatic stone northern mountain railway tunnel at midnight, warm amber tungsten lights glowing from cabin windows while billowing white steam and mountain mist swirl across gleaming steel tracks. Landscape view, no people.',
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b02_prae_witness_cabin_9x16.png',
    isPortrait: true,
    prompt:
      'Medium close-up portrait of Prae (mid-20s Thai female train passenger, long wavy dark brown hair, cozy cream knit shawl wrapped over olive green travel dress), seated inside a warm tungsten-lit emerald-velvet and dark mahogany vintage sleeper train cabin with misty tunnel night outside the window, startled glistening eyes facing camera.',
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b03_broken_brass_chain_9x16.png',
    prompt:
      'Dramatic vertical macro close-up of a heavy antique brass security door chain broken open hanging beside a carved dark mahogany sleeper-train cabin door frame, warm amber brass wall sconce glow and drifting white steam along the narrow emerald velvet corridor. Architectural detail, no people.',
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b04_somchai_conductor_smug_9x16.png',
    isPortrait: true,
    prompt:
      'Medium vertical portrait of Somchai (45-year-old Thai male vintage sleeper train conductor, neat trimmed mustache, short neatly combed dark hair, crisp dark navy-and-brass conductor uniform jacket with gold buttons), standing inside a narrow mahogany-and-emerald train corridor illuminated by warm brass wall lamps, calm enigmatic eyes facing camera.',
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b05_rin_train_forensics_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Close-up portrait of ${DNA_RIN} inside the vintage emerald-velvet and dark mahogany sleeper train cabin, crisp cyan forensic penlight glow contrasting against warm golden brass cabin wall lamps, urgent focused gaze facing camera.`,
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b06_needle_no_bullet_9x16.png',
    prompt:
      'Macro vertical forensic detail inside a vintage dark emerald-velvet sleeper train berth: warm amber flashlight beam illuminating an antique brass train conductor ticket-puncher and a tiny sealed glass vial resting beside a rumpled emerald silk pillow and porcelain teacup on a mahogany side shelf. Prop still life, no people.',
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b07_deduction_train_blackout_9x16.png',
    prompt:
      'Dramatic vertical architectural cutaway of vintage first-class sleeper train cabin #4: brass electrical breaker switchbox mounted high above the mahogany doorway, rain-streaked dark mountain tunnel window on right, emerald velvet sleeping berth with porcelain teacup on left, and snapped brass door chain in center. Clean cinematic diagram frame.',
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b08_phakin_corridor_strike_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Dynamic vertical mystery action frame inside the narrow dark mahogany-and-brass vintage sleeper train corridor swirling with illuminated white steam and flickering warm amber wall lamps: ${DNA_PHAKIN} steps swiftly forward snatching a glowing red-lit burner smartphone in mid-air from a uniformed train conductor, Phakin's intense determined face clearly centered in upper half facing forward.`,
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b09_architect_phone_glow_9x16.png',
    prompt:
      'Dramatic vertical macro close-up of a black leather-gloved hand holding a matte-black minimalist smartphone on speakerphone above a dark mahogany train table: the dark screen glows vivid ruby red displaying a glowing soundwave arc and a symbolic red wax-seal silhouette (ZERO text or letters), eerie crimson light reflecting across rain-streaked window glass. Prop close-up, no faces.',
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'b10_phakin_shock_reveal_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Intense dramatic close-up portrait of ${DNA_PHAKIN} inside the dark vintage sleeper train cabin bathed in eerie crimson smartphone light from below and cool misty mountain moonlight through the glass window behind him, eyes widened in chilled recognition facing camera.`,
  },
  {
    ep: 'ep4',
    slug: 'locked-room-sleeper-train-ep4',
    fileName: 'poster_imax_9x16.png',
    useCastRef: true,
    prompt: `Monumental 9:16 theatrical movie poster key art (ZERO text anywhere): vintage emerald-green and brass overnight heritage sleeper train rushing out of a misty midnight mountain tunnel in billowing white steam, ${DNA_PHAKIN} standing sharp in warm golden tungsten doorway light behind a snapped brass security chain, clean top and bottom framing.`,
  },

  // ==================== EP.5: THE HOLLOW MIRROR LIBRARY (10 PLATES) ====================
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b01_mirror_library_dome_9x16.png',
    prompt:
      'Monumental vertical architectural interior view inside a grand octagonal antique rare-book library crowned by a soaring stained-glass dome during a violet twilight storm: towering dark mahogany bookshelves, tall gleaming silvered antique mirrors reflecting warm brass library reading lamps into endless depth, dramatic violet-indigo twilight clouds outside the glass dome. Empty library, no people.',
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b02_nisa_librarian_calm_9x16.png',
    isPortrait: true,
    prompt:
      'Medium close-up portrait of Nisa (late-20s poised elegant Thai female head librarian, jet-black hair pinned in a sleek low bun, thin gold-rimmed glasses, deep plum-violet turtleneck sweater under a dark tailored wool shawl), standing inside the towering dark mahogany and gleaming silver-mirror library at violet twilight, calm enigmatic eyes facing camera.',
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b03_mirror_bookcase_angle_9x16.png',
    prompt:
      'Surreal vertical close-up of a towering 45-degree angled antique half-silvered mirror panel fitted seamlessly between dark mahogany bookshelves inside a twilight domed library, hauntingly doubling the warm brass reading lamps and reversed leather book spines in optical illusion symmetry. Architectural detail, no people.',
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b04_water_drop_book_9x16.png',
    prompt:
      'Macro vertical forensic close-up on a gleaming dark mahogany library desk beside an open leather-bound antique law book: a crisp cyan forensic beam illuminates a single crystal-clear pool of melted ice water and delicate frost condensation gleaming on dark polished wood. Still life prop clue, no people.',
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b05_rin_mirror_alert_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Close-up portrait of ${DNA_RIN} inside the violet-indigo twilight domed rare-book library surrounded by dark mahogany shelves and shimmering silver mirror reflections, crisp cyan glow from her forensic tablet held low below frame illuminating her sharp urgent eyes facing camera.`,
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b06_deduction_mirror_web_9x16.png',
    prompt:
      'Monumental vertical architectural cross-section of the octagonal glass-domed mirror library: glossy 360-degree ceiling security dome camera at top center, angled half-silvered mirror panel mid-left concealing a secret dark mahogany bookcase alcove on the right, and warm brass-lit reading desk below. Clean architectural diagram composition.',
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b07_phakin_mirror_shatter_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Epic vertical mystery climax inside the violet twilight glass-domed library: ${DNA_PHAKIN} raises his brass-headed walking cane shattering a towering half-silvered mirror into dazzling floating silver glass shards backlit by violet twilight lightning shafts, Phakin's intense determined face clearly centered in upper half facing forward.`,
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b08_rin_target_blueprint_9x16.png',
    prompt:
      'Dramatic vertical macro close-up inside a hidden mahogany bookcase alcove behind cracked mirror glass: black gloved hands open a dark leather dossier stamped with a glossy crimson wax seal revealing a glowing cyan architectural floorplan of an underground steel vault room (purely architectural lines, ZERO readable words or letters). Prop detail, no faces.',
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'b09_rin_shock_target_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Intense dramatic close-up portrait of ${DNA_RIN} inside the shattered-mirror library alcove bathed in stark crimson warning glow and violet twilight shadows, eyes wide with chilled realization facing camera.`,
  },
  {
    ep: 'ep5',
    slug: 'locked-room-hollow-mirror-ep5',
    fileName: 'poster_imax_9x16.png',
    useCastRef: true,
    prompt: `Monumental 9:16 theatrical movie poster key art (ZERO text anywhere): grand octagonal antique mahogany library beneath a glowing violet lightning glass dome, towering fractured silver mirror reflecting ${DNA_PHAKIN} holding his warm amber flashlight amid shimmering floating mirror shards, clean top and bottom framing.`,
  },

  // ==================== EP.6: THE EVIDENCE VAULT TRAP (9 PLATES) ====================
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'b01_vault_red_lockdown_9x16.png',
    prompt:
      'Towering vertical establishing interior shot inside an underground high-security modern police forensics brushed-steel evidence vault during lockdown: sterile icy-cyan illuminated glass evidence lockers clashing dramatically with vivid crimson emergency warning beacon lights and a thick reinforced armored glass partition. Empty corridor, no people.',
  },
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'b02_rin_trapped_glass_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Intense close-up portrait of ${DNA_RIN} viewed cleanly through thick crystal-clear armored glass inside the sealed modern steel forensics vault, dramatic crimson emergency glow and icy cyan laboratory lighting across her face, urgent determined eyes facing camera.`,
  },
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'b03_keypad_steel_lock_9x16.png',
    prompt:
      'Dramatic vertical macro close-up of a heavy reinforced brushed-steel evidence vault locking mechanism with massive cylindrical steel bolts locked shut beside a glowing dark-red backlit biometric glass keypad (purely glowing geometric light indicators, ZERO readable numbers or text). Still life detail, no faces.',
  },
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'b04_phakin_uv_epiphany_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Dramatic close-up portrait of ${DNA_PHAKIN} standing outside the steel forensics evidence vault bathed in dual icy-cyan UV glow and crimson warning light, eyes gleaming with sudden brilliant breakthrough insight facing camera.`,
  },
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'b05_five_wax_seals_uv_9x16.png',
    prompt:
      'Macro vertical forensic detail on a sleek brushed-steel examination counter: five glossy red antique wax seals arranged neatly in a vertical arc beneath a brilliant violet-cyan UV flashlight beam causing luminous hidden golden geometric patterns to shimmer off the crimson wax surfaces. Prop still life, no faces, no text.',
  },
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'b06_vault_door_blast_open_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Epic vertical rescue climax inside the underground steel forensics vault: the massive armored vault door swings wide open releasing swirling pressurized white air mist and dazzling cyan-gold backlighting, ${DNA_PHAKIN} framed sharply in foreground stepping forward with fierce heroic determination facing camera.`,
  },
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'b07_wichai_screen_reveal_9x16.png',
    isPortrait: true,
    prompt: `Chilling dramatic close-up portrait of ${DNA_WICHAI} appearing as a crisp high-contrast live video broadcast on a sleek dark forensics wall screen, warm amber antique clocktower gears shadowed behind him with subtle crimson edge reflections, cold confident eyes locked straight at camera.`,
  },
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'b08_phakin_betrayal_face_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Intense dramatic close-up portrait of ${DNA_PHAKIN} bathed in stark crimson monitor glow inside the dark brushed-steel forensics vault corridor, eyes burning with cold unwavering resolve facing camera.`,
  },
  {
    ep: 'ep6',
    slug: 'locked-room-evidence-vault-ep6',
    fileName: 'poster_imax_9x16.png',
    useCastRef: true,
    prompt: `Monumental 9:16 theatrical movie poster key art (ZERO text anywhere): underground police forensics brushed-steel evidence vault ablaze with vivid crimson emergency beacons and icy cyan light, ${DNA_PHAKIN} in foreground shining a violet UV beam onto five glowing red wax seals while ${DNA_RIN} stands behind armored glass in mist behind him, clean top and bottom framing.`,
  },

  // ==================== EP.7: THE ARCHITECT'S FINAL ROOM (10 PLATES) ====================
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b01_clocktower_storm_summit_9x16.png',
    prompt:
      'Monumental vertical architectural exterior view looking up at an ancient heritage Bangkok riverside stone clocktower summit during a midnight tropical thunderstorm: gigantic illuminated stained-glass golden clockface glowing through silver rain sheets and dramatic sapphire lightning clouds high above the dark Chao Phraya river. Empty architectural scale, no people.',
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b02_wichai_clockface_smug_9x16.png',
    isPortrait: true,
    extraRefRel: 'cinema/locked-room-evidence-vault-ep6/frames/b07_wichai_screen_reveal_9x16.png',
    prompt: `Using the exact same senior police commander (${DNA_WICHAI}) from the reference image: imposing vertical portrait standing tall inside the cavernous antique clocktower summit directly in front of the colossal glowing golden stained-glass clockface and giant bronze gears, cool storm rim light outlining his shoulders, cold triumphant eyes facing camera.`,
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b03_giant_gears_pendulum_9x16.png',
    prompt:
      'Monumental vertical macro architectural interior inside the antique clocktower gear room: colossal interlocking weathered golden-bronze clock gears and a heavy taut iron counterweight chain descending straight down to bolt a massive carved teak-and-iron belfry door, molten amber light beams piercing rain dust. Empty machinery chamber, no people.',
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b04_wichai_gear_monologue_9x16.png',
    isPortrait: true,
    extraRefRel: 'cinema/locked-room-evidence-vault-ep6/frames/b07_wichai_screen_reveal_9x16.png',
    prompt: `Using the exact same senior police commander (${DNA_WICHAI}) from the reference image: dramatic close-up portrait framed amid giant turning golden-bronze clocktower gears and rain-streaked stone arches backlit by dramatic storm light, cold arrogant eyes staring directly toward camera.`,
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b05_phakin_bodycam_counter_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Heroic close-up portrait of ${DNA_PHAKIN} standing inside the stormy golden-bronze clocktower chamber with a tiny glowing emerald-green live broadcast indicator light gleaming neatly on his black trench coat chest lapel far below his chin, calm triumphant eyes facing camera.`,
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b06_deduction_clocktower_axis_9x16.png',
    prompt:
      'Monumental vertical architectural cross-section of the towering 3-level riverside stone clocktower interior: silhouetted female detective perched high on the upper bronze belfry catwalk at top, massive taut iron counterweight chain running straight down center past turning molten-gold gears, and two silhouetted figures facing off beside the colossal illuminated stained-glass clockface below.',
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b07_rin_cut_pendulum_climax_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Epic vertical finale action scene high on the golden-bronze clocktower belfry catwalk amid dazzling golden mechanical sparks and storm rain mist: ${DNA_RIN} releases the heavy iron counterweight lever unleashing a shower of golden sparks as colossal clock gears reverse below, Rin's fierce triumphant face clearly framed in upper center facing forward.`,
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b08_phakin_dawn_justice_9x16.png',
    isPortrait: true,
    useCastRef: true,
    prompt: `Breathtaking serene golden-hour sunrise portrait: ${DNA_PHAKIN} standing on the stone heritage riverside balcony overlooking the shimmering golden Chao Phraya river and Bangkok skyline as radiant morning sunbeams pierce clearing storm clouds behind him, peaceful dignified gaze facing camera.`,
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'b09_golden_seal_season2_9x16.png',
    prompt:
      'Cinematic vertical macro still life on a detective dark teak desk bathed in warm golden morning sunbeams and floating dust motes: a mysterious matte-black letter envelope sealed with an intricate gleaming molten-gold wax seal emblem (purely geometric symbol, ZERO text or letters) resting beside a brass tactical flashlight. No people.',
  },
  {
    ep: 'ep7',
    slug: 'locked-room-final-architect-ep7',
    fileName: 'poster_imax_9x16.png',
    useCastRef: true,
    prompt: `Monumental 9:16 theatrical Season Finale movie poster key art (ZERO text anywhere): gigantic glowing antique stained-glass clockface and turning molten-gold bronze gears towering inside a rain-lashed Bangkok riverside clocktower as golden dawn breaks through storm clouds, ${DNA_PHAKIN} and ${DNA_RIN} standing resolute in foreground facing a mysterious commanding silhouette above them, clean top and bottom framing.`,
  },
];

async function runPool<T>(items: T[], limit: number, fn: (item: T, idx: number) => Promise<void>) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const args = process.argv.slice(2);
  const epArgIdx = args.indexOf('--eps');
  const epFilter =
    epArgIdx >= 0 && args[epArgIdx + 1]
      ? new Set(args[epArgIdx + 1].toLowerCase().split(',').map((s) => s.trim()))
      : null;
  const concIdx = args.indexOf('--concurrency');
  const concurrency =
    concIdx >= 0 && args[concIdx + 1] ? Math.max(1, Math.min(4, Number(args[concIdx + 1]))) : 3;
  const modelIdx = args.indexOf('--model');
  const model =
    modelIdx >= 0 && args[modelIdx + 1]
      ? args[modelIdx + 1]
      : 'microsoft/mai-image-2.7-flash';

  const selected = epFilter ? ALL_PLATES.filter((p) => epFilter.has(p.ep)) : ALL_PLATES;
  console.log(`\n🎨 SakugaForge Season 1 Batch Painter (${model})`);
  console.log(
    `   Targets     : ${selected.length} plates (${epFilter ? Array.from(epFilter).join(', ') : 'EP.2–EP.7'})`
  );
  console.log(`   Concurrency : ${concurrency}\n`);

  let done = 0;
  let cached = 0;
  let failed = 0;

  // Run plates WITHOUT extraRefRel first so chained references (like Pakorn b04 -> b09, Wichai EP.6 -> EP.7) exist!
  const phase1 = selected.filter((p) => !p.extraRefRel);
  const phase2 = selected.filter((p) => Boolean(p.extraRefRel));

  const paintOne = async (spec: PlateSpec) => {
    const outPath = path.resolve(
      process.cwd(),
      'public',
      'cinema',
      spec.slug,
      'frames',
      spec.fileName
    );
    const fullPrompt = spec.isPortrait
      ? `${spec.prompt} ${LIP_SYNC_PORTRAIT_LAW}`
      : spec.prompt;

    const refs: string[] = [];
    if (spec.useCastRef && fs.existsSync(CAST_REF_ABS)) {
      refs.push(CAST_REF_ABS);
    }
    if (spec.extraRefRel) {
      const extraAbs = path.resolve(process.cwd(), 'public', spec.extraRefRel);
      if (fs.existsSync(extraAbs)) refs.push(extraAbs);
    }

    const res = await generateCinemaPlate({
      prompt: fullPrompt,
      artDirection: STYLE_CORE,
      negativePrompt:
        'text, typography, letters, numbers, watermarks, subtitles, comic panels, split frames, borders, flat cartoon, chibi, open shouting mouth, wide gasping mouth, side profile face, hand covering mouth',
      aspectRatio: '9:16',
      model,
      referenceImages: refs.length > 0 ? refs : undefined,
      outputPath: outPath,
    });

    if (res.cached) {
      cached++;
      console.log(`   [CACHE] ${spec.ep}/${spec.fileName}`);
    } else if (res.generated) {
      done++;
      console.log(`   [OK   ] ${spec.ep}/${spec.fileName} (${res.modelUsed})`);
    } else {
      failed++;
      console.error(`   [FAIL ] ${spec.ep}/${spec.fileName} -> ${res.skippedReason}`);
    }
  };

  await runPool(phase1, concurrency, async (spec) => paintOne(spec));
  await runPool(phase2, concurrency, async (spec) => paintOne(spec));

  console.log(`\n✅ Season Paint Summary: generated=${done}, cached=${cached}, failed=${failed}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
