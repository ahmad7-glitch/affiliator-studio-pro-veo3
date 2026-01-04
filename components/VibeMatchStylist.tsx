
import React, { useState, useEffect } from 'react';
import type { Language, Theme, VibeMatchFormData, VibeMatchResult, VibeMatchPaletteItem, VibeMatchShotType, VibeMatchProductVisibility } from '../types';
import { generateVibeMatchImages, analyzeProductVibe } from '../services/geminiService';
import { 
    SwatchIcon, SparklesIcon, PhotoIcon, ArrowPathIcon, ArrowDownTrayIcon, 
    UsersIcon, CheckCircleIcon, XMarkIcon, CubeIcon 
} from './icons';
import CyberDropdown from './CyberDropdown';
import { HAND_GENDERS, VIBE_MATCH_SHOT_TYPES, VIBE_MATCH_GARMENT_OPTIONS } from '../constants';

interface VibeMatchStylistProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const VibeMatchStylist: React.FC<VibeMatchStylistProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [formData, setFormData] = useState<VibeMatchFormData>({
        productImage: null,
        modelImage: null,
        modelGender: 'Female',
        shotType: 'Full Body (OOTD)',
        productVisibility: 'Model Only (Vibe)',
        selectedColor: '',
        detectedVibe: '',
        detectedMaterial: '',
        preferredGarment: 'No Preference (AI Decides)',
        customStyles: [],
        usePro: false
    });

    const [productPreview, setProductPreview] = useState<string | null>(null);
    const [modelPreview, setModelPreview] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [detectedPalette, setDetectedPalette] = useState<VibeMatchPaletteItem[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [results, setResults] = useState<VibeMatchResult[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [newCustomStyle, setNewCustomStyle] = useState('');

    useEffect(() => {
        if (globalModel && globalModelPreview && !formData.modelImage) {
            setFormData(prev => ({ ...prev, modelImage: globalModel }));
            setModelPreview(globalModelPreview);
        }
    }, [globalModel, globalModelPreview]);

    const handleImageUpload = (type: 'product' | 'model', file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            if (type === 'product') {
                setFormData(prev => ({ ...prev, productImage: file, selectedColor: '' }));
                setProductPreview(reader.result as string);
                setIsAnalyzing(true);
                analyzeProductVibe(file).then(data => {
                    setDetectedPalette(data.palette);
                    setFormData(prev => ({ 
                        ...prev, 
                        selectedColor: data.palette[0]?.name || '',
                        detectedVibe: data.vibe,
                        detectedMaterial: data.material
                    }));
                }).finally(() => setIsAnalyzing(false));
            } else {
                setFormData(prev => ({ ...prev, modelImage: file }));
                setModelPreview(reader.result as string);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleGenerate = async () => {
        if (!formData.productImage || !formData.modelImage) { setError("Wajib upload Produk & Model."); return; }
        if (formData.usePro) { try { // @ts-ignore
            await window.aistudio.openSelectKey(); } catch (e) {} }
        setIsGenerating(true);
        setResults([]);
        try {
            const generated = await generateVibeMatchImages(formData);
            setResults(generated);
        } catch (err) { setError("Generation failed."); } finally { setIsGenerating(false); }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "atelier-input block w-full";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">AI Stylist</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${formData.usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/5'}`}>
                        <div className="flex items-center gap-3"><div className={`w-8 h-8 rounded-full flex items-center justify-center ${formData.usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div><div><p className={`text-xs font-bold ${formData.usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p></div></div>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, usePro: !prev.usePro }))} className={`w-10 h-5 rounded-full relative transition-colors ${formData.usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${formData.usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={ATELIER_LABEL}>1. Reference</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${productPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                                {isAnalyzing && <div className="absolute inset-0 bg-black/80 flex items-center justify-center"><ArrowPathIcon className="w-5 h-5 text-verde-500 animate-spin" /></div>}
                                {productPreview ? <img src={productPreview} className="w-full h-full object-contain p-4" /> : <div className="absolute inset-0 flex items-center justify-center text-gray-600"><PhotoIcon className="w-6 h-6" /></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('product', e.target.files?.[0])} accept="image/*" />
                            </label>
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${modelPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                                {modelPreview ? <img src={modelPreview} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex items-center justify-center text-gray-600"><UsersIcon className="w-6 h-6" /></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('model', e.target.files?.[0])} accept="image/*" />
                            </label>
                        </div>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerate} disabled={isGenerating} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider transform active:scale-[0.98]">
                        {isGenerating ? <ArrowPathIcon className="w-4 h-4 animate-spin mr-2"/> : <SwatchIcon className="w-4 h-4 mr-2"/>}
                        {isGenerating ? 'Mixing...' : 'Match Vibe'}
                    </button>
                </div>
            </div>

            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Lookbook Canvas
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950">
                    {isGenerating ? (
                        <div className="h-full flex flex-col items-center justify-center space-y-6">
                            <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white animate-spin"></div></div>
                            <p className="text-xl font-display text-verde-500 tracking-wide uppercase">Styling...</p>
                        </div>
                    ) : results.length > 0 ? (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                            {results.map((res) => (
                                <div key={res.id} className="group relative bg-verde-900 rounded-xl overflow-hidden shadow-2xl border border-white/10 hover:border-verde-500/30 transition-all">
                                    <img src={`data:image/png;base64,${res.base64}`} className="w-full h-full object-cover aspect-[9/16]" />
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <button onClick={() => { const link = document.createElement('a'); link.href=`data:image/png;base64,${res.base64}`; link.download='look.png'; link.click(); }} className="bg-white text-black p-3 rounded-full"><ArrowDownTrayIcon className="w-5 h-5"/></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full opacity-40">
                            <SwatchIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Vibe Empty</h4>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VibeMatchStylist;
