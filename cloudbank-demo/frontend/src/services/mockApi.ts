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
    id: string; // added for compat
    currency: string;
    amount: number;
    symbol: string;
    active: boolean;
    iban?: string;
}

export interface Beneficiary {
    id: string;
    name: string;
    account_id: string;
    currency: string;
}

// Mocks for IBANs
const MOCK_BENEFICIARIES: Beneficiary[] = [
    { id: 'ben_1', name: 'Alice Smith', account_id: 'US12345678901234', currency: 'USD' },
    { id: 'ben_2', name: 'Bob Jones', account_id: 'DE89370400440532013000', currency: 'EUR' },
    { id: 'ben_3', name: 'Charlie Day', account_id: 'DO28BRES00000001234567890123', currency: 'DOP' }
];

const MOCK_BALANCES: Balance[] = [
    { id: 'acc-mock-1', currency: 'USD', amount: 5000.00, symbol: '$', active: true, iban: 'DO28CLBK0001000100015000' },
    { id: 'acc-mock-2', currency: 'DOP', amount: 25000.00, symbol: 'RD$', active: true, iban: 'DO28CLBK0001000100011200' }
];

const MOCK_TRANSACTIONS: Transaction[] = [
    { id: 'tx_1', date: '2025-12-05', description: 'Payment to Alice', amount: 50.00, type: 'debit', currency: 'USD', status: 'completed' },
    { id: 'tx_2', date: '2025-12-04', description: 'Salary Deposit', amount: 3500.00, type: 'credit', currency: 'USD', status: 'completed' },
    { id: 'tx_3', date: '2025-12-03', description: 'Coffee Shop', amount: 4.50, type: 'debit', currency: 'USD', status: 'completed' },
    { id: 'tx_4', date: '2025-12-01', description: 'Transfer from Savings', amount: 1000.00, type: 'credit', currency: 'USD', status: 'completed' },
    { id: 'tx_5', date: '2025-11-28', description: 'Grocery Store', amount: 124.30, type: 'debit', currency: 'USD', status: 'completed' },
];

// Simulate delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const getBalances = async (): Promise<Balance[]> => {
    await delay(600);
    return [...MOCK_BALANCES];
};

export const getTransactions = async (): Promise<Transaction[]> => {
    await delay(800);
    return [...MOCK_TRANSACTIONS];
};

export const sendTransfer = async (
    _from: string,
    to: string,
    amount: number,
    currency: string
): Promise<{ success: boolean; message: string }> => {
    await delay(1200);

    // Simulate random failure for demo
    if (amount > 10000) {
        return { success: false, message: 'Insufficient funds for this transfer.' };
    }

    // Add to local mock history (in a real app this would persist)
    const newTx: Transaction = {
        id: `tx_${Date.now()}`,
        date: new Date().toISOString().split('T')[0],
        description: `Transfer to ${to}`,
        amount: amount,
        type: 'debit',
        currency: currency,
        status: 'pending'
    };
    MOCK_TRANSACTIONS.unshift(newTx);

    return { success: true, message: 'Transfer successful' };
};

export const getBeneficiaries = async (): Promise<Beneficiary[]> => {
    await delay(500);
    return [...MOCK_BENEFICIARIES];
};

export const addBeneficiary = async (name: string, account_id: string, currency: string): Promise<{ success: boolean; message: string; beneficiary?: Beneficiary }> => {
    await delay(1000);

    // 1. Blocked Check (Backend simulation)
    if (account_id.toLowerCase().includes('blocked')) {
        return { success: false, message: 'This account is flagged as blocked by the backend.' };
    }

    // 2. IBAN Validation
    const iban = account_id.replace(/\s/g, '').toUpperCase();

    if (iban.length < 10) {
        return { success: false, message: 'IBAN/Account Number is too short.' };
    }

    // Dominican Republic Specific Validation
    if (iban.startsWith('DO')) {
        if (iban.length !== 28) {
            return { success: false, message: `Dominican IBAN must be exactly 28 characters. Current: ${iban.length}` };
        }
        // Regex: DO + 2 digits + 4 char bank code + 20 digits
        const doRegex = /^DO\d{2}[A-Z]{4}\d{20}$/;
        if (!doRegex.test(iban)) {
            return { success: false, message: 'Invalid Dominican IBAN format. Expected: DO + 2 check digits + 4 bank code + 20 account digits.' };
        }

        // Valid Bank Codes check (Optional)
        // We allow any 4-letter bank code for flexibility as strict validation wasn't enforced.
    }

    const newBen: Beneficiary = {
        id: `ben_${Date.now()}`,
        name,
        account_id: iban, // Store sanitized
        currency
    };
    MOCK_BENEFICIARIES.push(newBen);

    return { success: true, message: 'Beneficiary added successfully', beneficiary: newBen };
};
