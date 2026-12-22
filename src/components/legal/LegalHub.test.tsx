import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import LegalHub from './LegalHub';

vi.mock('../../utils/SoundManager', () => ({
  SoundManager: {
    playPop: vi.fn()
  }
}));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/legal" element={<LegalHub />} />
        <Route path="/legal/*" element={<LegalHub />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('LegalHub', () => {
  it('renders Refund & Cancellation Policy by default at /legal/refund-policy', () => {
    renderAt('/legal/refund-policy');
    expect(screen.getByRole('heading', { name: /Refund & Cancellation Policy/i })).toBeInTheDocument();
    expect(screen.getByText(/7-Day Refund Promise/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Temporal Burst/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Quantum Uplink/i).length).toBeGreaterThan(0);
  });

  it('renders Terms of Service at /legal/terms', () => {
    renderAt('/legal/terms');
    expect(screen.getByRole('heading', { name: /Terms of Service/i })).toBeInTheDocument();
    expect(screen.getByText(/Tiruchirappalli, Tamil Nadu/i)).toBeInTheDocument();
  });

  it('renders Privacy Policy at /legal/privacy', () => {
    renderAt('/legal/privacy');
    expect(screen.getByRole('heading', { name: /Privacy Policy/i })).toBeInTheDocument();
    expect(screen.getByText(/Zero Data Selling/i)).toBeInTheDocument();
  });
});
