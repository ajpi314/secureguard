import React, { useContext, useRef } from 'react';
import { ThemeContext } from '../../contexts/ThemeContext';

export const Card = ({ children, className = "" }: any) => {
    const { theme } = useContext(ThemeContext);
    const cardRef = useRef<HTMLDivElement>(null);

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        cardRef.current.style.setProperty('--mouse-x-rel', `${e.clientX - rect.left}px`);
        cardRef.current.style.setProperty('--mouse-y-rel', `${e.clientY - rect.top}px`);
    };

    return (
        <div ref={cardRef} onMouseMove={handleMouseMove} className={`interactive-card rounded-xl border shadow-sm transition-all duration-300 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'} ${className}`}>
            {children}
        </div>
    );
};
