import React, { useState } from 'react';

function App() {
  const [formData, setFormData] = useState({
    from_account: 'acc_123_bob',
    to_account: 'acc_456_alice',
    amount: 50.00,
    currency: 'USD'
  });
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    
    try {
      // In K8s, this request goes to the Ingress/Gateway, which routes /api/v1/transfers to the service
      const res = await fetch('/api/v1/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        setStatus('success');
        setTimeout(() => setStatus('idle'), 3000);
      } else {
        setStatus('error');
      }
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  };

  return (
    <div style={{ 
      background: 'white', padding: '2rem', borderRadius: '12px', 
      boxShadow: '0 4px 6px rgba(0,0,0,0.1)', width: '100%', maxWidth: '400px' 
    }}>
      <h1 style={{ marginTop: 0, color: '#1a73e8', textAlign: 'center' }}>CloudBank P2P</h1>
      <p style={{ textAlign: 'center', color: '#666' }}>Event-Driven Money Transfer</p>
      
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 600 }}>From Account</label>
          <input 
            type="text" 
            value={formData.from_account}
            onChange={e => setFormData({...formData, from_account: e.target.value})}
            style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd', boxSizing: 'border-box' }}
          />
        </div>
        
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 600 }}>To Account</label>
          <input 
            type="text" 
            value={formData.to_account}
            onChange={e => setFormData({...formData, to_account: e.target.value})}
            style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd', boxSizing: 'border-box' }}
          />
        </div>
        
        <div style={{ display: 'flex', gap: '1rem' }}>
          <div style={{ flex: 2 }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 600 }}>Amount</label>
            <input 
              type="number" 
              value={formData.amount}
              onChange={e => setFormData({...formData, amount: parseFloat(e.target.value)})}
              style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd', boxSizing: 'border-box' }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 600 }}>Currency</label>
            <select 
              value={formData.currency}
              onChange={e => setFormData({...formData, currency: e.target.value})}
              style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd', boxSizing: 'border-box' }}
            >
              <option>USD</option>
              <option>EUR</option>
              <option>GBP</option>
            </select>
          </div>
        </div>

        <button 
          type="submit" 
          disabled={status === 'submitting'}
          style={{ 
            background: status === 'success' ? '#34a853' : '#1a73e8', 
            color: 'white', border: 'none', padding: '0.75rem', 
            borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer',
            marginTop: '1rem', transition: 'background 0.2s'
          }}
        >
          {status === 'submitting' ? 'Processing...' : status === 'success' ? 'Transfer Queued!' : 'Send Money'}
        </button>
        
        {status === 'error' && (
          <p style={{ color: '#d93025', textAlign: 'center', margin: 0 }}>
            Request failed. Please try again.
          </p>
        )}
      </form>
    </div>
  )
}

export default App