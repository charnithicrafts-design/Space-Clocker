import { describe, it, expect } from 'vitest';
import { parseVoiceCommand, getSpeechLocale } from './voiceCompanion';

describe('voiceCompanion', () => {
  it('maps UI language to Indian BCP-47 locales', () => {
    expect(getSpeechLocale('en')).toBe('en-IN');
    expect(getSpeechLocale('ta')).toBe('ta-IN');
  });

  it('parses English add-task command with confirmation required', () => {
    const res = parseVoiceCommand('Add task Study AWS IAM');
    expect(res.intent).toBe('add_task');
    expect(res.taskTitle).toBe('Study AWS IAM');
    expect(res.requiresConfirmation).toBe(true);
  });

  it('parses English launch-trajectory command with confirmation required', () => {
    const res = parseVoiceCommand('Launch trajectory Master Cloud Security');
    expect(res.intent).toBe('launch_trajectory');
    expect(res.taskTitle).toBe('Master Cloud Security');
    expect(res.requiresConfirmation).toBe(true);
  });

  it('parses Tamil add-task command', () => {
    const res = parseVoiceCommand('புதிய பணி AWS படிக்க');
    expect(res.intent).toBe('add_task');
    expect(res.taskTitle).toBe('AWS படிக்க');
    expect(res.requiresConfirmation).toBe(true);
  });

  it('parses navigation commands in English and Tamil', () => {
    expect(parseVoiceCommand('open orbit').destination).toBe('orbit');
    expect(parseVoiceCommand('show my goals').destination).toBe('nebula');
    expect(parseVoiceCommand('தினசரி பணிகள்').destination).toBe('orbit');
  });

  it('parses mode and language switches', () => {
    expect(parseVoiceCommand('switch to people mode').vocabularyMode).toBe('people');
    expect(parseVoiceCommand('switch to Tamil').language).toBe('ta');
  });

  it('requires confirmation before recalibrating overdue tasks', () => {
    const res = parseVoiceCommand('recalibrate overdue tasks');
    expect(res.intent).toBe('recalibrate');
    expect(res.requiresConfirmation).toBe(true);
  });

  it('handles unrecognized input gracefully', () => {
    const res = parseVoiceCommand('play cosmic jazz');
    expect(res.intent).toBe('unknown');
    expect(res.requiresConfirmation).toBe(false);
  });
});
