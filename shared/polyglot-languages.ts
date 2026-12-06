export type SupportedDubLanguage =
  | 'th'
  | 'en'
  | 'ja'
  | 'id'
  | 'es'
  | 'ko'
  | 'zh'
  | 'vi'
  | 'fr'
  | 'de';

export interface PolyglotLanguageProfile {
  code: SupportedDubLanguage;
  nameEn: string;
  nativeName: string;
  bcp47: string;
  /** True when script has no inter-word spaces (requires Intl.Segmenter word segmentation) */
  cjkOrNoSpaces: boolean;
  /** Natural native Edge-TTS neural voices for zero-cost / fallback synthesis */
  edgeVoices: {
    male: string;
    maleDeep: string;
    female: string;
    femaleWarm: string;
  };
  /** Natural acting persona suffix injected into Gemini TTS speech_metadata.style */
  geminiLocaleDirective: {
    male: string;
    female: string;
  };
  /** Cultural adaptation & syllable pacing hints for LLM transcreation */
  transcreationGuide: string;
  /** Default localized channel tag / CTA tone */
  defaultCallToAction: string;
  /** Max characters per 9:16 mobile subtitle phrase */
  mobileMaxChars: number;
  /** Max characters per 16:9 widescreen subtitle phrase */
  desktopMaxChars: number;
}

