import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

export default function Dashboard() {
  const { token, logout } = useAuth();
  const userId = localStorage.getItem('user_id');
  const [accounts, setAccounts] = useState<any[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<any[]>([]);
  
  // Forms
  const [selectedFrom, setSelectedFrom] = useState('');
  const [selectedTo, setSelectedTo] = useState('');
  const [amount, setAmount] = useState(0);
  
  // New Data Forms
  const [newAccType, setNewAccType] = useState('checking');
  const [newAccCurrency, setNewAccCurrency] = useState('USD');
  const [newBenName, setNewBenName] = useState('');
  const [newBenAcc, setNewBenAcc] = useState('');
  const [newBenCurr, setNewBenCurr] = useState('USD');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const accRes = await fetch(`/api/v1/accounts?user_id=${userId}`);
    const benRes = await fetch(`/api/v1/beneficiaries?user_id=${userId}`);
    if (accRes.ok) setAccounts(await accRes.json());
    if (benRes.ok) setBeneficiaries(await benRes.json());
  };

  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch(`/api/v1/accounts?user_id=${userId}`, {
      method: 'POST',
      body: JSON.stringify({ type: newAccType, currency: newAccCurrency, balance: 1000 }),
      headers: { 'Content-Type': 'application/json' }
    });
    fetchData();
  };

  const createBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch(`/api/v1/beneficiaries?user_id=${userId}`, {
      method: 'POST',
      body: JSON.stringify({ name: newBenName, account_number: newBenAcc, currency: newBenCurr }),
      headers: { 'Content-Type': 'application/json' }
    });
    fetchData();
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Logic: Find objects
    const fromAcc = accounts.find(a => a.id === selectedFrom);
    const toBen = beneficiaries.find(b => b.account_number === selectedTo); // selectedTo is actually ben account number for simplicity

    // Same Currency Check
    if (fromAcc && toBen && fromAcc.currency !== toBen.currency) {
      alert(`Error: Currency mismatch! From: ${fromAcc.currency}, To: ${toBen.currency}`);
      return;
    }

    const res = await fetch('/api/v1/transfers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from_account: selectedFrom,
        to_account: selectedTo,
        amount: amount,
        currency: fromAcc?.currency || 'USD'
      })
    });

    if (res.ok) alert("Transfer Queued!");
    else alert("Transfer Failed");
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button onClick={logout}>Logout</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Account List & Creation */}
        <div style={{ background: 'white', padding: '20px', borderRadius: '8px' }}>
          <h3 id="accounts-header">My Accounts</h3>
          <ul aria-labelledby="accounts-header">
            {accounts.map(a => (
              <li key={a.id}>{a.type} ({a.currency}): ${a.balance}</li>
            ))}
          </ul>
          <h4>Open New Account</h4>
          <form onSubmit={createAccount}>
            <select value={newAccType} onChange={e => setNewAccType(e.target.value)}>
              <option value="checking">Checking</option>
              <option value="savings">Savings</option>
            </select>
            <select value={newAccCurrency} onChange={e => setNewAccCurrency(e.target.value)}>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
            <button type="submit">Create</button>
          </form>
        </div>

        {/* Beneficiaries & Creation */}
        <div style={{ background: 'white', padding: '20px', borderRadius: '8px' }}>
          <h3>Beneficiaries</h3>
          <ul>
            {beneficiaries.map(b => (
              <li key={b.id}>{b.name} ({b.currency})</li>
            ))}
          </ul>
          <h4>Add Beneficiary</h4>
          <form onSubmit={createBeneficiary}>
            <input placeholder="Name" value={newBenName} onChange={e => setNewBenName(e.target.value)} />
            <input placeholder="Acc Num" value={newBenAcc} onChange={e => setNewBenAcc(e.target.value)} />
            <select value={newBenCurr} onChange={e => setNewBenCurr(e.target.value)}>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
            <button type="submit">Add</button>
          </form>
        </div>
      </div>

      {/* Transfer Form */}
      <div style={{ background: 'white', padding: '20px', marginTop: '20px', borderRadius: '8px' }}>
        <h2>Send Money</h2>
        <form onSubmit={handleTransfer}>
          <div style={{ marginBottom: '10px' }}>
            <label htmlFor="from-account">From Account: </label>
            <select id="from-account" value={selectedFrom} onChange={e => setSelectedFrom(e.target.value)}>
              <option value="">Select Account</option>
              {accounts.map(a => (
                <option key={a.id} value={a.id}>{a.type} - {a.currency} (${a.balance})</option>
              ))}
            </select>
          </div>
          
          <div style={{ marginBottom: '10px' }}>
            <label htmlFor="to-beneficiary">To Beneficiary: </label>
            <select id="to-beneficiary" value={selectedTo} onChange={e => setSelectedTo(e.target.value)}>
              <option value="">Select Beneficiary</option>
              {beneficiaries
                .filter(b => {
                   return true; 
                })
                .map(b => (
                <option key={b.id} value={b.account_number}>{b.name} ({b.currency})</option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: '10px' }}>
             <label htmlFor="amount">Amount: </label>
             <input id="amount" type="number" value={amount} onChange={e => setAmount(parseFloat(e.target.value))} />
          </div>

          <button type="submit" style={{ background: 'green', color: 'white', padding: '10px 20px', border: 'none' }}>
            Transfer
          </button>
        </form>
      </div>
    </div>
  );
}
