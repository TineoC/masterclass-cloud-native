import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

interface UserInfo {
    email: string;
    picture?: string;
}

interface LayoutProps {
    children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState<boolean | 'profile'>(false);
    const [isDarkMode, setIsDarkMode] = useState(false);

    const [user, setUser] = useState<UserInfo | null>(null);

    const navigate = useNavigate();
    const location = useLocation();

    // Initialize theme
    useEffect(() => {
        if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            setIsDarkMode(true);
            document.documentElement.classList.add('dark');
        }

        // Fetch user info for profile
        fetch('/oauth2/userinfo')
            .then(res => {
                if (!res.ok) throw new Error(`UserInfo request failed: ${res.status}`);
                return res.json();
            })
            .then(data => {
                setUser(data);
            })
            .catch(err => console.error('Failed to fetch user info:', err));


    }, []);

    const profileMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
                if (isSidebarOpen === 'profile') {
                    setIsSidebarOpen(false);
                }
            }
        };

        if (isSidebarOpen === 'profile') {
            document.addEventListener('mousedown', handleClickOutside);
        } else {
            document.removeEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isSidebarOpen]);

    const toggleTheme = () => {
        const newDarkMode = !isDarkMode;
        setIsDarkMode(newDarkMode);
        if (newDarkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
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
                    <button onClick={() => setIsSidebarOpen(true)} className="text-2xl focus:outline-none">
                        ☰
                    </button>
                    <div className="font-bold text-xl tracking-tight">CloudBank</div>
                </div>
                <div className="flex items-center gap-4 relative">
                    <button onClick={toggleTheme} className="text-lg opacity-80 hover:opacity-100">
                        {isDarkMode ? '☀️' : '🌙'}
                    </button>
                    <div
                        onClick={() => setIsSidebarOpen(prev => prev === 'profile' ? false : 'profile')}
                        className="w-8 h-8 rounded-full bg-indigo-400 border-2 border-white cursor-pointer flex items-center justify-center text-xs font-bold"
                    >
                        {user?.email ? user.email.substring(0, 2).toUpperCase() : 'TC'}
                    </div>

                    {/* Mobile Profile Dropdown */}
                    {isSidebarOpen === 'profile' && (
                        <div ref={profileMenuRef} className="absolute top-12 right-0 w-48 bg-white dark:bg-slate-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 py-1 text-gray-800 dark:text-gray-200 animate-fade-in">
                            <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700">
                                <p className="text-sm font-semibold truncate">{user?.email}</p>
                            </div>
                            <button
                                onClick={() => { navigate('/profile'); setIsSidebarOpen(false); }}
                                className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-slate-700"
                            >
                                View Profile
                            </button>
                            <button
                                onClick={() => window.location.href = '/oauth2/sign_out'}
                                className="w-full text-left px-4 py-2 text-sm hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400"
                            >
                                Logout
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Sidebar Overlay */}
            {isSidebarOpen === true && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside className={`
        fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-900 dark:bg-dark-surface text-white transform transition-transform duration-300 ease-in-out
        ${isSidebarOpen === true ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>

                <div className="p-6 flex items-center gap-3 mb-6">
                    <h1 className="text-2xl font-bold tracking-tight">CloudBank</h1>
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
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 cursor-pointer transition-colors mb-2"
                    >
                        <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-sm font-bold">
                            {user?.email ? user.email.substring(0, 2).toUpperCase() : 'TC'}
                        </div>
                        <div className="overflow-hidden">
                            <div className="text-sm font-semibold truncate max-w-[140px]">{user?.email ? user.email.split('@')[0] : 'TineoC'}</div>

                            <div className="text-xs text-slate-400">View Profile</div>
                        </div>
                    </div>
                    <button
                        onClick={() => window.location.href = '/oauth2/sign_out'}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-600/10 text-red-400 hover:bg-red-600/20 hover:text-red-300 transition-colors text-sm font-medium"
                    >
                        <span>🚪</span>
                        Logout
                    </button>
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
