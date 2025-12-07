import { requestQueue } from './queue';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8888';
// Proxy routes
const ACCOUNT_API = `${API_BASE}/api/account/v1`;
const INGESTION_API = `${API_BASE}/api/ingestion/v1`;

export interface Transaction {
    id: string;
    date: string;
    description: string;
    amount: number;
    type: 'credit' | 'debit';
    currency: string;
    status: 'completed' | 'pending' | 'failed';
}

export interface Balance {
    id: string; // Needed for updates
    currency: string;
    amount: number;
    symbol: string;
    active: boolean;
    iban?: string;
    type?: string;
}

export interface Beneficiary {
    id: string;
    name: string;
    account_number: string;
    currency: string;
    active?: boolean;
}

// --- Offline Helpers ---

// Simple cache for GET requests
const responseCache = new Map<string, any>();

async function fetchWithCache(url: string) {
    try {
        const res = await fetch(url);
        if (res.ok) {
            const data = await res.json();
            responseCache.set(url, data);
            return data;
        }
        return null; // Return null on error so caller can handle or use empty default
    } catch (error) {
        console.warn(`Fetch failed for ${url}, checking cache...`);
        if (responseCache.has(url)) {
            return responseCache.get(url);
        }
        return null;
    }
}

// Wrapper for Mutations (POST/PUT)
async function fetchWithQueue(url: string, method: string, body: any, metadata: any) {
    try {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (res.ok) {
            return { success: true };
        } else {
            return { success: false, message: `Server error: ${res.status}` };
        }
    } catch (error) {
        console.warn(`Network error for ${url}. Queuing request.`);
        requestQueue.enqueue(url, method, body, metadata);
        return { success: true, offline: true, message: 'Request queued (Offline)' };
    }
}

export const getAllowedCurrencies = async (): Promise<string[]> => {
    // Mock for now, or fetch from backend if available
    return ['USD', 'EUR', 'DOP'];
};

// ... (skipping unchanged parts)

export const getBalances = async (): Promise<Balance[]> => {
    const data = await fetchWithCache(`${ACCOUNT_API}/accounts?user_id=user-123`);
    if (!data) return [];

    const accounts = Array.isArray(data) ? data : [];

    return accounts.map((a: any) => ({
        id: a.id,
        currency: a.currency,
        amount: a.balance,
        symbol: a.currency === 'USD' ? '$' : (a.currency === 'EUR' ? '€' : (a.currency === 'GBP' ? '£' : (a.currency === 'JPY' ? '¥' : '$'))),
        active: a.active !== undefined ? a.active : true, // Default to true if missing
        iban: a.iban || undefined,
        type: a.type || 'savings' // Default to savings if missing
    }));
};

export const createAccount = async (type: string, currency: string) => {
    return await fetchWithQueue(
        `${ACCOUNT_API}/accounts?user_id=user-123`,
        'POST',
        { type, currency },
        { description: `Create ${currency} Account` }
    );
};

export const toggleAccountStatus = async (id: string, active: boolean) => {
    await fetchWithQueue(
        `${ACCOUNT_API}/accounts`,
        'PUT',
        { id, active },
        { description: `${active ? 'Enable' : 'Disable'} Account` }
    );
};

export const toggleBeneficiary = async (id: string, active: boolean) => {
    await fetchWithQueue(
        `${ACCOUNT_API}/beneficiaries?user_id=user-123`,
        'PUT',
        { id, active },
        { description: `${active ? 'Enable' : 'Disable'} Beneficiary` }
    );
};

export const getTransactions = async (): Promise<Transaction[]> => {
    const data = await fetchWithCache(`${ACCOUNT_API}/transactions?user_id=user-123`);
    return data || [];
};

export const addBeneficiary = async (name: string, account_number: string, currency: string): Promise<{ success: boolean; message: string; beneficiary?: Beneficiary }> => {
    try {
        const res = await fetch(`${ACCOUNT_API}/beneficiaries?user_id=user-123`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, account_number, currency })
        });
        if (res.ok) {
            const data = await res.json();
            return { success: true, message: 'Added', beneficiary: data };
        }
        return { success: false, message: 'Failed' };
    } catch (e) {
        requestQueue.enqueue(
            `${ACCOUNT_API}/beneficiaries?user_id=user-123`,
            'POST',
            { name, account_number, currency },
            { description: `Add Beneficiary ${name}` }
        );
        // Return fake success for UI
        return {
            success: true,
            message: 'Queued (Offline)',
            beneficiary: { id: 'temp', name, account_number, currency }
        };
    }
};

export const getBeneficiaries = async (): Promise<Beneficiary[]> => {
    const data = await fetchWithCache(`${ACCOUNT_API}/beneficiaries?user_id=user-123`);
    return data || [];
};

export const sendTransfer = async (from_account: string, to_account: string, amount: number, currency: string) => {

    // Check if queue has pending items? 
    // Ideally we shouldn't allow transfers if we are offline unless we can queue them confidently.
    // Use queue wrapper
    try {
        const res = await fetch(`${INGESTION_API}/transfers`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ from_account, to_account, amount, currency })
        });
        if (res.ok) return { success: true };
        return { success: false, message: 'Transfer Failed' };
    } catch (e) {
        requestQueue.enqueue(
            `${INGESTION_API}/transfers`,
            'POST',
            { from_account, to_account, amount, currency },
            { description: `Transfer ${amount} ${currency}` }
        );
        return { success: true, message: 'Transfer Queued (Offline)' };
    }
};
