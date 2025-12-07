import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createAccount, toggleAccountStatus } from './api';
import { requestQueue } from './queue';

// Mock the queue
vi.mock('./queue', () => ({
    requestQueue: {
        enqueue: vi.fn(),
    }
}));

// Mock fetch globally
window.fetch = vi.fn();

describe('API Service (Offline Handling)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('createAccount should queue request if fetch fails', async () => {
        // Simulating network error (offline)
        (window.fetch as any).mockRejectedValue(new Error('Network Error'));

        await createAccount('savings', 'USD');

        expect(requestQueue.enqueue).toHaveBeenCalledWith(
            expect.stringContaining('/accounts?user_id=user-123'),
            'POST',
            { type: 'savings', currency: 'USD' },
            expect.objectContaining({ description: 'Create USD Account' })
        );
    });

    it('toggleAccountStatus should queue request if fetch fails', async () => {
        (window.fetch as any).mockRejectedValue(new Error('Network Error'));

        await toggleAccountStatus('acc-1', false);

        expect(requestQueue.enqueue).toHaveBeenCalledWith(
            expect.stringContaining('/accounts'),
            'PUT',
            { id: 'acc-1', active: false },
            expect.anything()
        );
    });

    it('createAccount should NOT queue if fetch succeeds', async () => {
        (window.fetch as any).mockResolvedValue({
            ok: true,
            json: async () => ({ id: 'new-acc' })
        });

        await createAccount('checking', 'EUR');

        expect(requestQueue.enqueue).not.toHaveBeenCalled();
    });
});
