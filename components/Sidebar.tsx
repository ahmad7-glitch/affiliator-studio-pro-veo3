
import React from 'react';
import { MENU_ITEMS } from '../constants';
import type { AppName } from '../types';
import { XMarkIcon } from './icons';

interface SidebarProps {
    activeApp: AppName;
    setActiveApp: (appName: AppName) => void;
    isOpen?: boolean;
    onClose?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeApp, setActiveApp, isOpen = true, onClose }) => {
    // Filter out "Segera Hadir" items
    const availableItems = MENU_ITEMS.filter(item => item.group !== 'Segera Hadir');

    return (
        <>
            {/* Mobile Backdrop */}
            <div 
                className={`fixed inset-0 bg-black/80 backdrop-blur-md z-40 transition-opacity duration-500 md:hidden ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                onClick={onClose}
            ></div>

            {/* Sidebar Container */}
            <aside 
                className={`fixed md:relative inset-y-0 left-0 z-50 w-72 md:w-[260px] flex flex-col border-r border-atelier-border bg-verde-900/95 backdrop-blur-2xl transition-transform duration-500 cubic-bezier(0.16, 1, 0.3, 1) shadow-2xl
                    ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
                `}
            >
                {/* Brand Area */}
                <div className="h-24 flex items-center px-8 border-b border-atelier-border">
                    <div className="flex items-center gap-3 group cursor-default">
                        <div className="w-8 h-8 bg-gradient-to-br from-verde-500 to-teal-600 rounded-sm rotate-45 flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.3)]">
                            <span className="text-verde-950 font-display font-bold text-xs -rotate-45">A</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-lg font-display font-bold tracking-tight text-white leading-none">Affiliate</span>
                            <span className="text-[9px] uppercase tracking-[0.2em] text-verde-500 font-medium mt-1">Studio Pro</span>
                        </div>
                    </div>
                    {/* Mobile Close */}
                    <button 
                        onClick={onClose}
                        className="ml-auto p-2 text-gray-500 hover:text-white md:hidden"
                    >
                        <XMarkIcon className="w-5 h-5" />
                    </button>
                </div>
                
                {/* Navigation */}
                <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto custom-scrollbar">
                    {availableItems.map((item, index) => {
                        const isActive = item.name === activeApp;
                        const Icon = item.icon;
                        const showHeader = index === 0 || item.group !== availableItems[index - 1].group;

                        return (
                            <React.Fragment key={item.name}>
                                {showHeader && item.group && (
                                    <div className="px-4 pb-2 pt-6 first:pt-0">
                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                                            {item.group}
                                        </p>
                                    </div>
                                )}
                                <button
                                    onClick={() => {
                                        setActiveApp(item.name);
                                        if (onClose) onClose();
                                    }}
                                    className={`w-full flex items-center px-4 py-3.5 rounded-lg text-xs font-medium transition-all duration-300 group relative
                                        ${isActive
                                            ? 'bg-gradient-to-r from-verde-800 to-transparent text-white'
                                            : 'text-platinum-500 hover:text-white hover:bg-white/5'
                                        }
                                    `}
                                >
                                    {isActive && (
                                        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 bg-verde-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]"></div>
                                    )}
                                    <Icon className={`h-4 w-4 mr-3 transition-colors duration-300 ${isActive ? 'text-verde-400' : 'text-gray-500 group-hover:text-gray-300'}`} />
                                    <span className="tracking-wide">{item.name}</span>
                                </button>
                            </React.Fragment>
                        );
                    })}
                </nav>
                
                {/* Footer / User Profile */}
                <div className="p-4 border-t border-atelier-border bg-black/20">
                    <div className="flex items-center gap-3 px-4 py-2">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gray-700 to-gray-900 border border-white/10 flex items-center justify-center">
                            <span className="text-xs font-bold text-gray-400">P</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-xs font-bold text-white">Pro Member</span>
                            <span className="text-[10px] text-verde-500">Credits: ∞</span>
                        </div>
                    </div>
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
