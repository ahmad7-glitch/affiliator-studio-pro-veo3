
import React, { useState, useEffect } from 'react';
import type { Language, Theme, UGCCarouselFormData, CarouselSlide, CarouselVibe, CarouselHook, CarouselSlideCount } from '../types';
import { CAROUSEL_VIBES, CAROUSEL_HOOKS, UGC_TARGET_AUDIENCES } from '../constants';
import { generateCarouselPlan, generateCarouselSlideImage, analyzeProductImage, retryOperation } from '../services/geminiService';
import { 
    ViewColumnsIcon, SparklesIcon, PhotoIcon, ArrowPathIcon, ArrowDownTrayIcon, 
    FolderArrowDownIcon, UsersIcon, CheckCircleIcon, ClipboardDocumentIcon
} from './icons';
import CyberDropdown from './CyberDropdown';

interface UGCCarouselStudioProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const UGCCarouselStudio: React.FC<UGCCarouselStudioProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [formData, setFormData] = useState<UGCCarouselFormData>({
        productImage: null,
        productName: '',
        productDescription: '',
        modelImage: null,
        slideCount: 5,
        vibe: CAROUSEL_VIBES[0].value,
        hookType: CAROUSEL_HOOKS[0].value,
        targetAudience: UGC_TARGET_AUDIENCES[0].value,
        language: 'Bahasa Indonesia',
        usePro: false,
        projectName: ''
    });

    const [productPreview, setProductPreview] = useState<string | null>(null);
    const [modelPreview, setModelPreview] = useState<string | null>(null);
    const [slides, setSlides] = useState<CarouselSlide[]>([]);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
    const [isRendering, setIsRendering] = useState(false);
    const [processingIndex, setProcessingIndex] = useState<number | null>(null);
    const [regeneratingIndex, setRegeneratingIndex] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isDownloadingAll, setIsDownloadingAll] = useState(false);
    const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);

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
                setFormData(prev => ({ ...prev, productImage: file }));
                setProductPreview(reader.result as string);
                setIsAnalyzing(true);
                analyzeProductImage(file).then(res => {
                    setFormData(prev => ({
                        ...prev,
                        productName: res.productName,
                        productDescription: res.productDescription,
                        targetAudience: res.suggestedTargetAudience || prev.targetAudience
                    }));
                }).finally(() => setIsAnalyzing(false));
            } else {
                setFormData(prev => ({ ...prev, modelImage: file }));
                setModelPreview(reader.result as string);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleGeneratePlan = async () => {
        if (!formData.productImage) { setError("Please upload a product image."); return; }
        if (formData.usePro) { try { /* @ts-ignore */ await window.aistudio.openSelectKey(); } catch (e) {} }
        setIsGeneratingPlan(true);
        setError(null);
        setSlides([]);
        try {
            const plan = await generateCarouselPlan(formData);
            setSlides(plan);
        } catch (err) { setError("Failed to plan carousel."); } finally { setIsGeneratingPlan(false); }
    };

    const handleRenderSlides = async () => {
        setIsRendering(true);
        setError(null);
        for (let i = 0; i < slides.length; i++) {
            if (!slides[i].imageBase64) {
                setProcessingIndex(i);
                try {
                    await retryOperation(async () => {
                        const base64 = await generateCarouselSlideImage(formData, slides[i]);
                        setSlides(prev => {
                            const newSlides = [...prev];
                            newSlides[i] = { ...newSlides[i], imageBase64: base64 };
                            return newSlides;
                        });
                    }, 3, 2000, (attempt) => setRetryStatus(`Developing Slide ${i+1}... (${attempt}/3)`));
                } catch (e) { setError(`Stopped at Slide ${i+1}`); break; }
            }
        }
        setProcessingIndex(null);
        setIsRendering(false);
        setRetryStatus(null);
    };

    const handleDownloadAll = async () => {
        if (isDownloadingAll) return;
        setIsDownloadingAll(true);
        const safeName = formData.projectName?.trim().replace(/\s+/g, '_') || 'carousel';
        for (let i = 0; i < slides.length; i++) {
            if (slides[i].imageBase64) {
                const link = document.createElement('a');
                link.href = `data:image/png;base64,${slides[i].imageBase64}`;
                link.download = `${safeName}_slide_${i+1}.png`;
                link.click();
                await new Promise(r => setTimeout(r, 300));
            }
        }
        setIsDownloadingAll(false);
    };

    const CYBER_LABEL = "block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Carousel Config</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${formData.usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/5'}`}>
                        <div className="flex items-center gap-3"><div className={`w-8 h-8 rounded-full flex items-center justify-center ${formData.usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div><p className={`text-xs font-bold ${formData.usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p></div>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, usePro: !prev.usePro }))} className={`w-10 h-5 rounded-full relative transition-colors ${formData.usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${formData.usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={CYBER_LABEL}>1. Assets</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${productPreview ? 'border-verde-500 bg-verde-800' : 'border-white/10 hover:border-verde-500/50 bg-verde-800'}`}>
                                {isAnalyzing && <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-10"><ArrowPathIcon className="w-6 h-6 text-verde-500 animate-spin" /></div>}
                                {productPreview ? <img src={productPreview} className="w-full h-full object-contain p-4" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600"><PhotoIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Product</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('product', e.target.files?.[0])} accept="image/*" />
                            </label>
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${modelPreview ? 'border-verde-500 bg-verde-800' : 'border-white/10 hover:border-verde-500/50 bg-verde-800'}`}>
                                {modelPreview ? <img src={modelPreview} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600"><UsersIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Model</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('model', e.target.files?.[0])} accept="image/*" />
                            </label>
                        </div>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGeneratePlan} disabled={isGeneratingPlan || !formData.productImage} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider">
                        {isGeneratingPlan ? <ArrowPathIcon className="w-5 h-5 animate-spin mr-2"/> : <ViewColumnsIcon className="w-5 h-5 mr-2"/>}
                        {isGeneratingPlan ? 'Planning...' : 'Generate Carousel'}
                    </button>
                </div>
            </div>

            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Carousel Builder
                    </h2>
                    <div className="flex gap-3">
                        {slides.length > 0 && <button onClick={handleRenderSlides} disabled={isRendering} className="px-4 py-2 bg-verde-500 text-verde-950 rounded-lg font-bold text-[10px] uppercase tracking-wider flex items-center transition-all hover:bg-verde-400 disabled:opacity-50">{isRendering ? <ArrowPathIcon className="w-4 h-4 mr-2 animate-spin" /> : <SparklesIcon className="w-4 h-4 mr-2" />}{isRendering ? 'Rendering...' : 'Develop Photos'}</button>}
                        {slides.some(s => s.imageBase64) && <button onClick={handleDownloadAll} disabled={isDownloadingAll} className="px-4 py-2 bg-verde-800 text-white border border-white/10 rounded-lg font-bold text-[10px] uppercase tracking-wider flex items-center hover:bg-verde-700 transition-all">{isDownloadingAll ? <ArrowPathIcon className="w-4 h-4 mr-2 animate-spin" /> : <FolderArrowDownIcon className="w-4 h-4 mr-2" />}Save All</button>}
                    </div>
                </div>

                <div className="flex-1 lg:overflow-x-auto overflow-y-hidden custom-scrollbar p-8 bg-verde-950 flex items-center gap-6 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGeneratingPlan ? (
                        <div className="w-full h-full flex flex-col items-center justify-center space-y-6">
                            <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white animate-spin"></div></div>
                            <p className="text-xl font-display text-verde-500 tracking-wide uppercase">Planning Slide Arc...</p>
                        </div>
                    ) : slides.length > 0 ? (
                        slides.map((slide, idx) => (
                            <div key={slide.id} className="w-[280px] lg:w-[320px] h-full max-h-[600px] flex-shrink-0 bg-verde-900 rounded-2xl border border-white/10 shadow-2xl overflow-hidden flex flex-col">
                                <div className="aspect-[9/16] relative bg-black group">
                                    {slide.imageBase64 ? (
                                        <>
                                            <img src={`data:image/png;base64,${slide.imageBase64}`} className="w-full h-full object-cover" />
                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center">
                                                <button onClick={() => { const link = document.createElement('a'); link.href=`data:image/png;base64,${slide.imageBase64}`; link.download='slide.png'; link.click(); }} className="bg-white text-black p-3 rounded-full hover:scale-110 transition-transform"><ArrowDownTrayIcon className="w-5 h-5"/></button>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-30">
                                            <PhotoIcon className="w-12 h-12 mb-4" />
                                            <p className="text-[10px] font-bold uppercase tracking-widest leading-relaxed">Concept Phase<br/>"{slide.visualPrompt}"</p>
                                        </div>
                                    )}
                                    {isRendering && processingIndex === idx && <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-20"><ArrowPathIcon className="w-8 h-8 text-verde-500 animate-spin mb-4" /><p className="text-[10px] font-bold text-verde-500 uppercase tracking-widest">{retryStatus || 'Developing...'}</p></div>}
                                </div>
                                <div className="p-4 bg-verde-900/50 flex-1">
                                    <p className="text-[9px] font-bold text-verde-500 uppercase tracking-widest mb-2">Slide {slide.slideNumber}</p>
                                    <h4 className="text-xs font-bold text-white mb-2">{slide.title}</h4>
                                    <p className="text-[10px] text-gray-400 line-clamp-3 italic leading-relaxed">"{slide.caption}"</p>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="w-full flex flex-col items-center justify-center h-full text-center opacity-40">
                            <ViewColumnsIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Empty Builder</h4>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UGCCarouselStudio;
