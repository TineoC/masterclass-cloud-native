import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

interface LayoutProps {
    children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isDarkMode, setIsDarkMode] = useState(false);

    const navigate = useNavigate();
    const location = useLocation();

    // Initialize theme
    useEffect(() => {
        if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            setIsDarkMode(true);
            document.documentElement.classList.add('dark');
        }
    }, []);

    const toggleTheme = () => {
        setIsDarkMode(!isDarkMode);
        document.documentElement.classList.toggle('dark');
    };

    const menuItems = [
        { id: '/', label: 'Overview', icon: '📊' },
        { id: '/transfer', label: 'Send Money', icon: '💸' },
        { id: '/activity', label: 'Transactions', icon: '📝' },
    ];

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-gray-100 flex transition-colors duration-200">

            {/* Mobile Header */}
            <div className="lg:hidden fixed top-0 w-full bg-indigo-600 dark:bg-indigo-900 text-white p-4 flex justify-between items-center z-50 shadow-md">
                <div className="flex items-center gap-3">
                    <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-2xl focus:outline-none">
                        ☰
                    </button>
                    <div className="font-bold text-xl tracking-tight">CloudBank</div>
                </div>
                <div className="flex items-center gap-4">
                    <button onClick={toggleTheme} className="text-lg opacity-80 hover:opacity-100">
                        {isDarkMode ? '☀️' : '🌙'}
                    </button>
                    <div
                        onClick={() => navigate('/profile')}
                        className="w-8 h-8 rounded-full bg-indigo-400 border-2 border-white cursor-pointer"
                    ></div>
                </div>
            </div>

            {/* Sidebar Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside className={`
        fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-900 dark:bg-dark-surface text-white transform transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
                <div className="p-6 flex items-center gap-3 mb-6">
                    <img src="/logo.png" alt="CloudBank" className="w-8 h-8" />
                    <h1 className="text-xl font-bold tracking-tight">CloudBank</h1>
                </div>

                <nav className="px-4 space-y-2">
                    {menuItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => {
                                navigate(item.id);
                                setIsSidebarOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors
                ${location.pathname === item.id
                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                                }
              `}
                        >
                            <span>{item.icon}</span>
                            {item.label}
                        </button>
                    ))}
                </nav>

                <div className="absolute bottom-0 w-full p-4 border-t border-white/10 bg-slate-900/50">
                    <div className="flex items-center justify-between mb-4 px-2">
                        <span className="text-xs text-slate-500 uppercase font-bold">Theme</span>
                        <button onClick={toggleTheme} className="text-lg opacity-80 hover:opacity-100">
                            {isDarkMode ? '☀️' : '🌙'}
                        </button>
                    </div>
                    <div
                        onClick={() => {
                            navigate('/profile');
                            setIsSidebarOpen(false);
                        }}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 cursor-pointer transition-colors"
                    >
                        <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-sm font-bold">TC</div>
                        <div>
                            <div className="text-sm font-semibold">TineoC</div>
                            <div className="text-xs text-slate-400">View Profile</div>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 p-4 lg:p-8 pt-20 lg:pt-8 overflow-y-auto">
                <div className="max-w-7xl mx-auto">
                    {children}
                </div>
            </main>
        </div>
    );
};
