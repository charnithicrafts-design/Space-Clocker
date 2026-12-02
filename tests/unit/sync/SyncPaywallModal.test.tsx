import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SyncPaywallModal from '../../../src/components/settings/SyncPaywallModal';
import { useTrackStore } from '../../../src/store/useTrackStore';
import { useSession } from '../../../src/lib/auth-client';

// Mock the dependencies
vi.mock('../../../src/store/useTrackStore', () => ({
  useTrackStore: vi.fn()
}));
vi.mock('../../../src/lib/auth-client', () => ({
  useSession: vi.fn(),
  signIn: {
    social: vi.fn()
  }
}));
vi.mock('../../../src/utils/SoundManager', () => ({
  SoundManager: {
    playPop: vi.fn(),
    playSyncSuccess: vi.fn(),
    playThud: vi.fn(),
    playSwell: vi.fn()
  }
}));

describe('SyncPaywallModal (Business Requirements)', () => {
  let updateOracleConfigMock: any;
  
  beforeEach(() => {
    vi.clearAllMocks();
    
    updateOracleConfigMock = vi.fn();
    
    (useTrackStore as any).mockReturnValue({
      oracleConfig: { syncEnabled: false },
      profile: { name: 'Test Pilot' },
      updateOracleConfig: updateOracleConfigMock
    });
    
    (useSession as any).mockReturnValue({
      data: null,
      isPending: false
    });
  });

  it('shows payment options when user is not linked', () => {
    render(<SyncPaywallModal isOpen={true} onClose={() => {}} />);
    
    expect(screen.getByText('Establish Uplink')).toBeInTheDocument();
    expect(screen.getByText('Temporal Burst')).toBeInTheDocument();
    expect(screen.getByText('Quantum Uplink')).toBeInTheDocument();
  });

  it('shows Restore Link button when user is authenticated but device is not synced (Business Goal: Never charge twice)', () => {
    (useSession as any).mockReturnValue({
      data: {
        user: { id: 'usr_123', email: 'test@spaceclocker.io', premiumTier: true }
      },
      isPending: false
    });
    
    render(<SyncPaywallModal isOpen={true} onClose={() => {}} />);
    
    // Payment buttons should NOT be visible 
    expect(screen.queryByText('Temporal Burst')).not.toBeInTheDocument();
    
    // Instead we see Restore Link
    const restoreBtn = screen.getByRole('button', { name: /Restore Link/i });
    expect(restoreBtn).toBeInTheDocument();
    
    // Verify it enables sync
    fireEvent.click(restoreBtn);
    expect(updateOracleConfigMock).toHaveBeenCalledWith(expect.objectContaining({
      syncEnabled: true,
      clientId: 'usr_123'
    }));
  });

  it('sends authoritative tier and clientId to /api/create-order & /api/verify-payment without dummy phone prefill', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/create-order') {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: () => Promise.resolve(JSON.stringify({ order_id: 'ord_live_99', amount: 10000, currency: 'INR', tier: 'premium' }))
        });
      }
      if (url === '/api/verify-payment') {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: () => Promise.resolve(JSON.stringify({ success: true }))
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    vi.stubGlobal('fetch', fetchMock);

    let capturedOptions: any;
    const mockRzp = vi.fn().mockImplementation(function (options) {
      capturedOptions = options;
      options.handler({
        razorpay_order_id: 'ord_live_99',
        razorpay_payment_id: 'pay_live_99',
        razorpay_signature: 'sig_live_99'
      });
      return { open: vi.fn(), on: vi.fn() };
    });
    (window as any).Razorpay = mockRzp;

    render(<SyncPaywallModal isOpen={true} onClose={() => {}} />);

    await act(async () => {
      fireEvent.click(screen.getByText('Quantum Uplink'));
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Pay with Razorpay/i }));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/create-order',
        expect.objectContaining({
          body: expect.stringContaining('"tier":"premium"')
        })
      );
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/verify-payment',
        expect.objectContaining({
          body: expect.stringContaining('"tier":"premium"')
        })
      );
      expect(screen.getByText('ord_live_99')).toBeInTheDocument();
      expect(screen.getByText('pay_live_99')).toBeInTheDocument();
    });

    expect(capturedOptions.prefill.contact).toBeUndefined();
    expect(capturedOptions.prefill.name).toBe('Test Pilot');
  });
});
