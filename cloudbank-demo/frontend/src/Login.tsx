import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    
    if (res.ok) {
      const data = await res.json();
      login({ id: data.user_id, username }, data.token);
      navigate('/dashboard');
    } else {
      alert('Login failed');
    }
  };

  return (
    <div style={{ background: 'white', padding: '2rem', borderRadius: '8px' }}>
      <h2>Login</h2>
      <form onSubmit={handleSubmit}>
        <input 
          placeholder="Username (demo)" 
          value={username} 
          onChange={e => setUsername(e.target.value)} 
          style={{ display: 'block', margin: '1rem 0', padding: '0.5rem', width: '100%' }}
        />
        <input 
          type="password" 
          placeholder="Password (password)" 
          value={password} 
          onChange={e => setPassword(e.target.value)} 
          style={{ display: 'block', margin: '1rem 0', padding: '0.5rem', width: '100%' }}
        />
        <button type="submit" style={{ padding: '0.5rem 1rem' }}>Login</button>
      </form>
    </div>
  );
}
