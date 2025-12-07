import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Transfer } from './Transfer';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { sendTransfer, getBeneficiaries } from '../services/api';

// Mock dependencies
vi.mock('../services/api', () => ({
    sendTransfer: vi.fn(),
    getBeneficiaries: vi.fn(),
    addBeneficiary: vi.fn(),
}));

// Mock useNavigate if used (not used in Transfer explicitly but good practice if needed)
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

        // Fill form
        fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '100' } });
        fireEvent.change(screen.getByRole('combobox', { name: /recipient/i }), { target: { value: 'acc-alice' } }); // Assuming select label is close enough or implied

        // Submit
        fireEvent.click(screen.getByRole('button', { name: /confirm transfer/i }));

        await waitFor(() => {
            expect(sendTransfer).toHaveBeenCalledWith('my_main_acc', 'acc-alice', 100, 'USD');
            expect(screen.getByText('✓ Transfer successful')).toBeDefined();
        });
    });

    it('displays offline queue message when transfer is queued', async () => {
        // Simulate Offline Response from API wrapper
        (sendTransfer as any).mockResolvedValue({
            success: true,
            message: 'Transfer Queued (Offline)'
        });

        render(<Transfer />);
        await waitFor(() => expect(getBeneficiaries).toHaveBeenCalled());

        fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '50' } });
        fireEvent.change(screen.getByRole('combobox', { name: /recipient/i }), { target: { value: 'acc-bob' } });

        fireEvent.click(screen.getByRole('button', { name: /confirm transfer/i }));

        await waitFor(() => {
            expect(sendTransfer).toHaveBeenCalled();
            // Should show success style but with offline message
            expect(screen.getByText('✓ Transfer Queued (Offline)')).toBeDefined();
        });
    });
});
