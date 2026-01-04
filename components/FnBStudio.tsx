
import React, { useState, useEffect } from 'react';
import type { Language, Theme, FnBFormData, FnBScene, HandGender } from '../types';
import { FNB_PRODUCT_CATEGORIES, FNB_TEMPERATURES, FNB_TEXTURES, FNB_STRATEGIES, FNB_MOTION_FOCUS, FNB_ENVIRONMENTS, HAND_GENDERS, LIGHTING_MODES, FNB_SCENE_COUNTS, FNB_SCRIPT_DENSITIES, FNB_PLATING_STYLES, FNB_PERSONAS } from '../constants';
import { generateFnBContent, regenerateFnBSceneImage, generateVideoFromScene, analyzeFnBProduct, retryOperation } from '../services/geminiService';
import { CoffeeIcon, SparklesIcon, PhotoIcon, ArrowPathIcon, PlayIcon, UsersIcon } from './icons';
import CyberDropdown from './CyberDropdown';
import ErrorAlert from './ErrorAlert';

// Fix: Added missing FnBStudioProps interface definition
interface FnBStudioProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const FnBStudio: React.FC<FnBStudioProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [formData, setFormData] = useState<FnBFormData>({
        productImage: null,
        modelImage: null,
        productName: '',
        productDescription: '',
        productCategory: FNB_PRODUCT_CATEGORIES[0].value,
        temperature: FNB_TEMPERATURES[0].value,
        texture: FNB_TEXTURES[0].value,
        strategy: FNB_STRATEGIES[0].value,
        motionFocus: FNB_MOTION_FOCUS[0].value,
        environment: FNB_ENVIRONMENTS[0].value,
        lighting: LIGHTING_MODES[0].value,
        sceneCount: FNB_SCENE_COUNTS[0].value,
        scriptLanguage: 'ID',
        scriptDensity: FNB_SCRIPT_DENSITIES[0].value,
        modelPersona: FNB_PERSONAS[0].value,
        platingStyle: FNB_PLATING_STYLES[0].value,
        modelGender: 'Female',
        usePro: false
    });

    const [productPreview, setProductPreview] = useState<string | null>(null);
    const [modelPreview, setModelPreview] = useState<string | null>(null);
    const [scenes, setScenes] = useState<FnBScene[]>([]);
    
    const [isGeneratingScript, setIsGeneratingScript] = useState(false);
    const [generatingImageIndex, setGeneratingImageIndex] = useState<number | null>(null);
    const [generatingVideoIndex, setGeneratingVideoIndex] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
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
                analyzeFnBProduct(file).then(res => {
                    setFormData(prev => ({ ...prev, productName: res.productName, texture: res.texture || prev.texture, temperature: res.temperature || prev.temperature }));
                });
            } else {
                setFormData(prev => ({ ...prev, modelImage: file }));
                setModelPreview(reader.result as string);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleGenerateScript = async () => {
        if (!formData.productImage) { setError("Product image required"); return; }
        setIsGeneratingScript(true);
        setError(null);
        try {
            const scenes = await generateFnBContent(formData);
            setScenes(scenes);
        } catch (e) { setError("Failed to generate script"); } finally { setIsGeneratingScript(false); }
    };

    const handleGenerateImage = async (index: number) => {
        const scene = scenes[index];
        if (!scene) return;
        if (formData.usePro) { try { // @ts-ignore
            await window.aistudio.openSelectKey(); } catch (e) {} }
        setGeneratingImageIndex(index);
        setError(null);
        try {
            await retryOperation(async () => {
                const base64 = await regenerateFnBSceneImage(formData, scene);
                setScenes(prev => {
                    const newScenes = [...prev];
                    newScenes[index] = { ...newScenes[index], visualKeyframe: base64 };
                    return newScenes;
                });
            }, 3, 2000);
        } catch (e) { setError("Image generation failed"); } finally { setGeneratingImageIndex(null); }
    };

    const handleGenerateVideo = async (index: number) => {
        const scene = scenes[index];
        if (!scene) return;
        try { // @ts-ignore
            if (window.aistudio && window.aistudio.hasSelectedApiKey) { // @ts-ignore
                const hasKey = await window.aistudio.hasSelectedApiKey(); if (!hasKey) { // @ts-ignore
                    await window.aistudio.openSelectKey(); } } } catch (e) {}

        setGeneratingVideoIndex(index);
        setError(null);
        try {
            await retryOperation(async () => {
                const videoUrl = await generateVideoFromScene(`Gourmet Food Ad: ${formData.productName}`, scene.visualKeyframe);
                setScenes(prev => {
                    const newScenes = [...prev];
                    newScenes[index] = { ...newScenes[index], videoUrl: videoUrl };
                    return newScenes;
                });
            }, 3, 2000);
        } catch (e) { setError("Video generation failed."); } finally { setGeneratingVideoIndex(null); }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "atelier-input block w-full";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <ErrorAlert error={error} onClose={() => setError(null)} />
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">FnB Gourmet</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${formData.usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/5'}`}>
                        <div className="flex items-center gap-3"><div className={`w-8 h-8 rounded-full flex items-center justify-center ${formData.usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div><div><p className={`text-xs font-bold ${formData.usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p></div></div>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, usePro: !prev.usePro }))} className={`w-10 h-5 rounded-full relative transition-colors ${formData.usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${formData.usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={ATELIER_LABEL}>1. Food Source</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${productPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                                {productPreview ? <img src={productPreview} className="w-full h-full object-contain p-4" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><CoffeeIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase tracking-widest">The Dish</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('product', e.target.files?.[0])} accept="image/*" />
                            </label>
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${modelPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                                {modelPreview ? <img src={modelPreview} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><UsersIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase tracking-widest">Eater</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('model', e.target.files?.[0])} accept="image/*" />
                            </label>
                        </div>
                    </section>

                    <section>
                        <label className={ATELIER_LABEL}>2. Taste Profile</label>
                        <div className="space-y-4">
                            <CyberDropdown label="Category" value={formData.productCategory} options={FNB_PRODUCT_CATEGORIES} onChange={v => setFormData(prev => ({...prev, productCategory: v}))} />
                            <CyberDropdown label="Texture" value={formData.texture} options={FNB_TEXTURES} onChange={v => setFormData(prev => ({...prev, texture: v}))} />
                        </div>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerateScript} disabled={isGeneratingScript || !formData.productImage} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider transform active:scale-[0.98]">
                        {isGeneratingScript ? <ArrowPathIcon className="w-4 h-4 animate-spin mr-2"/> : <CoffeeIcon className="w-4 h-4 mr-2"/>}
                        {isGeneratingScript ? 'Cooking...' : 'Generate Commercial'}
                    </button>
                </div>
            </div>

            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Gourmet Canvas
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGeneratingScript ? (
                        <div className="h-full flex flex-col items-center justify-center space-y-6">
                             <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white animate-spin"></div></div>
                             <p className="text-xl font-display text-verde-500 tracking-wide uppercase italic">Plating Ideas...</p>
                        </div>
                    ) : scenes.length > 0 ? (
                        <div className="space-y-8 z-10 relative max-w-4xl mx-auto">
                            {scenes.map((scene, idx) => (
                                <div key={scene.id} className="bg-verde-900 rounded-2xl overflow-hidden shadow-2xl border border-white/10">
                                    <div className="flex flex-col md:flex-row">
                                        <div className="w-full md:w-72 h-48 md:h-auto bg-black relative flex-shrink-0 group">
                                            {scene.visualKeyframe ? <img src={`data:image/png;base64,${scene.visualKeyframe}`} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-gray-600"><PhotoIcon className="w-10 h-10 opacity-30" /></div>}
                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                                <button onClick={() => handleGenerateImage(idx)} className="p-3 bg-white text-black rounded-full shadow-lg hover:scale-110 transition-transform"><PhotoIcon className="w-5 h-5"/></button>
                                                {scene.visualKeyframe && <button onClick={() => handleGenerateVideo(idx)} className="p-3 bg-verde-500 text-black rounded-full shadow-lg hover:scale-110 transition-transform"><PlayIcon className="w-5 h-5"/></button>}
                                            </div>
                                        </div>
                                        <div className="p-6 flex-1">
                                            <div className="flex justify-between items-start mb-3"><span className="text-[10px] font-bold text-verde-500 uppercase tracking-widest border border-verde-500/30 px-2 py-1 rounded">SCENE {scene.sceneNumber}</span></div>
                                            <p className="text-sm font-bold text-white mb-3 leading-relaxed">{scene.visual_direction.subject_action}</p>
                                            <div className="bg-verde-800 p-4 rounded-xl border border-white/5"><p className="text-xs italic text-gray-300">"{scene.audio_direction.voiceover_script}"</p></div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center opacity-40">
                            <CoffeeIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Empty Menu</h4>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default FnBStudio;
