import { render, screen, fireEvent, waitFor, waitForElementToBeRemoved } from '@testing-library/react';
import { Dashboard } from './Dashboard';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import * as api from '../services/api';

// Mock the API module
vi.mock('../services/api', () => ({
    getBalances: vi.fn(),
    getAllowedCurrencies: vi.fn(),
    toggleAccountStatus: vi.fn(),
    requestQueue: {
        subscribe: vi.fn(() => () => { }),
        getItems: vi.fn(() => [])
    }
}));

describe('Dashboard Component', () => {
    const mockBalances = [
        { id: '1', currency: 'USD', amount: 1000, symbol: '$', active: true, type: 'checking' },
        { id: '2', currency: 'EUR', amount: 500, symbol: '€', active: true, type: 'savings' },
        { id: '3', currency: 'DOP', amount: 2000, symbol: 'RD$', active: false, type: 'checking' },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        (api.getBalances as any).mockResolvedValue(mockBalances);
        (api.getAllowedCurrencies as any).mockResolvedValue(['USD', 'EUR', 'DOP']);
    });

    it('renders loading state initially', async () => {
        // Delay resolution to catch loading state
        (api.getBalances as any).mockImplementation(() => new Promise(() => { }));
        render(<Dashboard />);
        expect(screen.getByText(/loading balances/i)).toBeInTheDocument();
    });

    it('renders accounts and hides disabled by default', async () => {
        render(<Dashboard />);

        // Wait for loading to finish
        await waitForElementToBeRemoved(() => screen.queryByText(/loading balances/i));

        // Check active accounts are visible
        // Use findAllByText because 'USD' appears in the card AND the currency filter dropdown
        const usdElements = await screen.findAllByText(/USD/i);
        expect(usdElements.length).toBeGreaterThan(0);

        const eurElements = await screen.findAllByText(/EUR/i);
        expect(eurElements.length).toBeGreaterThan(0);

        expect(screen.getByText(/\$1,000\.00/)).toBeInTheDocument();

        // Check disabled account is NOT visible
        expect(screen.queryByText(/RD\$2,000\.00/)).not.toBeInTheDocument();
    });

    it('toggles disabled accounts visibility', async () => {
        render(<Dashboard />);
        await waitForElementToBeRemoved(() => screen.queryByText(/loading balances/i));

        // Click "Show Disabled"
        const toggle = screen.getByLabelText(/show disabled/i);
        fireEvent.click(toggle);

        // Now disabled account should be visible
        expect(await screen.findByText(/RD\$2,000\.00/)).toBeInTheDocument();
        expect((await screen.findAllByText(/DISABLED/i)).length).toBeGreaterThan(0);
    });

    it('filters by currency', async () => {
        render(<Dashboard />);
        await waitForElementToBeRemoved(() => screen.queryByText(/loading balances/i));

        // Filter to EUR
        const currencySelect = screen.getAllByRole('combobox').find(e => (e as HTMLSelectElement).value === 'All') || screen.getAllByRole('combobox')[0];
        // We know structure: 1st is Currency (options: All, USD...), 2nd is Type
        // Let's rely on role order or finding by current value/label if possible, but Dashboard JSX uses bare selects
        const selects = screen.getAllByRole('combobox');
        const currencyDropdown = selects[0];

        fireEvent.change(currencyDropdown, { target: { value: 'EUR' } });

        // EUR should be there
        expect((await screen.findAllByText(/EUR/i)).length).toBeGreaterThan(0);

        // USD card text (not dropdown option) should be gone. 
        // Note: USD still exists in the dropdown option. We need to check if the CARD is gone.
        // The card has specific text like "$1,000.00"
        expect(screen.queryByText(/\$1,000\.00/)).not.toBeInTheDocument();
    });

    it('filters by type', async () => {
        render(<Dashboard />);
        await waitForElementToBeRemoved(() => screen.queryByText(/loading balances/i));

        // Filter to Savings
        const selects = screen.getAllByRole('combobox');
        const typeDropdown = selects[1];

        fireEvent.change(typeDropdown, { target: { value: 'savings' } });

        // EUR is savings, should show
        expect(screen.queryByText(/500\.00/)).toBeInTheDocument();

        // USD is checking, should NOT show
        expect(screen.queryByText(/\$1,000\.00/)).not.toBeInTheDocument();
    });

    it('displays account types correctly', async () => {
        render(<Dashboard />);
        await waitForElementToBeRemoved(() => screen.queryByText(/loading balances/i));

        expect((await screen.findAllByText(/CHECKING/i)).length).toBeGreaterThan(0);
        expect((await screen.findAllByText(/SAVINGS/i)).length).toBeGreaterThan(0);
    });
});
