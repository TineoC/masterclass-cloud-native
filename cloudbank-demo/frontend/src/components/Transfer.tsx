import React, { useState, useEffect } from 'react';
import { sendTransfer, getBeneficiaries, addBeneficiary, toggleBeneficiary, type Beneficiary } from '../services/api';

const COUNTRIES = [
    { code: 'DO', name: 'Dominican Republic', flag: '🇩🇴', currency: 'DOP' },
    { code: 'US', name: 'United States', flag: '🇺🇸', currency: 'USD' },
    { code: 'EU', name: 'Europe', flag: '🇪🇺', currency: 'EUR' },
];

const DO_BANKS = [
    { code: 'BAGR', name: 'Banreservas' },
    { code: 'BPOP', name: 'Banco Popular' },
    { code: 'BHD', name: 'Banco BHD' },
    { code: 'BSCR', name: 'Scotiabank' },
];

export const Transfer: React.FC = () => {
    const [formData, setFormData] = useState({
        to_account: '', // This will now hold the Account ID
        amount: '',
        currency: 'USD',
        note: ''
    });
    const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
    const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const [msg, setMsg] = useState('');

    // Add Beneficiary Modal State
    const [isAddingBen, setIsAddingBen] = useState(false);
    const [benCountry, setBenCountry] = useState(COUNTRIES[0].code);
    const [benBank, setBenBank] = useState(DO_BANKS[0].code);
    const [benAccountNumber, setBenAccountNumber] = useState('');
    const [newBen, setNewBen] = useState({ name: '', account_id: '', currency: 'DOP' });
    const [addBenStatus, setAddBenStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const [addBenMsg, setAddBenMsg] = useState('');
    // const [disabledBens, setDisabledBens] = useState<Set<string>>(new Set()); // Moving to backend status

    useEffect(() => {
        getBeneficiaries().then(setBeneficiaries);
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.to_account || !formData.amount) return;

        setStatus('submitting');

        // Check if user has updated logic for "real" beneficiary object or just passing ID
        // We pass the account ID string directly
        const res = await sendTransfer('my_main_acc', formData.to_account, parseFloat(formData.amount), formData.currency);

        if (res.success) {
            setStatus('success');
            setMsg(res.message || '');
            setTimeout(() => {
                setStatus('idle');
                setFormData({ ...formData, amount: '', note: '' }); // Keep beneficiary selected
            }, 3000);
        } else {
            setStatus('error');
            setMsg(res.message || 'Transfer failed');
        }
    };

    const handleAddBeneficiary = async (e: React.FormEvent) => {
        e.preventDefault();
        setAddBenStatus('submitting');

        // Construct Account ID / IBAN based on Country
        let finalAccountId = '';
        if (benCountry === 'DO') {
            // IBAN: DO + 28 + BANK + ACCOUNT (20 chars)
            // User input 20 chars account
            if (benAccountNumber.length !== 20) {
                setAddBenStatus('error');
                setAddBenMsg('Dominican account number must be exactly 20 digits.');
                return;
            }
            finalAccountId = `DO28${benBank}${benAccountNumber}`;
        } else {
            finalAccountId = benAccountNumber; // Use raw input for others for now
        }

        const res = await addBeneficiary(newBen.name, finalAccountId, newBen.currency);

        if (res.success) {
            setAddBenStatus('success');
            setAddBenMsg(res.message);
            if (res.beneficiary) {
                setBeneficiaries([...beneficiaries, res.beneficiary]);
                // Auto select the new one if currency matches
                if (formData.currency === res.beneficiary.currency) {
                    setFormData({ ...formData, to_account: res.beneficiary.account_number });
                }
            }
            setTimeout(() => {
                setIsAddingBen(false);
                setNewBen({ name: '', account_id: '', currency: 'DOP' });
                setBenAccountNumber('');
                setAddBenStatus('idle');
            }, 1500);
        } else {
            setAddBenStatus('error');
            setAddBenMsg(res.message);
        }
    };

    const toggleBenStatus = async (ben: Beneficiary) => {
        // Optimistic update or refresh
        await toggleBeneficiary(ben.id, !ben.active);
        getBeneficiaries().then(setBeneficiaries); // Refresh list
    };

    const filteredBeneficiaries = beneficiaries.filter(b => b.currency === formData.currency && b.active);

    return (
        <div className="animate-fade-in max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold mb-6 text-center dark:text-white">Send Money</h2>

            {!isAddingBen ? (
                <div className="bg-white dark:bg-dark-surface p-8 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800">
                    <form onSubmit={handleSubmit} className="space-y-6">

                        {/* Currency Selection First to filter Beneficiaries */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Currency</label>
                            <select
                                value={formData.currency}
                                onChange={e => {
                                    setFormData({ ...formData, currency: e.target.value, to_account: '' });
                                }}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer"
                            >
                                <option>USD</option>
                                <option>EUR</option>
                                <option>DOP</option>
                            </select>
                        </div>

                        <div>
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <label htmlFor="recipient-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Recipient</label>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                // Toggle view? For now just simple Modal trigger
                                                setIsAddingBen(true);
                                            }}
                                            className="text-sm text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
                                        >
                                            + Manage Beneficiaries
                                        </button>
                                    </div>
                                </div>

                                <select
                                    id="recipient-select"
                                    value={formData.to_account}
                                    onChange={e => setFormData({ ...formData, to_account: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer"
                                >
                                    <option value="">Select a beneficiary...</option>
                                    {filteredBeneficiaries.map(ben => (
                                        <option key={ben.id} value={ben.account_number}>
                                            {ben.name} ({ben.account_number})
                                        </option>
                                    ))}
                                </select>
                                {filteredBeneficiaries.length === 0 && (
                                    <div className="text-xs text-amber-600 mt-1">
                                        No active beneficiaries for {formData.currency}.
                                    </div>
                                )}

                                {/* Quick Toggle List for Demo */}
                                {beneficiaries.filter(b => b.currency === formData.currency).length > 0 && (
                                    <div className="mt-2 space-y-1">
                                        <p className="text-xs text-gray-400">Manage Status:</p>
                                        {beneficiaries.filter(b => b.currency === formData.currency).map(ben => (
                                            <div key={ben.id} className="flex items-center justify-between text-xs bg-gray-50 dark:bg-gray-800 p-2 rounded">
                                                <span className={!ben.active ? 'opacity-50 line-through' : ''}>{ben.name}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleBenStatus(ben)}
                                                    className={`px-2 py-0.5 rounded ${ben.active ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}
                                                >
                                                    {ben.active ? 'Disable' : 'Enable'}
                                                </button>
                                            </div>
                                        ))}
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
                            className="w-full btn-primary py-3.5 text-lg shadow-indigo-500/20"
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
            ) : (
                /* ADD BENEFICIARY FORM */
                <div className="bg-white dark:bg-dark-surface p-8 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 animate-fade-in relative">
                    <button
                        onClick={() => setIsAddingBen(false)}
                        className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                        ✕
                    </button>
                    <h3 className="text-xl font-bold mb-4 dark:text-white">Add New Beneficiary</h3>
                    <form onSubmit={handleAddBeneficiary} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
                            <input
                                required
                                type="text"
                                value={newBen.name}
                                onChange={e => setNewBen({ ...newBen, name: e.target.value })}
                                className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Country</label>
                            <div className="grid grid-cols-3 gap-2">
                                {COUNTRIES.map(c => (
                                    <button
                                        key={c.code}
                                        type="button"
                                        onClick={() => {
                                            setBenCountry(c.code);
                                            setNewBen({ ...newBen, currency: c.currency });
                                        }}
                                        className={`p-2 rounded-lg border text-center transition-all ${benCountry === c.code ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400' : 'border-gray-200 dark:border-gray-700 opacity-60'}`}
                                    >
                                        <div className="text-xl mb-1">{c.flag}</div>
                                        <div className="text-xs font-bold">{c.code}</div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {benCountry === 'DO' && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bank</label>
                                <select
                                    value={benBank}
                                    onChange={e => setBenBank(e.target.value)}
                                    className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                >
                                    {DO_BANKS.map(b => (
                                        <option key={b.code} value={b.code}>{b.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {benCountry === 'DO' ? 'Account Number (20 digits)' : 'IBAN / Account ID'}
                            </label>
                            <div className="relative">
                                {benCountry === 'DO' && (
                                    <div className="absolute left-0 top-0 bottom-0 flex items-center pl-3 pr-2 bg-gray-100 dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 rounded-l-lg text-xs text-gray-500 font-mono">
                                        DO28 {benBank}
                                    </div>
                                )}
                                <input
                                    required
                                    type="text"
                                    placeholder={benCountry === 'DO' ? '00000001234567890123' : 'Enter full ID...'}
                                    value={benAccountNumber}
                                    maxLength={benCountry === 'DO' ? 20 : 34}
                                    onChange={e => {
                                        const val = e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
                                        setBenAccountNumber(val);
                                    }}
                                    className={`w-full py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none font-mono text-sm ${benCountry === 'DO' ? 'pl-[110px] pr-4' : 'px-4'}`}
                                />
                            </div>
                            {benCountry === 'DO' && (
                                <p className="text-xs text-gray-500 mt-1">
                                    We will automatically format this to IBAN.
                                </p>
                            )}
                        </div>

                        {addBenStatus === 'error' && (
                            <div className="p-3 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 rounded-lg text-sm">
                                {addBenMsg}
                            </div>
                        )}

                        {addBenStatus === 'success' && (
                            <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg text-sm">
                                {addBenMsg}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={addBenStatus === 'submitting'}
                            className="w-full btn-primary py-2 mt-2"
                        >
                            {addBenStatus === 'submitting' ? 'Validating...' : 'Save Beneficiary'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};