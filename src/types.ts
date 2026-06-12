export interface Language {
  code: string;
  name: string;
  native: string;
}

export interface TranslationMessage {
  id: string;
  timestamp: Date;
  text: string;
  originalText?: string;
  role: 'user' | 'model'; // user input, model translation
  language: string;
  isSpeech?: boolean;
}

export interface VoiceOption {
  code: string;
  name: string;
}

export const SUPPORTED_LANGUAGES: Language[] = [
  { code: "pt", name: "Portuguese (Português)", native: "Português" },
  { code: "en", name: "English", native: "English" },
  { code: "es", name: "Spanish (Español)", native: "Español" },
  { code: "fr", name: "French (Français)", native: "Français" },
  { code: "de", name: "German (Deutsch)", native: "Deutsch" },
  { code: "it", name: "Italian (Italiano)", native: "Italiano" },
  { code: "ja", name: "Japanese (日本語)", native: "日本語" },
  { code: "ko", name: "Korean (한국어)", native: "한국어" },
  { code: "zh", name: "Chinese (中文)", native: "中文" },
  { code: "hi", name: "Hindi (हिन्दी)", native: "हिन्दी" },
  { code: "ru", name: "Russian (Русский)", native: "Русский" },
];

export const VOICE_OPTIONS: VoiceOption[] = [
  { code: "Zephyr", name: "Zephyr (Alto/Feminino)" },
  { code: "Kore", name: "Kore (Médio/Feminino)" },
  { code: "Puck", name: "Puck (Alto/Masculino)" },
  { code: "Charon", name: "Charon (Grave/Masculino)" },
  { code: "Fenrir", name: "Fenrir (Encerrado/Neutro)" },
];
