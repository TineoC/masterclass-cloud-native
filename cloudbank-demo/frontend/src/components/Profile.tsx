import React from 'react';
import { Activity } from './Activity';

export const Profile: React.FC = () => {
    return (
        <div className="animate-fade-in space-y-8">

            {/* Profile Header */}
            <div className="bg-white dark:bg-dark-surface rounded-2xl p-8 shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col md:flex-row items-center gap-8">
                <div className="relative">
                    <div className="w-32 h-32 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-4xl font-bold text-slate-400">
                        TC
                    </div>
                    <div className="absolute bottom-1 right-1 w-8 h-8 bg-emerald-500 rounded-full border-4 border-white dark:border-dark-surface"></div>
                </div>

                <div className="flex-1 text-center md:text-left">
                    <h1 className="text-3xl font-bold dark:text-white">Christopher Tineo</h1>
                    <p className="text-slate-500 dark:text-slate-400 text-lg">Senior Cloud Architect</p>
                    <div className="mt-4 flex flex-wrap justify-center md:justify-start gap-3">
                        <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-400 text-sm font-medium">Pro Member</span>
                        <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 text-sm font-medium">ID: 8839201</span>
                    </div>
                </div>

                <div className="flex flex-col gap-3 min-w-[200px]">
                    <button className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 dark:text-white transition-colors">
                        Edit Profile
                    </button>
                    <button className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                        Sign Out
                    </button>
                </div>
            </div>

            {/* Embed Activity History */}
            <div>
                <h3 className="text-xl font-bold mb-4 dark:text-white">Recent Attributes</h3>
                <Activity />
            </div>
        </div>
    );
};
