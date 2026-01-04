
import React, { useState, useEffect } from 'react';
import type { Language, Theme, UGCCreatorFormData, UGCScene, GlobalVisualSettings, HandGender, UGCCategory } from '../types';
import { UGC_CATEGORIES, UGC_CREATOR_SHOT_TYPES, UGC_CONTENT_STRUCTURES, UGC_SCRIPT_STYLES, UGC_SCRIPT_DURATIONS, UGC_SCENE_STRATEGIES, UGC_HOOK_TEMPLATES, UGC_MODEL_OUTFITS, UGC_ENVIRONMENT_VIBES, HAND_GENDERS, UGC_TARGET_AUDIENCES } from '../constants';
import { generateUGCScriptAndStoryboard, generateUGCSceneImage, generateVideoFromScene, analyzeUGCContext, retryOperation } from '../services/geminiService';
import { VideoCameraIcon, SparklesIcon, PhotoIcon, ArrowPathIcon, PlayIcon, UsersIcon } from './icons';
import CyberDropdown from './CyberDropdown';
import ErrorAlert from './ErrorAlert';

interface UGCCreatorStudioProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const UGCCreatorStudio: React.FC<UGCCreatorStudioProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [formData, setFormData] = useState<UGCCreatorFormData>({
        productImage: null,
        productName: '',
        productDescription: '',
        modelImage: null,
        modelGender: 'Female',
        modelOutfit: UGC_MODEL_OUTFITS[0].value,
        category: 'Fashion',
        shotType: UGC_CREATOR_SHOT_TYPES[0].value,
        targetAudience: UGC_TARGET_AUDIENCES[0].value,
        backgroundMode: 'ai',
        customBackground: null,
        environmentVibe: UGC_ENVIRONMENT_VIBES[0].value,
        scriptLanguage: 'Bahasa Indonesia',
        contentStructure: UGC_CONTENT_STRUCTURES[0].value,
        scriptStyle: UGC_SCRIPT_STYLES[0].value,
        scriptDuration: UGC_SCRIPT_DURATIONS[0].value,
        sceneStrategy: UGC_SCENE_STRATEGIES[0].value,
        hookTemplate: UGC_HOOK_TEMPLATES[0].value,
        usePro: false
    });

    const [productPreview, setProductPreview] = useState<string | null>(null);
    const [modelPreview, setModelPreview] = useState<string | null>(null);
    const [scenes, setScenes] = useState<UGCScene[]>([]);
    const [globalSettings, setGlobalSettings] = useState<GlobalVisualSettings | null>(null);
    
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
                analyzeUGCContext(file).then(res => {
                    setFormData(prev => ({
                        ...prev,
                        productName: res.productName,
                        productDescription: res.productDescription,
                        targetAudience: res.targetAudience
                    }));
                }).catch(e => console.error("Analysis failed", e));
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
            const { scenes, globalSettings } = await generateUGCScriptAndStoryboard(formData);
            setScenes(scenes);
            setGlobalSettings(globalSettings);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Failed to generate script");
        } finally {
            setIsGeneratingScript(false);
        }
    };

    const handleGenerateImage = async (index: number) => {
        const scene = scenes[index];
        if (!scene) return;
        
        if (formData.usePro) {
             try {
                // @ts-ignore
                const hasKey = await window.aistudio.hasSelectedApiKey();
                if (!hasKey) {
                    // @ts-ignore
                    await window.aistudio.openSelectKey();
                }
             } catch (e) { console.error("API Key check failed", e); }
        }

        setGeneratingImageIndex(index);
        setError(null);
        try {
            await retryOperation(async () => {
                const base64 = await generateUGCSceneImage(formData, scene, globalSettings || undefined);
                setScenes(prev => {
                    const newScenes = [...prev];
                    newScenes[index] = { ...newScenes[index], visualKeyframe: base64 };
                    return newScenes;
                });
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying image... (${attempt}/3)`));
        } catch (e) {
            setError("Failed to generate image");
        } finally {
            setGeneratingImageIndex(null);
            setRetryStatus(null);
        }
    };

    const handleGenerateVideo = async (index: number) => {
        const scene = scenes[index];
        if (!scene) return;

        try { 
            // @ts-ignore
            if (window.aistudio && window.aistudio.hasSelectedApiKey) {
                // @ts-ignore
                const hasKey = await window.aistudio.hasSelectedApiKey();
                if (!hasKey) {
                    // @ts-ignore
                    await window.aistudio.openSelectKey();
                }
            }
        } catch (e) { console.error("API Key check failed", e); }

        setGeneratingVideoIndex(index);
        setError(null);
        setRetryStatus(null);

        const videoPrompt = `
        Cinematic UGC Video.
        Subject: ${formData.productName}. Model: ${formData.modelGender}, Outfit: ${formData.modelOutfit}.
        Action: ${scene.visual_direction.subject_action}.
        Atmosphere: ${scene.visual_direction.lighting_atmosphere}, ${scene.visual_direction.film_look}.
        Camera Movement: ${scene.camera_direction.movement}.
        Quality: Photorealistic, 4k.
        `.trim();

        try {
            await retryOperation(async () => {
                const videoUrl = await generateVideoFromScene(videoPrompt, scene.visualKeyframe);
                setScenes(prev => {
                    const newScenes = [...prev];
                    newScenes[index] = { ...newScenes[index], videoUrl: videoUrl };
                    return newScenes;
                });
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying video... (${attempt}/3)`));
        } catch (e) {
            setError(e instanceof Error ? e.message : "Failed to generate video clip.");
        } finally {
            setGeneratingVideoIndex(null);
            setRetryStatus(null);
        }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "atelier-input block w-full";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <ErrorAlert error={error} onClose={() => setError(null)} />
            
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">UGC Producer</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${formData.usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/5'}`}>
                        <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${formData.usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div>
                            <div><p className={`text-xs font-bold ${formData.usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p></div>
                        </div>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, usePro: !prev.usePro }))} className={`w-10 h-5 rounded-full relative transition-colors ${formData.usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${formData.usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={ATELIER_LABEL}>1. Assets</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${productPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                                {productPreview ? <img src={productPreview} className="w-full h-full object-contain p-4" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><PhotoIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase tracking-widest">Product</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('product', e.target.files?.[0])} accept="image/*" />
                            </label>
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${modelPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                                {modelPreview ? <img src={modelPreview} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><UsersIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase tracking-widest">Model</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('model', e.target.files?.[0])} accept="image/*" />
                            </label>
                        </div>
                        <input type="text" placeholder="Product Name" value={formData.productName} onChange={e => setFormData(prev => ({...prev, productName: e.target.value}))} className={ATELIER_INPUT} />
                    </section>

                    <section>
                        <label className={ATELIER_LABEL}>2. Model & Script</label>
                        <div className="space-y-4">
                            <CyberDropdown label="Outfit" value={formData.modelOutfit} options={UGC_MODEL_OUTFITS} onChange={v => setFormData(prev => ({...prev, modelOutfit: v}))} />
                            <CyberDropdown label="Environment" value={formData.environmentVibe} options={UGC_ENVIRONMENT_VIBES} onChange={v => setFormData(prev => ({...prev, environmentVibe: v}))} />
                            <CyberDropdown label="Strategy" value={formData.contentStructure} options={UGC_CONTENT_STRUCTURES} onChange={v => setFormData(prev => ({...prev, contentStructure: v}))} />
                        </div>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerateScript} disabled={isGeneratingScript || !formData.productImage} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider transform active:scale-[0.98]">
                        {isGeneratingScript ? <ArrowPathIcon className="w-4 h-4 animate-spin mr-2"/> : <VideoCameraIcon className="w-4 h-4 mr-2"/>}
                        {isGeneratingScript ? 'Writing...' : 'Generate Storyboard'}
                    </button>
                </div>
            </div>

            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        UGC Director
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGeneratingScript ? (
                        <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
                            <div className="relative w-20 h-20">
                                <div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 rounded-full animate-spin"></div>
                                <div className="absolute inset-2 border-r-2 border-b-2 border-white rounded-full animate-spin animation-delay-150"></div>
                            </div>
                            <p className="text-xl font-display text-verde-500 tracking-wide uppercase">Drafting Narrative...</p>
                        </div>
                    ) : scenes.length > 0 ? (
                        <div className="space-y-8 z-10 relative max-w-4xl mx-auto">
                            {scenes.map((scene, idx) => (
                                <div key={scene.id} className="bg-verde-900 rounded-2xl overflow-hidden shadow-2xl border border-white/10">
                                    <div className="flex flex-col md:flex-row">
                                        <div className="w-full md:w-72 h-48 md:h-auto bg-black relative flex-shrink-0 group">
                                            {scene.videoUrl ? <video src={scene.videoUrl} controls className="w-full h-full object-cover" /> : scene.visualKeyframe ? <img src={`data:image/png;base64,${scene.visualKeyframe}`} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-gray-600"><PhotoIcon className="w-10 h-10 opacity-30" /></div>}
                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                                <button onClick={() => handleGenerateImage(idx)} className="p-3 bg-white text-black rounded-full shadow-lg hover:scale-110 transition-transform">{generatingImageIndex === idx ? <ArrowPathIcon className="w-5 h-5 animate-spin"/> : <PhotoIcon className="w-5 h-5"/>}</button>
                                                {scene.visualKeyframe && <button onClick={() => handleGenerateVideo(idx)} className="p-3 bg-verde-500 text-black rounded-full shadow-lg hover:scale-110 transition-transform">{generatingVideoIndex === idx ? <ArrowPathIcon className="w-5 h-5 animate-spin"/> : <PlayIcon className="w-5 h-5"/>}</button>}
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
                            <VideoCameraIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Empty Storyboard</h4>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UGCCreatorStudio;
