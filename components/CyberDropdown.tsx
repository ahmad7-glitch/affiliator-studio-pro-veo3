
import React, { useState, useRef, useEffect } from 'react';
import { ChevronDownIcon, CheckIcon } from './icons';

interface Option {
    label: string;
    value: string;
}

interface CyberDropdownProps {
    label?: string;
    value: string;
    options: (string | Option)[];
    onChange: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
    icon?: React.FC<{ className?: string }>;
    minimal?: boolean;
}

const CyberDropdown: React.FC<CyberDropdownProps> = ({
    label, value, options, onChange, placeholder = 'Select...', disabled = false, icon: Icon, minimal = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const normalizedOptions: Option[] = options.map(opt => 
        typeof opt === 'string' ? { label: opt, value: opt } : opt
    );

    const selectedOption = normalizedOptions.find(opt => opt.value === value);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelect = (optionValue: string) => {
        onChange(optionValue);
        setIsOpen(false);
    };

    return (
        <div className="relative w-full group" ref={dropdownRef}>
            {label && (
                 <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 group-hover:text-verde-500 transition-colors">{label}</label>
            )}
            
            <button
                type="button"
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`w-full flex items-center justify-between transition-all duration-300 outline-none text-xs font-medium
                    ${minimal 
                        ? 'bg-transparent text-gray-300 hover:text-white py-1 border-0' 
                        : 'bg-verde-800 border border-white/10 rounded-lg px-4 py-3.5 hover:border-verde-500/30 hover:bg-verde-700 text-gray-200 shadow-sm'
                    }
                    ${isOpen && !minimal ? 'border-verde-500/50 ring-1 ring-verde-500/20' : ''}
                    ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                `}
                disabled={disabled}
            >
                <div className="flex items-center gap-3 truncate">
                    {Icon && <Icon className={`w-4 h-4 ${isOpen ? 'text-verde-500' : 'text-gray-500'}`} />}
                    <span className={`truncate ${!selectedOption ? 'text-gray-500 italic' : 'text-gray-100'}`}>
                        {selectedOption ? selectedOption.label : placeholder}
                    </span>
                </div>
                <ChevronDownIcon className={`w-3 h-3 text-gray-500 transition-transform duration-300 ${isOpen ? 'rotate-180 text-verde-500' : ''}`} />
            </button>

            {/* Dropdown Menu - Deep Dark Green Background */}
            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-full max-h-60 overflow-y-auto custom-scrollbar bg-verde-900 border border-white/10 rounded-lg shadow-2xl z-50 animate-fade-in origin-top ring-1 ring-black/50">
                    <div className="p-1.5 space-y-0.5">
                        {normalizedOptions.map((option) => {
                            const isSelected = option.value === value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => handleSelect(option.value)}
                                    className={`w-full text-left px-3 py-2.5 text-[11px] rounded-md transition-all duration-200 flex items-center justify-between group/item
                                        ${isSelected 
                                            ? 'bg-verde-500/10 text-verde-400 font-bold' 
                                            : 'text-gray-300 hover:bg-white/5 hover:text-white'
                                        }
                                    `}
                                >
                                    <span className="truncate">{option.label}</span>
                                    {isSelected && <CheckIcon className="w-3 h-3 text-verde-500" />}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

export default CyberDropdown;
