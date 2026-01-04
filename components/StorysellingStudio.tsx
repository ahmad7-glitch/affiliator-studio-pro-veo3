
import React, { useState, useEffect } from 'react';
import type { Language, Theme, StorysellingFormData, UGCScene, StorysellingFramework, StorysellingHook, StoryMood, StorySetting, UGCScriptDuration, HandGender } from '../types';
import { STORYSELLING_FRAMEWORKS, STORYSELLING_HOOKS, STORY_MOOD, STORY_SETTINGS, UGC_SCRIPT_DURATIONS, HAND_GENDERS } from '../constants';
import { generateStorysellingContent, generateStorySceneImage, generateVideoFromScene, retryOperation } from '../services/geminiService';
import { RocketLaunchIcon, SparklesIcon, PhotoIcon, ArrowPathIcon, PlayIcon, UsersIcon } from './icons';
import CyberDropdown from './CyberDropdown';
import ErrorAlert from './ErrorAlert';

interface StorysellingStudioProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const StorysellingStudio: React.FC<StorysellingStudioProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [formData, setFormData] = useState<StorysellingFormData>({
        productImage: null,
        modelImage: null,
        productName: '',
        productDescription: '',
        modelGender: 'Female',
        isHijabModel: false,
        modelOutfit: 'Casual',
        storySetting: STORY_SETTINGS[0].value,
        targetAudience: 'General',
        framework: STORYSELLING_FRAMEWORKS[0].value,
        hookType: STORYSELLING_HOOKS[0].value,
        painPoint: '',
        desiredState: '',
        mood: STORY_MOOD[0].value,
        language: 'Bahasa Indonesia',
        duration: UGC_SCRIPT_DURATIONS[1].value,
        usePro: false,
        projectName: ''
    });

    const [productPreview, setProductPreview] = useState<string | null>(null);
    const [modelPreview, setModelPreview] = useState<string | null>(null);
    const [scenes, setScenes] = useState<UGCScene[]>([]);
    
    const [isGeneratingScript, setIsGeneratingScript] = useState(false);
    const [generatingImageIndex, setGeneratingImageIndex] = useState<number | null>(null);
    const [generatingVideoIndex, setGeneratingVideoIndex] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);

    // Auto-inject Global Cast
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
            const scenes = await generateStorysellingContent(formData);
            setScenes(scenes);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Failed to generate script");
        } finally {
            setIsGeneratingScript(false);
        }
    };

    const handleGenerateImage = async (index: number) => {
        const scene = scenes[index];
        if (!scene) return;
        if (formData.usePro) { try { /* @ts-ignore */ await window.aistudio.openSelectKey(); } catch (e) {} }

        setGeneratingImageIndex(index);
        setError(null);
        try {
            await retryOperation(async () => {
                const base64 = await generateStorySceneImage(formData, scene);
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

        // API Key Check for Veo (Strict)
        try { 
            // @ts-ignore
            if (window.aistudio && window.aistudio.hasSelectedApiKey) {
                // @ts-ignore
                const hasKey = await window.aistudio.hasSelectedApiKey();
                if (!hasKey) {
                    // @ts-ignore
                    await window.aistudio.openSelectKey();
                    // @ts-ignore
                    const keyAfterPrompt = await window.aistudio.hasSelectedApiKey();
                    if (!keyAfterPrompt) {
                        setError("API Key Required: You must select a paid API key project to use Veo video generation.");
                        return;
                    }
                }
            }
        } catch (e) { console.error("API Key check failed", e); return; }

        setGeneratingVideoIndex(index);
        setError(null);
        setRetryStatus(null);

        const videoPrompt = `
        Cinematic Storytelling.
        Subject: ${formData.productName}. Character in ${formData.storySetting}.
        Action: ${scene.visual_direction.subject_action}.
        Atmosphere: ${scene.visual_direction.lighting_atmosphere}, ${scene.visual_direction.film_look}, ${formData.mood}.
        Camera Movement: ${scene.camera_direction.movement}, ${scene.camera_direction.angle}.
        Quality: Photorealistic, 4k, emotional depth.
        `.trim();

        try {
            await retryOperation(async () => {
                const videoUrl = await generateVideoFromScene(
                    videoPrompt,
                    scene.visualKeyframe
                );
                setScenes(prev => {
                    const newScenes = [...prev];
                    newScenes[index] = { ...newScenes[index], videoUrl: videoUrl };
                    return newScenes;
                });
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying video... (${attempt}/3)`));
        } catch (e) {
            console.error(e);
            setError(e instanceof Error ? e.message : "Failed to generate video clip.");
        } finally {
            setGeneratingVideoIndex(null);
            setRetryStatus(null);
        }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "block w-full bg-obsidian-800 border border-white/10 rounded-lg px-4 py-3.5 text-xs text-white focus:border-gold-500/50 focus:ring-1 focus:ring-gold-500/20 transition-all outline-none placeholder-gray-600";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-obsidian-950 text-white">
            <ErrorAlert error={error} onClose={() => setError(null)} />
            
            {/* Config Panel */}
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-obsidian-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-obsidian-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Story Config</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    {/* Pro Toggle */}
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-500 ${formData.usePro ? 'bg-gold-500/10 border-gold-500/30' : 'bg-obsidian-800 border-white/10'}`}>
                        <div className="flex items-center gap-3"><div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-lg ${formData.usePro ? 'bg-gold-500 text-obsidian-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div><div><p className={`text-xs font-bold ${formData.usePro ? 'text-gold-400' : 'text-gray-400'}`}>Pro Mode</p></div></div>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, usePro: !prev.usePro }))} className={`w-10 h-5 rounded-full relative transition-colors ${formData.usePro ? 'bg-gold-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${formData.usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={ATELIER_LABEL}>1. Assets</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${productPreview ? 'border-gold-500/50 bg-obsidian-800' : 'border-white/10 hover:border-white/20 bg-obsidian-800'}`}>
                                {productPreview ? <img src={productPreview} className="w-full h-full object-contain p-4" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><PhotoIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase tracking-widest">Product</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('product', e.target.files?.[0])} accept="image/*" />
                            </label>
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${modelPreview ? 'border-gold-500/50 bg-obsidian-800' : 'border-white/10 hover:border-white/20 bg-obsidian-800'}`}>
                                {modelPreview ? <img src={modelPreview} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><UsersIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Person</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('model', e.target.files?.[0])} accept="image/*" />
                            </label>
                        </div>
                        <input type="text" placeholder="Product Name" value={formData.productName} onChange={e => setFormData(prev => ({...prev, productName: e.target.value}))} className={ATELIER_INPUT} />
                    </section>

                    <section>
                        <label className={ATELIER_LABEL}>2. Story Arc</label>
                        <div className="space-y-4">
                            <CyberDropdown label="Framework" value={formData.framework} options={STORYSELLING_FRAMEWORKS} onChange={v => setFormData(prev => ({...prev, framework: v}))} />
                            <CyberDropdown label="Hook" value={formData.hookType} options={STORYSELLING_HOOKS} onChange={v => setFormData(prev => ({...prev, hookType: v}))} />
                        </div>
                        <div className="mt-4">
                            <label className="text-[9px] text-gray-500 font-bold mb-1 block">Pain Point (Enemy)</label>
                            <input type="text" value={formData.painPoint} onChange={e => setFormData(prev => ({...prev, painPoint: e.target.value}))} className={ATELIER_INPUT} />
                        </div>
                    </section>

                    <section>
                        <label className={ATELIER_LABEL}>3. Direction</label>
                        <div className="space-y-4">
                            <CyberDropdown label="Setting" value={formData.storySetting} options={STORY_SETTINGS} onChange={v => setFormData(prev => ({...prev, storySetting: v}))} />
                            <CyberDropdown label="Mood" value={formData.mood} options={STORY_MOOD} onChange={v => setFormData(prev => ({...prev, mood: v}))} />
                        </div>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-obsidian-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerateScript} disabled={isGeneratingScript || !formData.productImage} className="w-full py-4 bg-gradient-to-r from-gold-500 to-gold-600 hover:from-gold-400 hover:to-gold-500 text-obsidian-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(212,175,55,0.3)] disabled:opacity-50 disabled:shadow-none transition-all flex items-center justify-center uppercase tracking-wider transform active:scale-[0.98]">
                        {isGeneratingScript ? <ArrowPathIcon className="w-4 h-4 animate-spin mr-2"/> : <RocketLaunchIcon className="w-4 h-4 mr-2"/>}
                        {isGeneratingScript ? 'Writing Story...' : 'Generate Storyboard'}
                    </button>
                </div>
            </div>

            {/* Scenes Panel */}
            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-obsidian-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-obsidian-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)] mr-3"></span>
                        Storyline
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-obsidian-950 relative">
                    {/* Background Pattern */}
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>

                    {isGeneratingScript ? (
                        <div className="h-full flex flex-col items-center justify-center text-center space-y-6 z-10 relative">
                            <div className="relative w-20 h-20">
                                <div className="absolute inset-0 border-t-2 border-l-2 border-gold-500 rounded-full animate-spin"></div>
                                <div className="absolute inset-2 border-r-2 border-b-2 border-white rounded-full animate-spin animation-delay-150"></div>
                            </div>
                            <p className="text-xl font-display text-gold-500 tracking-wide">Crafting Narrative...</p>
                        </div>
                    ) : scenes.length > 0 ? (
                        <div className="space-y-8 z-10 relative max-w-4xl mx-auto">
                            {scenes.map((scene, idx) => (
                                <div key={scene.id} className="bg-obsidian-900 rounded-2xl overflow-hidden shadow-2xl border border-white/10">
                                    <div className="flex flex-col md:flex-row">
                                        <div className="w-full md:w-72 h-48 md:h-auto bg-black relative flex-shrink-0 group">
                                            {scene.videoUrl ? (
                                                <video src={scene.videoUrl} controls className="w-full h-full object-cover" />
                                            ) : scene.visualKeyframe ? (
                                                <img src={`data:image/png;base64,${scene.visualKeyframe}`} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-600">
                                                    <PhotoIcon className="w-10 h-10 opacity-30" />
                                                </div>
                                            )}
                                            
                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                                <button onClick={() => handleGenerateImage(idx)} className="p-3 bg-white text-black rounded-full shadow-lg hover:scale-110 transition-transform">
                                                    {generatingImageIndex === idx ? <ArrowPathIcon className="w-5 h-5 animate-spin"/> : <PhotoIcon className="w-5 h-5"/>}
                                                </button>
                                                {scene.visualKeyframe && (
                                                    <button onClick={() => handleGenerateVideo(idx)} className="p-3 bg-brand-600 text-white rounded-full shadow-lg hover:scale-110 transition-transform">
                                                        {generatingVideoIndex === idx ? <ArrowPathIcon className="w-5 h-5 animate-spin"/> : <PlayIcon className="w-5 h-5"/>}
                                                    </button>
                                                )}
                                            </div>
                                            {retryStatus && (generatingImageIndex === idx || generatingVideoIndex === idx) && <div className="absolute bottom-2 left-0 right-0 text-center text-[10px] text-white font-bold bg-black/70 py-1 backdrop-blur-sm">{retryStatus}</div>}
                                        </div>
                                        <div className="p-6 flex-1">
                                            <div className="flex justify-between items-start mb-3">
                                                <span className="text-[10px] font-bold text-gold-500 uppercase tracking-widest border border-gold-500/30 px-2 py-1 rounded">SCENE {scene.sceneNumber}</span>
                                            </div>
                                            <p className="text-sm font-bold text-white mb-3 leading-relaxed">{scene.visual_direction.subject_action}</p>
                                            <div className="bg-obsidian-800 p-4 rounded-xl border border-white/5 mb-3">
                                                <p className="text-xs italic text-gray-300 font-medium">"{scene.audio_direction.voiceover_script}"</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center z-10 relative opacity-40">
                            <RocketLaunchIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Empty Storyboard</h4>
                            <p className="text-sm text-gray-500">Create your story to begin.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default StorysellingStudio;