export const POLYGLOT_LANGUAGES: Record<SupportedDubLanguage, PolyglotLanguageProfile> = {
  th: {
    code: 'th',
    nameEn: 'Thai',
    nativeName: 'ภาษาไทย',
    bcp47: 'th-TH',
    cjkOrNoSpaces: true,
    edgeVoices: {
      male: 'th-TH-NiwatNeural',
      maleDeep: 'th-TH-NiwatNeural',
      female: 'th-TH-PremwadeeNeural',
      femaleWarm: 'th-TH-PremwadeeNeural',
    },
    geminiLocaleDirective: {
      male: 'native Bangkok Thai male speaker speaking fluent, lively conversational Thai',
      female: 'native Bangkok Thai female speaker speaking fluent, crisp conversational Thai',
    },
    transcreationGuide:
      'Natural spoken Bangkok Thai, punchy TikTok/YouTube Shorts rhythm, zero stiff textbook translation.',
    defaultCallToAction: 'คอมเมนต์บอกกันหน่อย คิดว่าเรื่องนี้จริงหรือปั่น?',
    mobileMaxChars: 28,
    desktopMaxChars: 42,
  },
  en: {
    code: 'en',
    nameEn: 'English',
    nativeName: 'English',
    bcp47: 'en-US',
    cjkOrNoSpaces: false,
    edgeVoices: {
      male: 'en-US-AndrewNeural',
      maleDeep: 'en-US-ChristopherNeural',
      female: 'en-US-AvaNeural',
      femaleWarm: 'en-US-EmmaNeural',
    },
    geminiLocaleDirective: {
      male: 'native American English male anime dub voice actor / tech creator in his mid-20s, expressive natural conversational pacing, crisp diction',
      female: 'native American English female anime dub voice actress / researcher in her late 20s, sharp confident warm storytelling cadence',
    },
    transcreationGuide:
      'Punchy viral US YouTube Shorts / TikTok English. Adapt Thai slang into sharp natural English idioms ("Wait—seriously?!", "No way!"), keep USD figures clear, and match syllable duration tightly (+/-15%).',
    defaultCallToAction: 'Drop a comment — do you think this prediction actually comes true?',
    mobileMaxChars: 34,
    desktopMaxChars: 54,
  },
  ja: {
    code: 'ja',
    nameEn: 'Japanese',
    nativeName: '日本語',
    bcp47: 'ja-JP',
    cjkOrNoSpaces: true,
    edgeVoices: {
      male: 'ja-JP-KeitaNeural',
      maleDeep: 'ja-JP-DaichiNeural',
      female: 'ja-JP-NanamiNeural',
      femaleWarm: 'ja-JP-AoiNeural',
    },
    geminiLocaleDirective: {
      male: 'native Tokyo Japanese male anime seiyuu (声優) in his mid-20s, expressive crisp Japanese anime dialogue rhythm, natural reactions',
      female: 'native Tokyo Japanese female anime seiyuu (声優) in her late 20s, intelligent warm confident anime protagonist voice, razor-clear phrasing',
    },
    transcreationGuide:
      'Authentic modern Japanese anime explainer dialogue (自然な掛け合い). Use lively male casual speech for Sun (「えっ、マジで!?」) and sharp polite-casual senpai tone for Mint (「落ち着いて、実はね…」). Keep lines tight for fast anime pacing.',
    defaultCallToAction: 'この予言、本当に起きると思う？コメントで教えて！',
    mobileMaxChars: 18,
    desktopMaxChars: 28,
  },
  id: {
    code: 'id',
    nameEn: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    bcp47: 'id-ID',
    cjkOrNoSpaces: false,
    edgeVoices: {
      male: 'id-ID-ArdiNeural',
      maleDeep: 'id-ID-ArdiNeural',
      female: 'id-ID-GadisNeural',
      femaleWarm: 'id-ID-GadisNeural',
    },
    geminiLocaleDirective: {
      male: 'native Jakarta Indonesian male creator in his mid-20s, lively natural casual Bahasa Indonesia',
      female: 'native Jakarta Indonesian female tech researcher in her late 20s, clear confident warm Bahasa Indonesia',
    },
    transcreationGuide:
      'Lively casual modern Jakarta Bahasa Indonesia ("Seriusan?!", "Tunggu dulu!"), super natural for Indonesian TikTok/Reels audiences, never stiff formal translation.',
    defaultCallToAction: 'Menurut kalian ramalan ini beneran kejadian gak? Komen di bawah!',
    mobileMaxChars: 34,
    desktopMaxChars: 52,
  },
  es: {
    code: 'es',
    nameEn: 'Spanish',
    nativeName: 'Español',
    bcp47: 'es-MX',
    cjkOrNoSpaces: false,
    edgeVoices: {
      male: 'es-MX-JorgeNeural',
      maleDeep: 'es-ES-AlvaroNeural',
      female: 'es-MX-DaliaNeural',
      femaleWarm: 'es-ES-ElviraNeural',
    },
    geminiLocaleDirective: {
      male: 'native neutral Latin American Spanish male anime dub voice actor, expressive energetic pacing',
      female: 'native neutral Latin American Spanish female anime dub voice actress, confident warm sharp clarity',
    },
    transcreationGuide:
      'Neutral Latin American anime dub Spanish (Español Latino), energetic TikTok/Shorts hook style, keep concise for punchy timing.',
    defaultCallToAction: '¿Crees que esta predicción se cumplirá? ¡Cuéntanos en los comentarios!',
    mobileMaxChars: 34,
    desktopMaxChars: 54,
  },
  ko: {
    code: 'ko',
    nameEn: 'Korean',
    nativeName: '한국어',
    bcp47: 'ko-KR',
    cjkOrNoSpaces: false,
    edgeVoices: {
      male: 'ko-KR-InJoonNeural',
      maleDeep: 'ko-KR-BongJinNeural',
      female: 'ko-KR-SunHiNeural',
      femaleWarm: 'ko-KR-JiMinNeural',
    },
    geminiLocaleDirective: {
      male: 'native Seoul Korean male anime dub voice actor in his mid-20s, lively expressive conversational Korean',
      female: 'native Seoul Korean female anime voice actress in her late 20s, intelligent warm crisp Korean',
    },
    transcreationGuide:
      'Natural Seoul Korean YouTube Shorts / webtoon-anime banter style, punchy reactions ("진짜요?!", "잠깐만요"), tight pacing.',
    defaultCallToAction: '이 예언, 진짜 현실이 될까요? 댓글로 의견을 남겨주세요!',
    mobileMaxChars: 22,
    desktopMaxChars: 34,
  },
  zh: {
    code: 'zh',
    nameEn: 'Chinese (Mandarin)',
    nativeName: '中文',
    bcp47: 'zh-CN',
    cjkOrNoSpaces: true,
    edgeVoices: {
      male: 'zh-CN-YunxiNeural',
      maleDeep: 'zh-CN-YunjianNeural',
      female: 'zh-CN-XiaoxiaoNeural',
      femaleWarm: 'zh-CN-XiaoyiNeural',
    },
    geminiLocaleDirective: {
      male: 'native Mandarin Chinese male anime voice actor in his mid-20s, expressive lively cadence',
      female: 'native Mandarin Chinese female tech explainer voice actress, crisp warm confident delivery',
    },
    transcreationGuide:
      'Crisp modern Mandarin Chinese short-video explainer style (Bilibili / Douyin anime style), natural dialogue without translationese.',
    defaultCallToAction: '你觉得这个预言真的会发生吗？评论区聊聊！',
    mobileMaxChars: 18,
    desktopMaxChars: 28,
  },
  vi: {
    code: 'vi',
    nameEn: 'Vietnamese',
    nativeName: 'Tiếng Việt',
    bcp47: 'vi-VN',
    cjkOrNoSpaces: false,
    edgeVoices: {
      male: 'vi-VN-NamMinhNeural',
      maleDeep: 'vi-VN-NamMinhNeural',
      female: 'vi-VN-HoaiMyNeural',
      femaleWarm: 'vi-VN-HoaiMyNeural',
    },
    geminiLocaleDirective: {
      male: 'native Vietnamese male young tech creator, natural expressive spoken Vietnamese rhythm',
      female: 'native Vietnamese female researcher, warm confident crisp Vietnamese cadence',
    },
    transcreationGuide:
      'Natural modern spoken Vietnamese for TikTok/Shorts, lively conversational banter, concise clauses.',
    defaultCallToAction: 'Bạn nghĩ lời tiên tri này có thành sự thật không? Bình luận ngay nhé!',
    mobileMaxChars: 34,
    desktopMaxChars: 52,
  },
  fr: {
    code: 'fr',
    nameEn: 'French',
    nativeName: 'Français',
    bcp47: 'fr-FR',
    cjkOrNoSpaces: false,
    edgeVoices: {
      male: 'fr-FR-HenriNeural',
      maleDeep: 'fr-FR-RemyMultilingualNeural',
      female: 'fr-FR-DeniseNeural',
      femaleWarm: 'fr-FR-EloiseNeural',
    },
    geminiLocaleDirective: {
      male: 'native French male anime dub voice actor in his mid-20s, dynamic lively natural French',
      female: 'native French female researcher voice actress, crisp confident warm French',
    },
    transcreationGuide:
      'Natural modern French anime/YouTube Shorts phrasing (VF style), punchy and expressive, avoid heavy literary phrasing.',
    defaultCallToAction: 'Tu penses que cette prédiction va se réaliser ? Dis-le en commentaire !',
    mobileMaxChars: 34,
    desktopMaxChars: 54,
  },
  de: {
    code: 'de',
    nameEn: 'German',
    nativeName: 'Deutsch',
    bcp47: 'de-DE',
    cjkOrNoSpaces: false,
    edgeVoices: {
      male: 'de-DE-ConradNeural',
      maleDeep: 'de-DE-KillianNeural',
      female: 'de-DE-KatjaNeural',
      femaleWarm: 'de-DE-AmalaNeural',
    },
    geminiLocaleDirective: {
      male: 'native German male anime dub voice actor in his mid-20s, lively expressive spoken German',
      female: 'native German female tech researcher voice actress, sharp confident warm German',
    },
    transcreationGuide:
      'Crisp conversational German anime/Shorts style, natural reactions, concise sentences matching syllable pacing.',
    defaultCallToAction: 'Glaubst du, diese Vorhersage wird wahr? Schreib es in die Kommentare!',
    mobileMaxChars: 34,
    desktopMaxChars: 54,
  },
};

export const SUPPORTED_DUB_LANGUAGE_CODES = Object.keys(
  POLYGLOT_LANGUAGES
) as SupportedDubLanguage[];

export function isSupportedDubLanguage(code: string): code is SupportedDubLanguage {
  return code in POLYGLOT_LANGUAGES;
}

export function getLanguageProfile(code?: string): PolyglotLanguageProfile {
  if (code && isSupportedDubLanguage(code.toLowerCase())) {
    return POLYGLOT_LANGUAGES[code.toLowerCase() as SupportedDubLanguage];
  }
  return POLYGLOT_LANGUAGES.th;
}
