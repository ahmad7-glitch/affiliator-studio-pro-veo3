
import React, { useState, useEffect } from 'react';
import type { Language, Theme, PoseGenerationResult, PoseJob } from '../types';
import { POSE_THEMES } from '../constants';
import { generatePoseVariations, retryOperation } from '../services/geminiService';
import { UsersIcon, SparklesIcon, ArrowPathIcon, ArrowDownTrayIcon, XMarkIcon, ArrowLeftIcon, ArrowRightIcon } from './icons';

interface AIPoseGeneratorProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const AIPoseGenerator: React.FC<AIPoseGeneratorProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [uploadedFile, setUploadedFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [selectedTheme, setSelectedTheme] = useState(POSE_THEMES[0].id);
    const [customPrompt, setCustomPrompt] = useState('');
    const [usePro, setUsePro] = useState(false);
    
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedResults, setGeneratedResults] = useState<PoseGenerationResult[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [currentPreviewIndex, setCurrentPreviewIndex] = useState(0);

    useEffect(() => {
        if (globalModel && globalModelPreview && !uploadedFile) {
            setUploadedFile(globalModel);
            setImagePreview(globalModelPreview);
        }
    }, [globalModel, globalModelPreview]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setUploadedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setImagePreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handleGenerate = async () => {
        if (!uploadedFile) { setError("Upload face first."); return; }
        if (usePro) {
            try {
                /* @ts-ignore */
                const hasKey = await window.aistudio.hasSelectedApiKey();
                if (!hasKey) { /* @ts-ignore */ await window.aistudio.openSelectKey(); }
            } catch (e) {}
        }

        setIsGenerating(true);
        setError(null);
        setGeneratedResults([]);
        setRetryStatus(null);

        try {
            await retryOperation(async () => {
                const results = await generatePoseVariations(uploadedFile, selectedTheme, customPrompt, usePro);
                setGeneratedResults(results);
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying... (${attempt}/3)`));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Generation failed.");
        } finally {
            setIsGenerating(false);
            setRetryStatus(null);
        }
    };

    const downloadImage = (base64: string, name: string) => {
        const link = document.createElement('a');
        link.href = `data:image/png;base64,${base64}`;
        link.download = `pose_${name.replace(/\s/g, '_')}.png`;
        link.click();
    };

    const openPreview = (index: number) => { setCurrentPreviewIndex(index); setIsPreviewOpen(true); };
    const closePreview = () => setIsPreviewOpen(false);
    const goToPrevious = () => setCurrentPreviewIndex(prev => (prev > 0 ? prev - 1 : generatedResults.length - 1));
    const goToNext = () => setCurrentPreviewIndex(prev => (prev < generatedResults.length - 1 ? prev + 1 : 0));

    const CYBER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Pose Studio</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/5'}`}>
                        <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-lg ${usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div>
                            <div><p className={`text-xs font-bold ${usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p></div>
                        </div>
                        <button type="button" onClick={() => setUsePro(!usePro)} className={`w-10 h-5 rounded-full relative transition-colors ${usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={CYBER_LABEL}>1. Identity Source</label>
                        <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${imagePreview ? 'border-verde-500 bg-verde-800' : 'border-white/10 hover:border-verde-500/50 bg-verde-800'}`}>
                            {imagePreview ? <img src={imagePreview} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500"><UsersIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Upload Face</span></div>}
                            <input type="file" className="hidden" onChange={handleFileChange} accept="image/*" />
                        </label>
                    </section>

                    <section>
                        <label className={CYBER_LABEL}>2. Pose Environment</label>
                        <div className="grid grid-cols-2 gap-2 mb-4">
                            {POSE_THEMES.map(theme => (
                                <button key={theme.id} onClick={() => setSelectedTheme(theme.id)} className={`p-3 rounded-xl border text-left transition-all ${selectedTheme === theme.id ? 'bg-verde-500 border-verde-500 text-verde-950' : 'bg-verde-800 border-white/10 text-gray-500 hover:text-white'}`}>
                                    <span className="text-[10px] font-black uppercase tracking-wider">{theme.label}</span>
                                </button>
                            ))}
                        </div>
                        <input type="text" value={customPrompt} onChange={e => setCustomPrompt(e.target.value)} className="atelier-input w-full" placeholder="Add outfit detail (e.g. leather jacket)..." />
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerate} disabled={isGenerating || !uploadedFile} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider transform active:scale-[0.98]">
                        {isGenerating ? <ArrowPathIcon className="w-5 h-5 animate-spin mr-2"/> : <SparklesIcon className="w-5 h-5 mr-2"/>}
                        {isGenerating ? 'Generating...' : 'Synthesize Poses'}
                    </button>
                </div>
            </div>

            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Pose Gallery
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGenerating ? (
                         <div className="h-full flex flex-col items-center justify-center space-y-6">
                            <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white animate-spin"></div></div>
                            <p className="text-xl font-display text-verde-500 tracking-wide uppercase">{retryStatus || 'Capturing Angles...'}</p>
                        </div>
                    ) : generatedResults.length > 0 ? (
                        <div className="grid grid-cols-2 gap-6">
                            {generatedResults.map((res, idx) => (
                                <div key={res.id} onClick={() => openPreview(idx)} className="group relative rounded-xl overflow-hidden bg-verde-900 border border-white/10 shadow-2xl cursor-pointer aspect-[3/4] hover:border-verde-500/30 transition-all">
                                    <img src={`data:image/png;base64,${res.base64}`} className="w-full h-full object-cover" />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center opacity-40">
                            <UsersIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Empty Studio</h4>
                        </div>
                    )}
                </div>
            </div>

            {isPreviewOpen && generatedResults.length > 0 && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 animate-fade-in" onClick={closePreview}>
                    <div className="absolute inset-0 bg-black/95 backdrop-blur-xl" />
                    <div className="relative w-full max-w-5xl h-[90vh] flex flex-col items-center justify-center" onClick={e => e.stopPropagation()}>
                        <img src={`data:image/png;base64,${generatedResults[currentPreviewIndex].base64}`} className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl" />
                        <button onClick={goToPrevious} className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 text-white rounded-full"><ArrowLeftIcon className="w-6 h-6" /></button>
                        <button onClick={goToNext} className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 text-white rounded-full"><ArrowRightIcon className="w-6 h-6" /></button>
                        <div className="mt-8 flex gap-4">
                             <button onClick={() => downloadImage(generatedResults[currentPreviewIndex].base64, generatedResults[currentPreviewIndex].job.name)} className="flex items-center px-8 py-3 bg-white text-verde-950 rounded-full font-bold shadow-xl hover:scale-105 transition-transform uppercase tracking-wider text-xs"><ArrowDownTrayIcon className="w-5 h-5 mr-2" /> Download</button>
                             <button onClick={closePreview} className="flex items-center px-8 py-3 bg-verde-800 text-white rounded-full font-bold border border-white/10 hover:bg-verde-700 transition-all uppercase tracking-wider text-xs">Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AIPoseGenerator;
