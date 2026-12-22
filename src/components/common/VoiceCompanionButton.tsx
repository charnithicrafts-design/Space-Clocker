import React, { useState, useRef } from 'react';
import { Mic, MicOff, Check, X, Languages } from 'lucide-react';
import {
  isVoiceSupported,
  getSpeechLocale,
  parseVoiceCommand,
  type ParsedVoiceCommand,
  type NavDestination,
} from '../../utils/voiceCompanion';
import { useVocabulary } from '../../utils/vocabulary';

interface VoiceCompanionButtonProps {
  onNavigate?: (destination: NavDestination) => void;
  onAddTask?: (title: string) => void;
  onRecalibrate?: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

/**
 * Non-intrusive floating Voice Companion button (Web Speech API, en-IN & ta-IN).
 * Safe navigation/mode switches run immediately; state-changing actions require
 * one-tap confirmation to prevent accidental task creation or recalibration.
 */
export const VoiceCompanionButton: React.FC<VoiceCompanionButtonProps> = ({
  onNavigate,
  onAddTask,
  onRecalibrate,
}) => {
  const { language, toggleLanguage, setLanguage, setVocabularyMode } = useVocabulary();
  const [listening, setListening] = useState(false);
  const [pendingCommand, setPendingCommand] = useState<ParsedVoiceCommand | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const executeCommand = (cmd: ParsedVoiceCommand) => {
    switch (cmd.intent) {
      case 'add_task':
        if (cmd.taskTitle) onAddTask?.(cmd.taskTitle);
        showNotice(`Added: "${cmd.taskTitle}"`);
        break;
      case 'recalibrate':
        onRecalibrate?.();
        showNotice('Recalibrating overdue tasks.');
        break;
      case 'navigate':
        if (cmd.destination) onNavigate?.(cmd.destination);
        showNotice(cmd.confirmationPrompt);
        break;
      case 'toggle_mode':
        if (cmd.vocabularyMode) setVocabularyMode(cmd.vocabularyMode);
        showNotice(cmd.confirmationPrompt);
        break;
      case 'toggle_language':
        if (cmd.language) setLanguage(cmd.language);
        showNotice(cmd.confirmationPrompt);
        break;
      default:
        showNotice(cmd.confirmationPrompt);
    }
    setPendingCommand(null);
  };

  const handleToggleListen = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    if (!isVoiceSupported()) {
      showNotice('Voice recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.lang = getSpeechLocale(language);
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      const parsed = parseVoiceCommand(transcript);
      if (parsed.requiresConfirmation) {
        setPendingCommand(parsed);
      } else {
        executeCommand(parsed);
      }
    };

    recognition.onerror = () => {
      setListening(false);
      showNotice('Could not hear clearly. Please try again.');
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setPendingCommand(null);
    setListening(true);
    recognition.start();
  };

  return (
    <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 flex flex-col items-end gap-2 pointer-events-none">
      {/* One-tap confirmation card for state-changing commands */}
      {pendingCommand && (
        <div
          role="dialog"
          aria-label="Confirm voice command"
          className="pointer-events-auto glass-panel border border-white/15 rounded-2xl p-3.5 max-w-xs shadow-2xl space-y-2.5 bg-surface-lowest/95"
        >
          <p className="text-xs font-medium text-white leading-snug">
            {pendingCommand.confirmationPrompt}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingCommand(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-white/5 hover:bg-white/10 text-white/70 cursor-pointer"
            >
              <X size={12} /> Cancel
            </button>
            <button
              type="button"
              onClick={() => executeCommand(pendingCommand)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-primary text-on-primary cursor-pointer"
            >
              <Check size={12} /> Confirm
            </button>
          </div>
        </div>
      )}

      {/* Brief status toast */}
      {statusMessage && !pendingCommand && (
        <div
          role="status"
          className="pointer-events-auto glass-panel border border-white/10 rounded-xl px-3 py-2 text-xs text-white/85 max-w-xs bg-surface-lowest/95 shadow-lg"
        >
          {statusMessage}
        </div>
      )}

      {/* Compact language + mic pill */}
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            toggleLanguage();
          }}
          title={language === 'en' ? 'Switch to Tamil' : 'Switch to English'}
          aria-label={language === 'en' ? 'Switch language to Tamil' : 'Switch language to English'}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-full bg-surface-lowest/90 border border-white/15 text-[11px] font-bold text-white/80 hover:text-white hover:border-primary/40 transition-all shadow-lg cursor-pointer backdrop-blur-md"
        >
          <Languages size={13} />
          <span>{language === 'en' ? 'தமிழ்' : 'EN'}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleListen}
          title={listening ? 'Stop listening' : 'Voice Companion'}
          aria-label={listening ? 'Stop voice companion' : 'Start voice companion'}
          className={`inline-flex items-center justify-center w-11 h-11 rounded-full border transition-all shadow-lg cursor-pointer backdrop-blur-md ${
            listening
              ? 'bg-red-500/90 border-red-300 text-white animate-pulse'
              : 'bg-primary/90 border-primary/40 text-on-primary hover:scale-105'
          }`}
        >
          {listening ? <MicOff size={18} /> : <Mic size={18} />}
        </button>
      </div>
    </div>
  );
};
