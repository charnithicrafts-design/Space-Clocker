import type { AppLanguage } from './i18n';
import type { VocabularyMode } from './vocabulary';

/**
 * Supported voice command intents for Space-Clocker's Hybrid Local-First Voice Companion.
 * Runs 100% locally via Web Speech API (₹0 cost, works offline where supported).
 * Unrecognized complex utterances can optionally fall back to Gemini when online.
 */
export type VoiceIntent =
  | 'add_task'
  | 'launch_trajectory'
  | 'navigate'
  | 'toggle_mode'
  | 'toggle_language'
  | 'recalibrate'
  | 'unknown';

export type NavDestination =
  | 'dashboard'
  | 'orbit'
  | 'nebula'
  | 'skills'
  | 'horizon'
  | 'settings';

export interface ParsedVoiceCommand {
  intent: VoiceIntent;
  rawText: string;
  confidence: number;
  requiresConfirmation: boolean;
  confirmationPrompt: string;
  taskTitle?: string;
  destination?: NavDestination;
  vocabularyMode?: VocabularyMode;
  language?: AppLanguage;
}

/**
 * Checks whether the browser supports Web Speech API recognition.
 */
export function isVoiceSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/**
 * Maps Space-Clocker UI language to BCP-47 speech recognition locale.
 */
export function getSpeechLocale(language: AppLanguage): string {
  return language === 'ta' ? 'ta-IN' : 'en-IN';
}

/**
 * Parses natural English, basic Tamil, and Tanglish voice commands locally.
 */
export function parseVoiceCommand(rawInput: string): ParsedVoiceCommand {
  const rawText = rawInput.trim();
  const lower = rawText.toLowerCase();

  if (!rawText) {
    return {
      intent: 'unknown',
      rawText,
      confidence: 0,
      requiresConfirmation: false,
      confirmationPrompt: 'No command heard. Please try again.',
    };
  }

  // 1. Language switch
  if (/\b(tamil|தமிழ்)\b/i.test(rawText) && /(switch|change|mode|speak|மொழி|மாற்று)/i.test(rawText)) {
    return {
      intent: 'toggle_language',
      rawText,
      confidence: 0.92,
      requiresConfirmation: false,
      confirmationPrompt: 'Switching interface to Tamil.',
      language: 'ta',
    };
  }
  if (/\b(english|ஆங்கிலம்)\b/i.test(rawText) && /(switch|change|mode|speak|மொழி|மாற்று)/i.test(rawText)) {
    return {
      intent: 'toggle_language',
      rawText,
      confidence: 0.92,
      requiresConfirmation: false,
      confirmationPrompt: 'Switching interface to English.',
      language: 'en',
    };
  }

  // 2. Vocabulary mode switch
  if (/\bpeople mode\b/i.test(lower)) {
    return {
      intent: 'toggle_mode',
      rawText,
      confidence: 0.9,
      requiresConfirmation: false,
      confirmationPrompt: 'Switching to People Mode.',
      vocabularyMode: 'people',
    };
  }
  if (/\boriginal mode\b|\bcosmos mode\b/i.test(lower)) {
    return {
      intent: 'toggle_mode',
      rawText,
      confidence: 0.9,
      requiresConfirmation: false,
      confirmationPrompt: 'Switching to Original Mode.',
      vocabularyMode: 'original',
    };
  }

  // 3. Recalibrate overdue tasks (state-changing -> requires confirmation)
  if (/\brecalibrate\b|\bmove overdue\b/i.test(lower) || /மீதமுள்ள பணி/i.test(rawText)) {
    return {
      intent: 'recalibrate',
      rawText,
      confidence: 0.88,
      requiresConfirmation: true,
      confirmationPrompt: 'Recalibrate overdue tasks to today?',
    };
  }

  // 3.5. Launch trajectory / goal (state-changing -> requires confirmation)
  const trajectoryPatterns = [
    /^(?:launch|create|add|new|start)\s+(?:a\s+)?(?:trajectory|goal|ambition|nebula)\s+(.+)$/i,
    /^(?:புதிய இலக்கு|இலக்கு சேர்)\s+(.+)$/i,
  ];
  for (const pattern of trajectoryPatterns) {
    const match = rawText.match(pattern);
    if (match && match[1]?.trim()) {
      const taskTitle = match[1].trim();
      return {
        intent: 'launch_trajectory',
        rawText,
        confidence: 0.93,
        requiresConfirmation: true,
        confirmationPrompt: `Launch trajectory: "${taskTitle}"?`,
        taskTitle,
      };
    }
  }

  // 4. Add task (English + Tamil + Tanglish trigger phrases)
  const addPatterns = [
    /^(?:add|create|new)\s+(?:a\s+)?(?:task|todo|sub-?orbit)\s+(.+)$/i,
    /^remind me to\s+(.+)$/i,
    /^(?:புதிய பணி|பணி சேர்)\s+(.+)$/i,
  ];
  for (const pattern of addPatterns) {
    const match = rawText.match(pattern);
    if (match && match[1]?.trim()) {
      const taskTitle = match[1].trim();
      return {
        intent: 'add_task',
        rawText,
        confidence: 0.93,
        requiresConfirmation: true,
        confirmationPrompt: `Add task: "${taskTitle}"?`,
        taskTitle,
      };
    }
  }

  // 5. Navigation
  const navMap: Array<{ regex: RegExp; dest: NavDestination; label: string }> = [
    { regex: /\b(orbit|daily tasks?|today'?s? tasks?)\b|தினசரி/i, dest: 'orbit', label: 'Orbit' },
    { regex: /\b(nebula|goals?|ambitions?)\b|இலக்கு/i, dest: 'nebula', label: 'Nebula' },
    { regex: /\b(skills?|matrix)\b|திறன்/i, dest: 'skills', label: 'Skills' },
    { regex: /\b(horizon|analytics|progress)\b|எல்லை|முன்னேற்றம்/i, dest: 'horizon', label: 'Horizon' },
    { regex: /\b(settings?|config)\b|அமைப்பு/i, dest: 'settings', label: 'Settings' },
    { regex: /\b(dashboard|home|momentum)\b|முகப்பு/i, dest: 'dashboard', label: 'Momentum' },
  ];
  for (const entry of navMap) {
    if (entry.regex.test(rawText)) {
      return {
        intent: 'navigate',
        rawText,
        confidence: 0.85,
        requiresConfirmation: false,
        confirmationPrompt: `Opening ${entry.label}.`,
        destination: entry.dest,
      };
    }
  }

  return {
    intent: 'unknown',
    rawText,
    confidence: 0.2,
    requiresConfirmation: false,
    confirmationPrompt: `Didn't recognize "${rawText}". Try "add task Study AWS", "open orbit", or "switch to Tamil".`,
  };
}
