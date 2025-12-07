export interface QueuedRequest {
    id: string;
    url: string;
    method: string;
    body?: any;
    timestamp: number;
    retryCount: number;
    metadata?: any; // Extra info for UI (e.g., "Creating USD Account")
}

const QUEUE_KEY = 'offline_request_queue';

class RequestQueue {
    private queue: QueuedRequest[] = [];
    private listeners: (() => void)[] = [];

    constructor() {
        this.load();
    }

    private load() {
        try {
            const data = localStorage.getItem(QUEUE_KEY);
            if (data) {
                this.queue = JSON.parse(data);
            }
        } catch (e) {
            console.error('Failed to load queue', e);
            this.queue = [];
        }
    }

    private save() {
        try {
            localStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue));
            this.notify();
        } catch (e) {
            console.error('Failed to save queue', e);
        }
    }

    public enqueue(url: string, method: string, body?: any, metadata?: any) {
        const req: QueuedRequest = {
            id: crypto.randomUUID(),
            url,
            method,
            body,
            timestamp: Date.now(),
            retryCount: 0,
            metadata
        };
        this.queue.push(req);
        this.save();
        return req.id;
    }

    public dequeue() {
        const item = this.queue.shift();
        this.save();
        return item;
    }

    public peek() {
        return this.queue[0];
    }

    public getItems() {
        return [...this.queue];
    }

    public clear() {
        this.queue = [];
        this.save();
    }

    public remove(id: string) {
        this.queue = this.queue.filter(req => req.id !== id);
        this.save();
    }

    // Subscribe to queue changes
    public subscribe(listener: () => void) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    private notify() {
        this.listeners.forEach(l => l());
    }

    public async processQueue(fetcher: (url: string, options: RequestInit) => Promise<Response>) {
        if (this.queue.length === 0) return;

        const snapshot = [...this.queue]; // Process copy to avoid mutation issues during iteration

        for (const req of snapshot) {
            try {
                const res = await fetcher(req.url, {
                    method: req.method,
                    headers: { 'Content-Type': 'application/json' },
                    body: req.body ? JSON.stringify(req.body) : undefined
                });

                if (res.ok) {
                    this.remove(req.id);
                } else {
                    console.warn(`Failed to process queued request ${req.id}: ${res.status}`);
                    // Strategy: Keep in queue if 5xx, discard if 4xx? 
                    // For demo, we keep trying unless it's a 4xx error (client error)
                    if (res.status >= 400 && res.status < 500) {
                        this.remove(req.id);
                    } else {
                        // Stop processing rest of queue on first server error to maintain order?
                        // Or try others? Let's stop to preserve partial ordering if dependent
                        break;
                    }
                }
            } catch (error) {
                console.error('Network error processing queue', error);
                break; // Stop on network error
            }
        }
    }
}

export const requestQueue = new RequestQueue();
