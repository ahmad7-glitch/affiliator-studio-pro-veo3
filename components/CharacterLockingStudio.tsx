
import React, { useState } from 'react';
import type { Language, Theme, CharacterLockingFormData, CharacterArtStyle } from '../types';
import { CHARACTER_ART_STYLES } from '../constants';
import { generateCharacterSheet, generateCharacterPose, retryOperation, delay } from '../services/geminiService';
import { 
    UsersIcon, SparklesIcon, PhotoIcon, ArrowPathIcon, ArrowDownTrayIcon, 
    XMarkIcon, CheckCircleIcon, DocumentTextIcon, BoltIcon, CubeIcon
} from './icons';
import CyberDropdown from './CyberDropdown';

interface CharacterLockingStudioProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const CharacterLockingStudio: React.FC<CharacterLockingStudioProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [formData, setFormData] = useState<CharacterLockingFormData>({
        referenceImage: null,
        characterName: '',
        characterDescription: '',
        outfitDescription: '',
        artStyle: CHARACTER_ART_STYLES[0].value,
        usePro: false
    });

    const [generationMode, setGenerationMode] = useState<'speed' | 'grid'>('speed');
    const [refPreview, setRefPreview] = useState<string | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedSheet, setGeneratedSheet] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);

    React.useEffect(() => {
        if (globalModel && globalModelPreview && !formData.referenceImage) {
            setFormData(prev => ({ ...prev, referenceImage: globalModel }));
            setRefPreview(globalModelPreview);
        }
    }, [globalModel, globalModelPreview]);

    const handleImageUpload = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            setFormData(prev => ({ ...prev, referenceImage: file }));
            setRefPreview(reader.result as string);
        };
        reader.readAsDataURL(file);
    };

    const handleGenerate = async () => {
        if (!formData.referenceImage) { setError("Wajib upload referensi wajah."); return; }
        if (formData.usePro) { try { // @ts-ignore
            await window.aistudio.openSelectKey(); } catch (e) {} }

        setIsGenerating(true);
        setError(null);
        setGeneratedSheet(null);

        try {
            await retryOperation(async () => {
                const result = await generateCharacterSheet(formData);
                setGeneratedSheet(result);
            }, 3, 3000, (attempt) => setRetryStatus(`Retrying... (${attempt}/3)`));
        } catch (err) {
            setError("Gagal membuat Character Sheet.");
        } finally {
            setIsGenerating(false);
            setRetryStatus(null);
        }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "atelier-input block w-full";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">DNA Locking</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${formData.usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/5'}`}>
                        <div className="flex items-center gap-3"><div className={`w-8 h-8 rounded-full flex items-center justify-center ${formData.usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div><div><p className={`text-xs font-bold ${formData.usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p></div></div>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, usePro: !prev.usePro }))} className={`w-10 h-5 rounded-full relative transition-colors ${formData.usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${formData.usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={ATELIER_LABEL}>1. Face Ref</label>
                        <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${refPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                            {refPreview ? <img src={refPreview} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><UsersIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Identity</span></div>}
                            <input type="file" className="hidden" onChange={(e) => handleImageUpload(e.target.files?.[0])} accept="image/*" />
                        </label>
                    </section>

                    <section className="space-y-4">
                        <label className={ATELIER_LABEL}>2. Specs</label>
                        <input type="text" placeholder="Name" value={formData.characterName} onChange={e => setFormData(prev => ({...prev, characterName: e.target.value}))} className={ATELIER_INPUT} />
                        <textarea placeholder="Description" value={formData.characterDescription} onChange={e => setFormData(prev => ({...prev, characterDescription: e.target.value}))} className={ATELIER_INPUT} rows={3} />
                        <CyberDropdown label="Art Style" value={formData.artStyle} options={CHARACTER_ART_STYLES} onChange={v => setFormData(prev => ({...prev, artStyle: v as CharacterArtStyle}))} />
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerate} disabled={isGenerating || !formData.referenceImage} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider transform active:scale-[0.98]">
                        {isGenerating ? <ArrowPathIcon className="w-5 h-5 animate-spin mr-2"/> : <UsersIcon className="w-5 h-5 mr-2"/>}
                        {isGenerating ? 'Synthesizing...' : 'Lock DNA'}
                    </button>
                </div>
            </div>

            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Character Canvas
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGenerating ? (
                        <div className="h-full flex flex-col items-center justify-center space-y-6">
                             <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white animate-spin"></div></div>
                             <p className="text-xl font-display text-verde-500 tracking-wide uppercase">Processing DNA...</p>
                        </div>
                    ) : generatedSheet ? (
                        <div className="relative w-full h-full flex items-center justify-center p-4">
                            <img src={`data:image/png;base64,${generatedSheet}`} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl ring-1 ring-white/10" />
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center opacity-40">
                            <UsersIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Identity Empty</h4>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CharacterLockingStudio;
