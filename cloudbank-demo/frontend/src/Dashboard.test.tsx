import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider } from './AuthContext';
import Dashboard from './Dashboard';
import { vi } from 'vitest';

// Mock fetch
global.fetch = vi.fn();

// We need a wrapper to provide AuthContext logic (mocking useAuth is cleaner, but wrapping works)
// Or we can mock the module 'AuthContext' if needed. 
// For now, let's wrap it and mock localStorage to simulate being logged in.

const renderDashboard = () => {
  return render(
    <AuthProvider>
      <Dashboard />
    </AuthProvider>
  );
};

describe('Dashboard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('token', 'fake-token');
    localStorage.setItem('user_id', 'user-123');
    
    // Mock initial data fetch
    (global.fetch as any)
      .mockResolvedValueOnce({ // Accounts
        ok: true,
        json: async () => ([
            { id: 'acc-1', type: 'checking', currency: 'USD', balance: 100 }
        ]),
      })
      .mockResolvedValueOnce({ // Beneficiaries
        ok: true,
        json: async () => ([
            { id: 'ben-1', name: 'Alice', account_number: 'acc-alice', currency: 'USD' }
        ]),
      });
  });

  it('renders dashboard and fetches data', async () => {
    renderDashboard();

    expect(await screen.findByText('My Accounts')).toBeInTheDocument();
    
    // Now we can find the list by its accessible name
    const accountList = await screen.findByRole('list', { name: /My Accounts/i });
    expect(accountList).toBeInTheDocument();
    
    // Check items within the list
    expect((await screen.findAllByText(/checking \(USD\): \$100/i)).length).toBeGreaterThan(0);
  });

  it('validates currency match on transfer', async () => {
    // Setup mismatched data
    (global.fetch as any).mockReset();
    (global.fetch as any)
      .mockResolvedValueOnce({ // Accounts
        ok: true,
        json: async () => ([
            { id: 'acc-usd', type: 'checking', currency: 'USD', balance: 100 }
        ]),
      })
      .mockResolvedValueOnce({ // Beneficiaries
        ok: true,
        json: async () => ([
            { id: 'ben-eur', name: 'Bob', account_number: 'acc-bob', currency: 'EUR' }
        ]),
      });

    const alertMock = vi.spyOn(window, 'alert').mockImplementation(() => {});

    renderDashboard();

    // Wait for data
    await screen.findByText('My Accounts');

    // Select Account
    fireEvent.change(screen.getByRole('combobox', { name: /from account/i }), {
        target: { value: 'acc-usd' }
    });
    // Select Beneficiary
    fireEvent.change(screen.getByRole('combobox', { name: /to beneficiary/i }), {
        target: { value: 'acc-bob' }
    });

    // Submit
    fireEvent.click(screen.getByRole('button', { name: /transfer/i }));

    expect(alertMock).toHaveBeenCalledWith(expect.stringContaining('Currency mismatch'));
  });
});
