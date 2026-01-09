const envApiBase = import.meta.env.VITE_API_BASE_URL;
const API_BASE = envApiBase !== undefined ? envApiBase : (window.location.origin);
// API routes
const ACCOUNT_API = `${API_BASE}/api/v1`;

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
    owner_name?: string;
}

export interface Beneficiary {
    id: string;
    name: string;
    account_number: string;
    currency: string;
    active?: boolean;
}

export const getAllowedCurrencies = async (): Promise<string[]> => {
    // Mock for now, or fetch from backend if available
    return ['USD', 'EUR', 'DOP'];
};

export const getPublicAccounts = async (currency: string, excludeUserId: string): Promise<Balance[]> => {
    try {
        const res = await fetch(`${ACCOUNT_API}/accounts?currency=${currency}&exclude_user_id=${excludeUserId}`);
        if (!res.ok) return [];

        const data = await res.json();
        const accounts = Array.isArray(data) ? data : [];

        return accounts.map((a: any) => ({
            id: a.id,
            currency: a.currency,
            amount: 0, // Privacy: Don't show balance
            symbol: '',
            active: a.active,
            iban: a.iban,
            type: a.type,
            owner_name: a.owner_name
        }));
    } catch (error) {
        console.error("Failed to fetch public accounts", error);
        return [];
    }
};

export const getBalances = async (): Promise<Balance[]> => {
    try {
        const res = await fetch(`${ACCOUNT_API}/accounts?user_id=user-123`);
        if (!res.ok) return [];

        const data = await res.json();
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
    } catch (error) {
        console.error("Failed to fetch balances", error);
        return [];
    }
};

export const createAccount = async (type: string, currency: string) => {
    try {
        const res = await fetch(`${ACCOUNT_API}/accounts?user_id=user-123`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type, currency })
        });

        if (res.ok) {
            return { success: true };
        } else {
            return { success: false, message: `Server error: ${res.status}` };
        }
    } catch (error) {
        return { success: false, message: 'Network error' };
    }
};

export const toggleAccountStatus = async (id: string, active: boolean) => {
    try {
        await fetch(`${ACCOUNT_API}/accounts`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, active })
        });
    } catch (error) {
        console.error("Failed to toggle account status", error);
    }
};

export const toggleBeneficiary = async (id: string, active: boolean) => {
    try {
        await fetch(`${ACCOUNT_API}/beneficiaries?user_id=user-123`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, active })
        });
    } catch (error) {
        console.error("Failed to toggle beneficiary", error);
    }
};

export const getTransactions = async (): Promise<Transaction[]> => {
    try {
        const res = await fetch(`${ACCOUNT_API}/transactions?user_id=user-123`);
        if (res.ok) {
            return await res.json();
        }
        return [];
    } catch (error) {
        console.error("Failed to get transactions", error);
        return [];
    }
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
        return { success: false, message: 'Network Error' };
    }
};

export const getBeneficiaries = async (): Promise<Beneficiary[]> => {
    try {
        const res = await fetch(`${ACCOUNT_API}/beneficiaries?user_id=user-123`);
        if (res.ok) {
            return await res.json();
        }
        return [];
    } catch (error) {
        console.error("Failed to get beneficiaries", error);
        return [];
    }
};

export const sendTransfer = async (from_account: string, to_account: string, amount: number, currency: string) => {
    try {
        const response = await fetch(`${API_BASE}/api/v1/transfers`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from_account,
                to_account,
                amount,
                currency,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            return { success: false, message: errorText || 'Transfer failed' };
        }

        const data = await response.json();
        return { success: true, message: data.message || 'Transfer successful' };
    } catch (error) {
        console.error('Transfer error:', error);
        return { success: false, message: 'Network error: ' + (error instanceof Error ? error.message : 'Unknown error') };
    }
};