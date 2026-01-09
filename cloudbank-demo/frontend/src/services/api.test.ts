import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createAccount, toggleAccountStatus } from './api';

// Mock fetch globally
window.fetch = vi.fn();

describe('API Service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('createAccount should return error on fetch failure', async () => {
        // Simulating network error
        (window.fetch as any).mockRejectedValue(new Error('Network Error'));

        const result = await createAccount('savings', 'USD');
        
        expect(result.success).toBe(false);
        expect(result.message).toBe('Network error');
    });

    it('createAccount should return success when fetch succeeds', async () => {
        (window.fetch as any).mockResolvedValue({
            ok: true,
            json: async () => ({ id: 'new-acc' })
        });

        const result = await createAccount('checking', 'EUR');

        expect(result.success).toBe(true);
    });

    it('toggleAccountStatus should handle errors gracefully', async () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        (window.fetch as any).mockRejectedValue(new Error('Network Error'));

        await toggleAccountStatus('acc-1', false);

        expect(consoleSpy).toHaveBeenCalled();
        consoleSpy.mockRestore();
    });
});