import { describe, it, expect, beforeEach } from 'vitest';
import {
  getSavedLanguage,
  saveLanguage,
  getTermsForLanguage,
  TAMIL_VOCABULARY,
} from './i18n';
import { VOCABULARY_DICTIONARY } from './vocabulary';

describe('i18n (English & Tamil)', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
      clear: () => { store.clear(); },
    };
    Object.defineProperty(window, 'localStorage', {
      value: mockStorage,
      configurable: true,
    });
  });

  it('defaults to English when nothing is saved', () => {
    expect(getSavedLanguage()).toBe('en');
  });

  it('persists and retrieves Tamil preference', () => {
    saveLanguage('ta');
    expect(getSavedLanguage()).toBe('ta');
  });

  it('returns matching keys for English and Tamil in both modes', () => {
    const enKeys = Object.keys(VOCABULARY_DICTIONARY.original).sort();
    expect(Object.keys(TAMIL_VOCABULARY.original).sort()).toEqual(enKeys);
    expect(Object.keys(TAMIL_VOCABULARY.people).sort()).toEqual(enKeys);
  });

  it('returns Tamil terms when language is ta', () => {
    const terms = getTermsForLanguage('people', 'ta');
    expect(terms.navOrbit).toBe('தினசரி பணிகள்');
    expect(terms.navNebula).toBe('இலக்குகள்');
  });
});
