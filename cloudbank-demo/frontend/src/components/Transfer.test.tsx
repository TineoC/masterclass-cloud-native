import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Transfer } from './Transfer';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { sendTransfer, getBeneficiaries, getBalances } from '../services/api';

// Mock dependencies
vi.mock('../services/api', () => ({
    sendTransfer: vi.fn(),
    getBeneficiaries: vi.fn(),
    getBalances: vi.fn(),
    addBeneficiary: vi.fn(),
}));

// Mock useNavigate if used
const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
    useNavigate: () => mockNavigate,
}));

describe('Transfer Component', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Setup default beneficiaries
        (getBeneficiaries as any).mockResolvedValue([
            { id: 'ben-1', name: 'Alice', account_number: 'acc-alice', currency: 'USD', active: true },
            { id: 'ben-2', name: 'Bob', account_number: 'acc-bob', currency: 'USD', active: true }
        ]);

        // Setup default balances to select a "From Account"
        (getBalances as any).mockResolvedValue([
            { id: 'my_main_acc', currency: 'USD', amount: 5000, symbol: '$', active: true, type: 'checking', iban: 'my_main_acc' }
        ]);
    });

    it('renders form and loads beneficiaries', async () => {
        render(<Transfer />);

        expect(screen.getByText('Send Money')).toBeDefined();
        // Wait for beneficiaries to load
        await waitFor(() => {
            expect(getBeneficiaries).toHaveBeenCalled();
        });
    });

    it('handles successful transfer', async () => {
        (sendTransfer as any).mockResolvedValue({ success: true, message: 'Transfer successful' });

        render(<Transfer />);

        // Wait for load
        await waitFor(() => expect(getBeneficiaries).toHaveBeenCalled());
        await waitFor(() => expect(getBalances).toHaveBeenCalled());

        // Fill form
        fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '100' } });
        // Select recipient
        fireEvent.change(screen.getByLabelText(/recipient/i), { target: { value: 'acc-alice' } });

        // Submit
        fireEvent.click(screen.getByText(/confirm transfer/i));

        await waitFor(() => {
            expect(sendTransfer).toHaveBeenCalledWith('my_main_acc', 'acc-alice', 100, 'USD');
            expect(screen.getByText('✓ Transfer successful')).toBeDefined();
        });
    });
});