import React, { useEffect, useState } from 'react';
import { getBalances, getAllowedCurrencies, type Balance } from '../services/api';
import { requestQueue } from '../services/queue';
import { Modal } from './Modal';

export const Dashboard: React.FC = () => {
    const [balances, setBalances] = useState<Balance[]>([]);
    const [loading, setLoading] = useState(true);

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [allowedCurrencies, setAllowedCurrencies] = useState<string[]>(['USD', 'EUR', 'DOP']);
    const [targetCurrency, setTargetCurrency] = useState('');
    const [targetType, setTargetType] = useState('savings'); // Default type
    const [isCreating, setIsCreating] = useState(false);
    const [creationError, setCreationError] = useState<string | null>(null);

    // Queue State
    const [pendingRequests, setPendingRequests] = useState(0);

    useEffect(() => {
        // Initial Data Load
        Promise.all([
            getBalances(),
            getAllowedCurrencies()
        ]).then(([balData, currData]) => {
            setBalances(balData);
            setAllowedCurrencies(currData);
            setLoading(false);
        });

        // Queue Subscription
        const unsubscribe = requestQueue.subscribe(() => {
            setPendingRequests(requestQueue.getItems().length);
        });

        // Initial queue check
        setPendingRequests(requestQueue.getItems().length);

        return () => unsubscribe();
    }, []);

    const handleOpenNewAccount = () => {
        // Default to first allowed or USD
        const defaultCurr = allowedCurrencies.includes('USD') ? 'USD' : allowedCurrencies[0];
        setTargetCurrency(defaultCurr);
        setTargetType('savings');
        setCreationError(null);
        setIsModalOpen(true);
    };

    const handleConfirmCreate = async () => {
        setIsCreating(true);
        setCreationError(null);

        try {
            const { createAccount } = await import('../services/api');
            const result = await createAccount(targetType, targetCurrency);

            if (result.success) {
                setIsModalOpen(false);
                setLoading(true);

                // If offline, we might want to manually optimistic update here or just refetch.
                // Refetching while offline returns cached data. 
                // Since this demo relies on "optimistic" behavior deeply, let's just refetch.
                const { getBalances } = await import('../services/api');
                const data = await getBalances();
                setBalances(data);
                setLoading(false);

                if (result.offline) {
                    // Maybe show toast "Account creation queued"
                }
            } else {
                setCreationError(result.message || 'Failed to create account');
            }
        } catch (error) {
            setCreationError('An unexpected error occurred. Please try again.');
        } finally {
            setIsCreating(false);
        }
    };

    // Disable Modal State
    const [isDisableModalOpen, setIsDisableModalOpen] = useState(false);
    const [accountToToggle, setAccountToToggle] = useState<{ id: string; active: boolean } | null>(null);

    const handleRequestToggle = (id: string, active: boolean, e: React.MouseEvent) => {
        e.stopPropagation();
        setAccountToToggle({ id, active });
        setIsDisableModalOpen(true);
    };

    const handleConfirmToggle = async () => {
        if (!accountToToggle) return;

        setLoading(true);
        try {
            const { toggleAccountStatus, getBalances } = await import('../services/api');
            await toggleAccountStatus(accountToToggle.id, !accountToToggle.active);
            const data = await getBalances();
            setBalances(data);
            setIsDisableModalOpen(false);
            setAccountToToggle(null);
        } catch (error) {
            alert('Failed to update status');
        } finally {
            setLoading(false);
        }
    };

    // Filters
    const [showDisabled, setShowDisabled] = useState(false);
    const [filterCurrency, setFilterCurrency] = useState('All');
    const [filterType, setFilterType] = useState('All');

    // Filter Logic
    const filteredBalances = balances.filter(b => {
        if (!showDisabled && !b.active) return false;
        if (filterCurrency !== 'All' && b.currency !== filterCurrency) return false;
        if (filterType !== 'All' && b.type !== filterType) return false;
        return true;
    });

    // Unique types for filter dropdown
    const availableTypes = Array.from(new Set(balances.map(b => b.type || 'savings')));

    if (loading) {
        return <div className="p-8 text-center text-gray-500 animate-pulse">Loading balances...</div>;
    }

    return (
        <div className="animate-fade-in relative">
            {pendingRequests > 0 && (
                <div className="bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 px-4 py-2 rounded-lg mb-6 flex items-center gap-2 animate-pulse">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm font-medium">Offline Mode: {pendingRequests} request{pendingRequests > 1 ? 's' : ''} queued for sync.</span>
                </div>
            )}

            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <h2 className="text-2xl font-bold dark:text-white">Account Overview</h2>

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-3">
                    {/* Show Disabled Toggle */}
                    <label className="flex items-center gap-2 cursor-pointer bg-white dark:bg-dark-surface px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                        <input
                            type="checkbox"
                            checked={showDisabled}
                            onChange={e => setShowDisabled(e.target.checked)}
                            className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 border-gray-300"
                        />
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Show Disabled</span>
                    </label>

                    {/* Currency Filter */}
                    <select
                        value={filterCurrency}
                        onChange={e => setFilterCurrency(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-dark-surface text-sm text-gray-700 dark:text-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                        <option value="All">All Currencies</option>
                        {allowedCurrencies.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>

                    {/* Type Filter */}
                    <select
                        value={filterType}
                        onChange={e => setFilterType(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-dark-surface text-sm text-gray-700 dark:text-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                        <option value="All">All Types</option>
                        {availableTypes.map(t => <option key={t} value={t}>{t?.charAt(0).toUpperCase() + t?.slice(1)}</option>)}
                    </select>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredBalances.map((bal, index) => (
                    <div
                        key={bal.id}
                        style={{ animationDelay: `${index * 75}ms` }}
                        className={`bg-white dark:bg-dark-surface p-6 rounded-2xl shadow-sm border ${!bal.active ? 'border-red-200 dark:border-red-900 opacity-75' : 'border-gray-100 dark:border-gray-800'} hover:shadow-md transition-shadow relative overflow-hidden group animate-fade-in-up opacity-0`}
                    >
                        <div className={`absolute top-0 left-0 w-1.5 h-full ${!bal.active ? 'bg-gray-400' : 'bg-gradient-to-b from-indigo-500 to-purple-600'}`}></div>

                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <span className="block text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">{bal.currency}</span>
                                <span className="block text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                                    {(bal.type || 'Savings').toUpperCase()}
                                </span>
                            </div>
                            <span className={`text-xs font-bold px-2 py-1 rounded-full ${bal.active ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400' : 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400'}`}>
                                {bal.active ? 'ACTIVE' : 'DISABLED'}
                            </span>
                        </div>

                        <div className="text-3xl font-bold text-gray-900 dark:text-white mb-4 tracking-tight">
                            {bal.symbol}{bal.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>

                        <div className="flex items-center justify-between text-gray-400 text-sm">
                            <div className="flex flex-col gap-1">
                                {bal.iban ? (
                                    <div className="font-mono text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded select-all">
                                        {bal.iban}
                                    </div>
                                ) : (
                                    <span className="text-xs">No IBAN</span>
                                )}
                            </div>
                            <button
                                onClick={(e) => handleRequestToggle(bal.id, bal.active, e)}
                                className={`text-xs px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 ${bal.active ? 'text-red-500' : 'text-emerald-500'}`}
                            >
                                {bal.active ? 'Disable' : 'Enable'}
                            </button>
                        </div>
                    </div>
                ))}

                {/* New Account Button */}
                <button
                    onClick={handleOpenNewAccount}
                    className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 text-gray-400 hover:border-indigo-500 hover:text-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10 transition-all cursor-pointer group h-full min-h-[160px]"
                >
                    <span className="text-4xl mb-2 group-hover:scale-110 transition-transform">+</span>
                    <span className="font-medium">Open New Account</span>
                </button>
            </div>

            {/* Creation Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={() => !isCreating && setIsModalOpen(false)}
                title="Open New Account"
                footer={
                    <>
                        <button
                            onClick={() => setIsModalOpen(false)}
                            disabled={isCreating}
                            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirmCreate}
                            disabled={isCreating}
                            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {isCreating ? 'Creating...' : 'Confirm & Create'}
                        </button>
                    </>
                }
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Currency</label>
                        <select
                            value={targetCurrency}
                            onChange={(e) => setTargetCurrency(e.target.value)}
                            className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        >
                            {allowedCurrencies.map(curr => (
                                <option key={curr} value={curr}>{curr}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Account Type</label>
                        <select
                            value={targetType}
                            onChange={(e) => setTargetType(e.target.value)}
                            className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        >
                            <option value="checking">Checking Account</option>
                            <option value="savings">Savings Account</option>
                            <option value="hysa">High Yield Savings</option>
                        </select>
                    </div>

                    <div className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-lg border border-indigo-100 dark:border-indigo-800">
                        <h4 className="font-medium text-indigo-900 dark:text-indigo-300 text-sm mb-1">Account Terms</h4>
                        <ul className="text-xs text-indigo-700 dark:text-indigo-400 space-y-1">
                            <li>• No monthly maintenance fees</li>
                            <li>• Competitive interest rates aligned with market</li>
                            <li>• Instant transfers between your accounts</li>
                        </ul>
                    </div>
                    {creationError && (
                        <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-lg border border-red-100 dark:border-red-800">
                            {creationError}
                        </div>
                    )}
                </div>
            </Modal>

            {/* Disable Confirmation Modal */}
            <Modal
                isOpen={isDisableModalOpen}
                onClose={() => setIsDisableModalOpen(false)}
                title={accountToToggle?.active ? "Disable Account" : "Enable Account"}
                footer={
                    <>
                        <button
                            onClick={() => setIsDisableModalOpen(false)}
                            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirmToggle}
                            className={`px-4 py-2 text-sm font-medium text-white rounded-lg shadow-sm transition-colors ${accountToToggle?.active ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
                        >
                            {accountToToggle?.active ? 'Yes, Disable' : 'Yes, Enable'}
                        </button>
                    </>
                }
            >
                <p className="text-sm text-gray-600 dark:text-gray-300">
                    Are you sure you want to <strong>{accountToToggle?.active ? 'disable' : 'enable'}</strong> this account?
                    {accountToToggle?.active && (
                        <span className="block mt-2 text-red-500 text-xs">
                            Disabling this account will prevent any outgoing transfers or payments. Incoming transfers may still be processed but not accessible until re-enabled.
                        </span>
                    )}
                </p>
            </Modal>
        </div>
    );
};
