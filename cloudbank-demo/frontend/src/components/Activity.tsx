import React, { useEffect, useState } from 'react';
import { getTransactions, type Transaction } from '../services/api';

export const Activity: React.FC = () => {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 5;

    useEffect(() => {
        getTransactions().then(data => {
            setTransactions(data);
            setLoading(false);
        });
    }, []);

    const totalPages = Math.ceil(transactions.length / itemsPerPage);
    const currentData = transactions.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    if (loading) return <div className="text-center p-8 text-gray-500">Loading activity...</div>;

    return (
        <div className="animate-fade-in">
            <h2 className="text-2xl font-bold mb-6 dark:text-white">Detailed Activity</h2>

            <div className="bg-white dark:bg-dark-surface rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800 text-gray-500 dark:text-gray-400 text-sm">
                                <th className="p-4 font-medium">Date</th>
                                <th className="p-4 font-medium">Description</th>
                                <th className="p-4 font-medium">Status</th>
                                <th className="p-4 font-medium text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                            {currentData.map((tx) => (
                                <tr key={tx.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                    <td className="p-4 text-sm text-gray-600 dark:text-gray-400">{tx.date}</td>
                                    <td className="p-4 font-medium dark:text-gray-200">{tx.description}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${(tx.status || 'completed') === 'completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                                            }`}>
                                            {tx.status || 'completed'}
                                        </span>
                                    </td>
                                    <td className={`p-4 text-right font-bold ${tx.type === 'credit' ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-white'}`}>
                                        {tx.type === 'credit' ? '+' : '-'}{Math.abs(tx.amount).toFixed(2)} {tx.currency}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex justify-between items-center">
                        <span className="text-sm text-gray-500">Page {currentPage} of {totalPages}</span>
                        <div className="flex gap-2">
                            <button
                                disabled={currentPage === 1}
                                onClick={() => setCurrentPage(c => Math.max(1, c - 1))}
                                className="px-3 py-1 rounded border border-gray-200 dark:border-gray-700 text-sm disabled:opacity-50 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                            >
                                Previous
                            </button>
                            <button
                                disabled={currentPage === totalPages}
                                onClick={() => setCurrentPage(c => Math.min(totalPages, c + 1))}
                                className="px-3 py-1 rounded border border-gray-200 dark:border-gray-700 text-sm disabled:opacity-50 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
