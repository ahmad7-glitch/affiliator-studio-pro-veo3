
import React, { useRef, useState, useEffect } from 'react';
import type { Theme, Language } from '../types';
import { SunIcon, MoonIcon, LanguageIcon, Bars3Icon, UsersIcon, BoltIcon, CurrencyDollarIcon } from './icons';
import { LANGUAGES } from '../constants';
import CyberDropdown from './CyberDropdown';

interface HeaderProps {
    theme: Theme;
    setTheme: (theme: Theme) => void;
    language: Language;
    setLanguage: (language: Language) => void;
    onMenuClick: () => void;
    globalModelPreview?: string | null;
    onGlobalModelUpload?: (file: File) => void;
}

const Header: React.FC<HeaderProps> = ({ 
    theme, setTheme, language, setLanguage, onMenuClick,
    globalModelPreview, onGlobalModelUpload 
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [hasKey, setHasKey] = useState(false);

    useEffect(() => {
        const checkKey = async () => {
            try {
                // @ts-ignore
                if (window.aistudio && window.aistudio.hasSelectedApiKey) {
                    // @ts-ignore
                    const selected = await window.aistudio.hasSelectedApiKey();
                    setHasKey(selected);
                }
            } catch (e) { console.error(e); }
        };
        checkKey();
    }, []);

    const handleManageKey = async () => {
        try {
            // @ts-ignore
            if (window.aistudio && window.aistudio.openSelectKey) {
                // @ts-ignore
                await window.aistudio.openSelectKey();
                setHasKey(true);
            }
        } catch (e) { console.error(e); }
    };

    const languageOptions = LANGUAGES.map(lang => ({
        label: lang.name,
        value: lang.code
    }));

    return (
        <header className="flex-shrink-0 h-20 px-6 flex items-center justify-between z-30 border-b border-atelier-border bg-verde-950/80 backdrop-blur-xl">
            <div className="flex items-center gap-4">
                <button 
                    onClick={onMenuClick}
                    className="p-2 -ml-2 text-gray-400 hover:text-white md:hidden"
                >
                    <Bars3Icon className="w-6 h-6" />
                </button>
                
                <div className="hidden md:flex flex-col">
                    <span className="text-[10px] uppercase tracking-widest text-verde-500 font-bold">Studio Engine</span>
                    <span className="text-sm font-medium text-white tracking-wide">Verde Edition v3.0</span>
                </div>
            </div>
            
            <div className="flex items-center gap-3">
                {/* Secure Key Selector */}
                <button 
                    onClick={handleManageKey}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all duration-300 ${
                        hasKey 
                        ? 'bg-verde-500/10 border-verde-500/30 text-verde-400 hover:bg-verde-500/20' 
                        : 'bg-orange-500/10 border-orange-500/30 text-orange-400 hover:bg-orange-500/20 animate-pulse'
                    }`}
                >
                    <CurrencyDollarIcon className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-black uppercase tracking-widest">
                        {hasKey ? 'Key: Linked' : 'Link API Key'}
                    </span>
                </button>

                <div className="h-4 w-px bg-white/10 mx-1 hidden sm:block"></div>

                {/* Global Cast */}
                <div className="relative group">
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all duration-300 ${
                            globalModelPreview 
                            ? 'bg-verde-500/10 border-verde-500/30 text-verde-400 hover:bg-verde-500/20' 
                            : 'bg-verde-800 border-white/5 text-gray-400 hover:text-white'
                        }`}
                    >
                        {globalModelPreview ? (
                            <img src={globalModelPreview} alt="Cast" className="w-4 h-4 rounded-full object-cover ring-1 ring-verde-500" />
                        ) : (
                            <UsersIcon className="w-3.5 h-3.5" />
                        )}
                        <span className="text-[9px] font-black uppercase tracking-widest hidden sm:inline">
                            {globalModelPreview ? 'Model Locked' : 'Set Model'}
                        </span>
                    </button>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept="image/*"
                        onChange={(e) => {
                            if (e.target.files?.[0] && onGlobalModelUpload) {
                                onGlobalModelUpload(e.target.files[0]);
                            }
                        }}
                    />
                </div>

                <div className="h-4 w-px bg-white/10 mx-1 hidden sm:block"></div>

                <div className="w-[140px] hidden sm:block">
                    <CyberDropdown 
                        value={language}
                        options={languageOptions}
                        onChange={(val) => setLanguage(val as Language)}
                        icon={LanguageIcon}
                        minimal
                    />
                </div>
            </div>
        </header>
    );
};

export default Header;
