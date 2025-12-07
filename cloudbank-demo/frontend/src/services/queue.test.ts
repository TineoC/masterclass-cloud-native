import { describe, it, expect, beforeEach, vi } from 'vitest';
import { requestQueue } from './queue';

describe('RequestQueue', () => {
    beforeEach(() => {
        requestQueue.clear();
        localStorage.clear();
        vi.clearAllMocks();
    });

    it('should enqueue a request and save to localStorage', () => {
        const id = requestQueue.enqueue('/api/test', 'POST', { foo: 'bar' });

        expect(id).toBeDefined();
        expect(requestQueue.getItems()).toHaveLength(1);
        expect(requestQueue.peek().url).toBe('/api/test');

        // Verify Persistence
        const stored = JSON.parse(localStorage.getItem('offline_request_queue') || '[]');
        expect(stored).toHaveLength(1);
        expect(stored[0].id).toBe(id);
    });

    it('should remove an item by id', () => {
        const id = requestQueue.enqueue('/api/test', 'POST');
        expect(requestQueue.getItems()).toHaveLength(1);

        requestQueue.remove(id);
        expect(requestQueue.getItems()).toHaveLength(0);
    });

    it('should process queue successfully', async () => {
        requestQueue.enqueue('/api/a', 'POST');
        requestQueue.enqueue('/api/b', 'POST');

        const mockFetcher = vi.fn().mockResolvedValue({ ok: true });

        await requestQueue.processQueue(mockFetcher);

        expect(mockFetcher).toHaveBeenCalledTimes(2);
        expect(requestQueue.getItems()).toHaveLength(0);
    });

    it('should stop processing on server error (500)', async () => {
        const id1 = requestQueue.enqueue('/api/ok', 'POST');
        const id2 = requestQueue.enqueue('/api/fail', 'POST');
        const id3 = requestQueue.enqueue('/api/pending', 'POST');

        const mockFetcher = vi.fn().mockImplementation(async (url) => {
            if (url === '/api/fail') return { ok: false, status: 500 };
            return { ok: true };
        });

        await requestQueue.processQueue(mockFetcher);

        // First should be removed
        const items = requestQueue.getItems();
        expect(items.find(i => i.id === id1)).toBeUndefined();

        // Second (failed) and Third (waiting) should remain
        expect(items).toHaveLength(2);
        expect(items[0].id).toBe(id2);
        expect(items[1].id).toBe(id3);
    });
});
