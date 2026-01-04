
import React, { useState } from 'react';
import type { Language, Theme } from '../types';
import { generateBackgroundVariations, retryOperation } from '../services/geminiService';
import { ArrowPathIcon, PhotoIcon, SparklesIcon, ArrowDownTrayIcon } from './icons';

interface BackgroundChangerStudioProps {
    language: Language;
    theme: Theme;
}

const BackgroundChangerStudio: React.FC<BackgroundChangerStudioProps> = ({ language, theme }) => {
    const [uploadedFile, setUploadedFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [imageCount, setImageCount] = useState<number>(1);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedImages, setGeneratedImages] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [usePro, setUsePro] = useState(false);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setUploadedFile(file);
            setGeneratedImages([]);
            setError(null);
            const reader = new FileReader();
            reader.onloadend = () => setImagePreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!uploadedFile) { setError('Unggah gambar dulu.'); return; }
        if (usePro) { try { // @ts-ignore
            await window.aistudio.openSelectKey(); } catch (e) {} }

        setIsGenerating(true);
        setGeneratedImages([]);
        try {
            await retryOperation(async () => {
                const results = await generateBackgroundVariations(uploadedFile, imageCount, usePro);
                setGeneratedImages(results);
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying... (${attempt}/3)`));
        } catch (err) { setError('Gagal membuat background.'); } finally { setIsGenerating(false); setRetryStatus(null); }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "atelier-input block w-full";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Studio Background</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/5'}`}>
                        <div className="flex items-center gap-3"><div className={`w-8 h-8 rounded-full flex items-center justify-center ${usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div><div><p className={`text-xs font-bold ${usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p></div></div>
                        <button type="button" onClick={() => setUsePro(!usePro)} className={`w-10 h-5 rounded-full relative transition-colors ${usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={ATELIER_LABEL}>Upload Image</label>
                        <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${imagePreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                            {imagePreview ? <img src={imagePreview} className="w-full h-full object-contain p-4" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><PhotoIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Click to Upload</span></div>}
                            <input type="file" className="hidden" onChange={handleFileChange} accept="image/*" />
                        </label>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleSubmit} disabled={isGenerating || !uploadedFile} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider transform active:scale-[0.98]">
                        {isGenerating ? <ArrowPathIcon className="w-4 h-4 animate-spin mr-2"/> : <SparklesIcon className="w-4 h-4 mr-2"/>}
                        {isGenerating ? 'Transforming...' : 'Change Background'}
                    </button>
                </div>
            </div>

            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Transformed Result
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950">
                    {isGenerating ? (
                        <div className="h-full flex flex-col items-center justify-center space-y-6">
                             <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white animate-spin"></div></div>
                             <p className="text-xl font-display text-verde-500 tracking-wide uppercase uppercase">{retryStatus || 'Painting Environment...'}</p>
                        </div>
                    ) : generatedImages.length > 0 ? (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                            {generatedImages.map((img, idx) => (
                                <div key={idx} className="group relative rounded-xl overflow-hidden bg-verde-900 border border-white/10 shadow-2xl transition-all">
                                    <img src={`data:image/png;base64,${img}`} className="w-full h-full object-cover aspect-square" />
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <button onClick={() => { const link = document.createElement('a'); link.href=`data:image/png;base64,${img}`; link.download='bg.png'; link.click(); }} className="bg-white text-black p-3 rounded-full"><ArrowDownTrayIcon className="w-5 h-5"/></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full opacity-40">
                            <PhotoIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Ready to Morph</h4>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default BackgroundChangerStudio;
