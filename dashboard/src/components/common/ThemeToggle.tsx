import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { Theme } from '../../types';

export const ThemeToggle = ({ theme, toggleTheme }: { theme: Theme, toggleTheme: () => void }) => (
    <button type="button" onClick={toggleTheme} aria-label="Toggle theme" className={`no-print relative w-16 h-8 rounded-full transition-all focus:outline-none shadow-lg z-[100] ${theme === 'dark' ? 'bg-slate-700 border-2 border-slate-600' : 'bg-indigo-100 border-2 border-indigo-200'}`}>
        <span className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full shadow-md flex items-center justify-center transition-transform duration-300 ${theme === 'dark' ? 'translate-x-8 bg-slate-800 text-indigo-400' : 'translate-x-0 bg-white text-amber-500'}`}>
            {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </span>
    </button>
);
