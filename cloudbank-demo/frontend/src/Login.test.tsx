import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import Login from './Login';
import { vi } from 'vitest';

// Mock fetch
global.fetch = vi.fn();

const renderWithRouter = (ui: React.ReactElement) => {
  return render(
    <BrowserRouter>
      <AuthProvider>
        {ui}
      </AuthProvider>
    </BrowserRouter>
  );
};

describe('Login Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login form', () => {
    renderWithRouter(<Login />);
    expect(screen.getByPlaceholderText('Username (demo)')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Password (password)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
  });

  it('handles successful login', async () => {
    // Mock API response
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user_id: '123', token: 'fake-token' }),
    });

    renderWithRouter(<Login />);

    fireEvent.change(screen.getByPlaceholderText('Username (demo)'), { target: { value: 'demo' } });
    fireEvent.change(screen.getByPlaceholderText('Password (password)'), { target: { value: 'password' } });
    fireEvent.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/login', expect.any(Object));
    });
  });

  it('handles login failure', async () => {
    // Mock API failure
    (global.fetch as any).mockResolvedValueOnce({
      ok: false,
    });
    
    // Mock alert
    const alertMock = vi.spyOn(window, 'alert').mockImplementation(() => {});

    renderWithRouter(<Login />);

    fireEvent.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(alertMock).toHaveBeenCalledWith('Login failed');
    });
  });
});
