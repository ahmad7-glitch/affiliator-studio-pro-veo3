
import React, { useState, useEffect } from 'react';
import { XMarkIcon, CheckIcon, PhotoIcon, SparklesIcon, CheckCircleIcon, PencilIcon, ArrowPathIcon } from './icons';
import { BACKGROUND_PRESETS } from '../constants';
import { generateCustomBackgroundThemes } from '../services/geminiService';

interface BackgroundGalleryModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (themes: string[]) => void;
    suggestedThemes: string[];
    selectedThemes: string[];
}

const BackgroundGalleryModal: React.FC<BackgroundGalleryModalProps> = ({ isOpen, onClose, onConfirm, suggestedThemes, selectedThemes: initialSelectedThemes }) => {
    const [selectedTab, setSelectedTab] = useState<'presets' | 'ai' | 'custom'>('presets');
    const [currentSelection, setCurrentSelection] = useState<string[]>([]);
    
    // Custom Generator State
    const [customPrompt, setCustomPrompt] = useState('');
    const [customCount, setCustomCount] = useState(4);
    const [isGeneratingCustom, setIsGeneratingCustom] = useState(false);
    const [generatedCustomThemes, setGeneratedCustomThemes] = useState<string[]>([]);

    useEffect(() => {
        if (isOpen) {
            setCurrentSelection(initialSelectedThemes);
        }
    }, [isOpen, initialSelectedThemes]);

    if (!isOpen) return null;

    const toggleSelection = (theme: string) => {
        setCurrentSelection(prev => {
            if (prev.includes(theme)) {
                return prev.filter(t => t !== theme);
            } else {
                return [...prev, theme];
            }
        });
    };

    const handleConfirm = () => {
        onConfirm(currentSelection);
        onClose();
    };

    const handleGenerateCustom = async () => {
        if (!customPrompt.trim()) return;
        setIsGeneratingCustom(true);
        try {
            const results = await generateCustomBackgroundThemes(customPrompt, customCount);
            setGeneratedCustomThemes(results);
            // Optionally auto-select new results
            setCurrentSelection(prev => [...prev, ...results]);
        } catch (error) {
            console.error(error);
        } finally {
            setIsGeneratingCustom(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose}></div>
            {/* Set width to 60vw as requested */}
            <div className="relative w-[60vw] bg-gray-900 border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-fade-in">
                
                {/* Header */}
                <div className="p-6 border-b border-white/10 flex justify-between items-center bg-gray-900 z-10">
                    <div>
                        <h3 className="text-xl font-bold text-white font-display">Select Background Themes</h3>
                        <p className="text-xs text-gray-400 mt-1">Select multiple themes to generate variations.</p>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10 text-gray-400 transition-colors">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-white/10 bg-gray-900/50">
                    <button 
                        onClick={() => setSelectedTab('presets')}
                        className={`flex-1 py-4 text-sm font-bold uppercase tracking-wider transition-colors ${selectedTab === 'presets' ? 'text-brand-400 border-b-2 border-brand-500 bg-white/5' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        Presets
                    </button>
                    <button 
                        onClick={() => setSelectedTab('ai')}
                        disabled={suggestedThemes.length === 0}
                        className={`flex-1 py-4 text-sm font-bold uppercase tracking-wider transition-colors ${selectedTab === 'ai' ? 'text-accent-purple border-b-2 border-accent-purple bg-white/5' : 'text-gray-500 hover:text-gray-300'} ${suggestedThemes.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        AI Suggestions
                    </button>
                    <button 
                        onClick={() => setSelectedTab('custom')}
                        className={`flex-1 py-4 text-sm font-bold uppercase tracking-wider transition-colors ${selectedTab === 'custom' ? 'text-blue-400 border-b-2 border-blue-500 bg-white/5' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        Custom Generator
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-black/20">
                    
                    {/* Custom Generator Inputs */}
                    {selectedTab === 'custom' && (
                        <div className="mb-8 p-6 rounded-xl bg-gray-800/50 border border-white/10 space-y-4">
                             <div>
                                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Describe Your Background Concept</label>
                                <textarea 
                                    value={customPrompt}
                                    onChange={(e) => setCustomPrompt(e.target.value)}
                                    placeholder="e.g. A futuristic laboratory with neon blue liquids, or a rustic wooden table in a sunny Tuscan garden..."
                                    className="w-full bg-black/30 border border-white/10 rounded-xl p-3 text-sm text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder-gray-600"
                                    rows={2}
                                />
                            </div>
                            
                            <div className="flex items-end gap-4">
                                <div className="flex-1">
                                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Quantity (1-10)</label>
                                    <input 
                                        type="range" 
                                        min="1" 
                                        max="10" 
                                        value={customCount} 
                                        onChange={(e) => setCustomCount(parseInt(e.target.value))}
                                        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                                    />
                                    <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                                        <span>1</span>
                                        <span className="text-white font-bold">{customCount} Variations</span>
                                        <span>10</span>
                                    </div>
                                </div>
                                <button 
                                    onClick={handleGenerateCustom}
                                    disabled={!customPrompt || isGeneratingCustom}
                                    className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center h-[46px]"
                                >
                                    {isGeneratingCustom ? <ArrowPathIcon className="w-4 h-4 mr-2 animate-spin" /> : <SparklesIcon className="w-4 h-4 mr-2" />}
                                    Generate Concepts
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                        {/* Presets Grid */}
                        {selectedTab === 'presets' && BACKGROUND_PRESETS.map((theme, index) => {
                            const isSelected = currentSelection.includes(theme);
                            return (
                                <button 
                                    key={index}
                                    onClick={() => toggleSelection(theme)}
                                    className={`group relative aspect-[4/3] rounded-xl overflow-hidden transition-all text-left p-4 flex flex-col justify-between border ${
                                        isSelected 
                                        ? 'bg-brand-500/20 border-brand-500 shadow-[0_0_20px_rgba(99,102,241,0.3)]' 
                                        : 'bg-white/5 border-white/10 hover:border-brand-500/50'
                                    }`}
                                >
                                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                    <div className="flex justify-between items-start w-full relative z-10">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isSelected ? 'bg-brand-500 text-white' : 'bg-brand-500/20 text-brand-400'}`}>
                                            <PhotoIcon className="w-5 h-5" />
                                        </div>
                                        {isSelected && <div className="w-6 h-6 rounded-full bg-brand-500 text-white flex items-center justify-center shadow-lg"><CheckIcon className="w-4 h-4" /></div>}
                                    </div>
                                    <p className={`text-xs font-medium line-clamp-3 leading-relaxed relative z-10 ${isSelected ? 'text-white font-bold' : 'text-gray-300'}`}>{theme}</p>
                                </button>
                            );
                        })}

                        {/* AI Suggestions Grid */}
                        {selectedTab === 'ai' && suggestedThemes.map((theme, index) => {
                            const isSelected = currentSelection.includes(theme);
                            return (
                                <button 
                                    key={index}
                                    onClick={() => toggleSelection(theme)}
                                    className={`group relative aspect-[4/3] rounded-xl overflow-hidden transition-all text-left p-4 flex flex-col justify-between border ${
                                        isSelected 
                                        ? 'bg-accent-purple/20 border-accent-purple shadow-[0_0_20px_rgba(168,85,247,0.3)]' 
                                        : 'bg-white/5 border-white/10 hover:border-accent-purple/50'
                                    }`}
                                >
                                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                    <div className="flex justify-between items-start w-full relative z-10">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isSelected ? 'bg-accent-purple text-white' : 'bg-accent-purple/20 text-accent-purple'}`}>
                                            <SparklesIcon className="w-5 h-5" />
                                        </div>
                                        {isSelected && <div className="w-6 h-6 rounded-full bg-accent-purple text-white flex items-center justify-center shadow-lg"><CheckIcon className="w-4 h-4" /></div>}
                                    </div>
                                    <p className={`text-xs font-medium line-clamp-3 leading-relaxed relative z-10 ${isSelected ? 'text-white font-bold' : 'text-gray-300'}`}>{theme}</p>
                                </button>
                            );
                        })}

                        {/* Custom Generator Grid */}
                        {selectedTab === 'custom' && generatedCustomThemes.map((theme, index) => {
                            const isSelected = currentSelection.includes(theme);
                            return (
                                <button 
                                    key={index}
                                    onClick={() => toggleSelection(theme)}
                                    className={`group relative aspect-[4/3] rounded-xl overflow-hidden transition-all text-left p-4 flex flex-col justify-between border animate-fade-in ${
                                        isSelected 
                                        ? 'bg-blue-500/20 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.3)]' 
                                        : 'bg-white/5 border-white/10 hover:border-blue-500/50'
                                    }`}
                                >
                                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                    <div className="flex justify-between items-start w-full relative z-10">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isSelected ? 'bg-blue-500 text-white' : 'bg-blue-500/20 text-blue-400'}`}>
                                            <PencilIcon className="w-5 h-5" />
                                        </div>
                                        {isSelected && <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-lg"><CheckIcon className="w-4 h-4" /></div>}
                                    </div>
                                    <p className={`text-xs font-medium line-clamp-3 leading-relaxed relative z-10 ${isSelected ? 'text-white font-bold' : 'text-gray-300'}`}>{theme}</p>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Footer Action */}
                <div className="p-6 bg-gray-900 border-t border-white/10 flex items-center justify-between z-10">
                    <span className="text-sm text-gray-400">
                        <span className="text-white font-bold">{currentSelection.length}</span> themes selected
                    </span>
                    <button 
                        onClick={handleConfirm}
                        disabled={currentSelection.length === 0}
                        className="px-6 py-3 bg-brand-600 hover:bg-brand-500 text-white rounded-xl font-bold text-sm shadow-lg shadow-brand-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center"
                    >
                        <CheckCircleIcon className="w-5 h-5 mr-2" />
                        Apply Selection
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BackgroundGalleryModal;