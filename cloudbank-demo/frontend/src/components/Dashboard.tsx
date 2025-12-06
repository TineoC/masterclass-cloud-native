import React, { useEffect, useState } from 'react';
import { getBalances, type Balance } from '../services/api';

export const Dashboard: React.FC = () => {
    const [balances, setBalances] = useState<Balance[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        getBalances().then(data => {
            setBalances(data);
            setLoading(false);
        });
    }, []);

    if (loading) {
        return <div className="p-8 text-center text-gray-500 animate-pulse">Loading balances...</div>;
    }

    return (
        <div className="animate-fade-in">
            <h2 className="text-2xl font-bold mb-6 dark:text-white">Account Overview</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {balances.map((bal) => (
                    <div key={bal.currency} className="bg-white dark:bg-dark-surface p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 hover:shadow-md transition-shadow relative overflow-hidden group">
                        <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-indigo-500 to-purple-600"></div>

                        <div className="flex justify-between items-start mb-2">
                            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{bal.currency} Account</span>
                            <span className="bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-bold px-2 py-1 rounded-full">ACTIVE</span>
                        </div>

                        <div className="text-3xl font-bold text-gray-900 dark:text-white mb-4 tracking-tight">
                            {bal.symbol}{bal.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>

                        <div className="flex items-center gap-2 text-gray-400 text-sm">
                            <div className="w-8 h-5 bg-gray-100 dark:bg-gray-700 rounded flex items-center justify-center text-[10px]">VISA</div>
                            <span>•••• 4242</span>
                        </div>
                    </div>
                ))}

                {/* Add a "New Account" placeholder card */}
                <button className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 text-gray-400 hover:border-indigo-500 hover:text-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10 transition-all cursor-pointer group h-full min-h-[160px]">
                    <span className="text-4xl mb-2 group-hover:scale-110 transition-transform">+</span>
                    <span className="font-medium">Open New Account</span>
                </button>
            </div>
        </div>
    );
};
