import React, { useState, useEffect } from 'react';
import { sendTransfer, getBalances, getPublicAccounts, type Balance } from '../services/api';

export const Transfer: React.FC = () => {
    const [formData, setFormData] = useState({
        from_account: '',
        to_account: '',
        amount: '',
        currency: '',
        note: ''
    });
    const [accounts, setAccounts] = useState<Balance[]>([]);
    const [publicAccounts, setPublicAccounts] = useState<Balance[]>([]);
    const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const [msg, setMsg] = useState('');

    useEffect(() => {
        getBalances().then(accs => {
            setAccounts(accs);
            // Default select first active account
            const firstActive = accs.find(a => a.active);
            if (firstActive) {
                setFormData(prev => ({
                    ...prev,
                    from_account: firstActive.iban || firstActive.id, // Prefer IBAN if available
                    currency: firstActive.currency
                }));
            }
        });
    }, []);

    // Fetch public accounts when currency changes (which happens when from_account changes)
    useEffect(() => {
        if (formData.currency) {
            getPublicAccounts(formData.currency, 'user-123') // Hardcoded current user for demo
                .then(setPublicAccounts);
        }
    }, [formData.currency]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.from_account || !formData.to_account || !formData.amount) return;

        if (formData.from_account === formData.to_account) {
            setStatus('error');
            setMsg('Cannot transfer to the same account');
            return;
        }

        setStatus('submitting');

        const res = await sendTransfer(formData.from_account, formData.to_account, parseFloat(formData.amount), formData.currency);

        if (res.success) {
            setStatus('success');
            setMsg(res.message || 'Transfer successful');

            // Optimistic Update: Immediately deduct from local state
            setAccounts(prevAccs => prevAccs.map(acc => {
                if ((acc.iban === formData.from_account) || (acc.id === formData.from_account)) {
                    return { ...acc, amount: acc.amount - parseFloat(formData.amount) };
                }
                return acc;
            }));

            // Refresh balances to show updated amount (verification)
            setTimeout(() => {
                getBalances().then(setAccounts);
            }, 1000); // Small delay to allow async processor to finish

            setTimeout(() => {
                setStatus('idle');
                setFormData(prev => ({ ...prev, amount: '', note: '' })); // Keep accounts selected
            }, 3000);
        } else {
            setStatus('error');
            setMsg(res.message || 'Transfer failed');
        }
    };

    return (
        <div className="animate-fade-in max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold mb-6 text-center dark:text-white">Send Money</h2>

            <div className="bg-white dark:bg-dark-surface p-8 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800">
                <form onSubmit={handleSubmit} className="space-y-6">

                    {/* From Account Selection */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">From Account</label>
                        <select
                            value={formData.from_account}
                            onChange={e => {
                                const selectedAcc = accounts.find(a => (a.iban || a.id) === e.target.value);
                                if (selectedAcc) {
                                    setFormData({
                                        ...formData,
                                        from_account: e.target.value,
                                        currency: selectedAcc.currency,
                                        to_account: '' // Reset recipient on currency change
                                    });
                                }
                            }}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer"
                        >
                            <option value="" disabled>Select an account</option>
                            {accounts.filter(a => a.active).map(acc => (
                                <option key={acc.id} value={acc.iban || acc.id}>
                                    {(acc.type || 'account').toUpperCase()} - {acc.currency} ({acc.iban || '...' + acc.id.slice(-4)})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <label htmlFor="recipient-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Recipient</label>
                            </div>

                            <select
                                id="recipient-select"
                                value={formData.to_account}
                                onChange={e => setFormData({ ...formData, to_account: e.target.value })}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer"
                                disabled={!formData.from_account}
                            >
                                <option value="">Select a recipient...</option>
                                {publicAccounts.map(acc => (
                                    <option key={acc.id} value={acc.iban || acc.id}>
                                        {acc.owner_name} - {(acc.type || 'account').toUpperCase()} [{acc.currency}] ({acc.iban || '...' + acc.id.slice(-4)})
                                    </option>
                                ))}
                            </select>
                            {!formData.from_account && (
                                <div className="text-xs text-gray-400 mt-1">
                                    Please select a source account first.
                                </div>
                            )}
                            {formData.from_account && publicAccounts.length === 0 && (
                                <div className="text-xs text-amber-600 mt-1">
                                    No other accounts found for {formData.currency}.
                                </div>
                            )}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Amount</label>
                        <div className="relative">
                            <span className="absolute left-4 top-3.5 text-gray-400">$</span>
                            <input
                                type="number"
                                placeholder="0.00"
                                value={formData.amount}
                                onChange={e => setFormData({ ...formData, amount: e.target.value })}
                                className="w-full pl-8 pr-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-shadow outline-none font-mono"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Note (Optional)</label>
                        <input
                            type="text"
                            placeholder="What's this for?"
                            value={formData.note}
                            onChange={e => setFormData({ ...formData, note: e.target.value })}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-shadow outline-none"
                        />
                    </div>

                    <button
                        type="submit"
                        className={`w-full py-3.5 text-lg font-bold rounded-xl shadow-lg transition-all transform active:scale-[0.98] ${status === 'submitting'
                            ? 'bg-gray-400 cursor-not-allowed'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/25'
                            }`}
                        disabled={status === 'submitting' || !formData.to_account}
                    >
                        {status === 'submitting' ? 'Processing Transfer...' : 'Confirm Transfer'}
                    </button>

                    {status === 'success' && (
                        <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl text-center font-medium border border-emerald-100 dark:border-emerald-500/20">
                            ✓ {msg}
                        </div>
                    )}

                    {status === 'error' && (
                        <div className="p-4 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 rounded-xl text-center font-medium border border-red-100 dark:border-red-500/20">
                            ⚠ {msg}
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
};