
import React, { useState, useEffect } from 'react';
import type { Language, Theme, SkincareFormData, SkincareScene, GlobalVisualSettings, SkincareModeType, HandGender } from '../types';
import { SKINCARE_MODES, SKINCARE_VOCAL_PERSONAS, SKINCARE_WARDROBES, SKINCARE_HAIR_STYLES, SKINCARE_PRODUCT_PHYSICS, SKINCARE_LIGHTING_MOODS, SKINCARE_AUDIO_FOCUS, SKINCARE_AUTHENTICITY, SKINCARE_SKIN_TYPES, SKINCARE_LOCATIONS, SKINCARE_FRAMINGS, SKINCARE_PROBLEM_INTENSITIES, SKINCARE_DREAM_GOALS, SKINCARE_EMOTIONAL_HOOKS } from '../constants';
import { generateSkincareStoryboard, generateSkincareKeyframe, generateVideoFromScene, analyzeSkincareProduct, retryOperation } from '../services/geminiService';
import { SparklesIcon, PhotoIcon, ArrowPathIcon, PlayIcon, UsersIcon, BoltIcon, FireIcon } from './icons';
import CyberDropdown from './CyberDropdown';
import ErrorAlert from './ErrorAlert';

interface SkincareStudioProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const SkincareStudio: React.FC<SkincareStudioProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [formData, setFormData] = useState<SkincareFormData>({
        mode: 'PRO_COMMERCIAL',
        productImage: null,
        productImageB: null,
        modelImage: null,
        productName: '',
        productNameB: '',
        skinType: SKINCARE_SKIN_TYPES[0].value,
        targetProblem: '',
        location: SKINCARE_LOCATIONS[0].value,
        backgroundMode: 'ai',
        customBackground: null,
        framing: SKINCARE_FRAMINGS[0].value,
        language: 'ID',
        usePro: false,
        projectName: '',
        vocalPersona: SKINCARE_VOCAL_PERSONAS[0].value,
        wardrobe: SKINCARE_WARDROBES[0].value,
        hairStyle: SKINCARE_HAIR_STYLES[0].value,
        sceneCount: 5,
        comparisonFocus: '',
        productPhysics: SKINCARE_PRODUCT_PHYSICS[0].value,
        lightingMood: SKINCARE_LIGHTING_MOODS[0].value,
        audioFocus: SKINCARE_AUDIO_FOCUS[0].value,
        authenticityLevel: SKINCARE_AUTHENTICITY[0].value,
        problemIntensity: SKINCARE_PROBLEM_INTENSITIES[0].value,
        dreamStateGoal: SKINCARE_DREAM_GOALS[0].value,
        emotionalHook: SKINCARE_EMOTIONAL_HOOKS[0].value
    });

    const [productPreview, setProductPreview] = useState<string | null>(null);
    const [modelPreview, setModelPreview] = useState<string | null>(null);
    const [scenes, setScenes] = useState<SkincareScene[]>([]);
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
                analyzeSkincareProduct(file).then(res => {
                    setFormData(prev => ({ ...prev, productName: res.productName }));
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
            const { scenes } = await generateSkincareStoryboard(formData);
            setScenes(scenes);
        } catch (e) { setError("Failed to generate script"); } finally { setIsGeneratingScript(false); }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "atelier-input block w-full";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <ErrorAlert error={error} onClose={() => setError(null)} />
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Skincare Pro</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className="flex overflow-x-auto gap-2 pb-2 custom-scrollbar">
                        {SKINCARE_MODES.map(m => (
                            <button key={m.id} onClick={() => setFormData(prev => ({...prev, mode: m.id as SkincareModeType}))} className={`flex-shrink-0 px-3 py-2 rounded-lg text-[10px] font-bold border transition-all ${formData.mode === m.id ? 'bg-verde-500 text-verde-950 border-verde-500 shadow-[0_0_15px_rgba(16,185,129,0.4)]' : 'bg-verde-800 border-white/10 text-gray-400'}`}>{m.label}</button>
                        ))}
                    </div>
                    <section>
                        <label className={ATELIER_LABEL}>1. Product Assets</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${productPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                                {productPreview ? <img src={productPreview} className="w-full h-full object-contain p-4" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><PhotoIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Product</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('product', e.target.files?.[0])} accept="image/*" />
                            </label>
                            <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${modelPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                                {modelPreview ? <img src={modelPreview} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-600 group-hover:text-gray-400"><UsersIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Model</span></div>}
                                <input type="file" className="hidden" onChange={(e) => handleImageUpload('model', e.target.files?.[0])} accept="image/*" />
                            </label>
                        </div>
                        <input type="text" placeholder="Brand & Product Name" value={formData.productName} onChange={e => setFormData(prev => ({...prev, productName: e.target.value}))} className={ATELIER_INPUT} />
                    </section>
                    <section>
                        <label className={ATELIER_LABEL}>2. Parameters</label>
                        <div className="space-y-4">
                            <CyberDropdown label="Vocal Persona" value={formData.vocalPersona} options={SKINCARE_VOCAL_PERSONAS} onChange={v => setFormData(prev => ({...prev, vocalPersona: v}))} />
                            <CyberDropdown label="Lighting Mood" value={formData.lightingMood || ''} options={SKINCARE_LIGHTING_MOODS} onChange={v => setFormData(prev => ({...prev, lightingMood: v}))} />
                        </div>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerateScript} disabled={isGeneratingScript || !formData.productImage} className="w-full py-4 bg-gradient-to-r from-verde-500 to-verde-600 hover:from-verde-400 hover:to-verde-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider">
                        {isGeneratingScript ? <ArrowPathIcon className="w-5 h-5 animate-spin mr-2"/> : <BoltIcon className="w-5 h-5 mr-2"/>}
                        {isGeneratingScript ? 'Directing...' : 'Generate Storyboard'}
                    </button>
                </div>
            </div>
            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Skincare Storyboard
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGeneratingScript ? (
                        <div className="h-full flex flex-col items-center justify-center space-y-6">
                             <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 rounded-full animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white rounded-full animate-spin animation-delay-150"></div></div>
                             <p className="text-xl font-display text-verde-500 tracking-wide">Crafting Narrative...</p>
                        </div>
                    ) : scenes.length > 0 ? (
                        <div className="space-y-8 z-10 relative max-w-4xl mx-auto">
                            {scenes.map((scene, idx) => (
                                <div key={scene.id} className="bg-verde-900 rounded-2xl overflow-hidden shadow-2xl border border-white/10">
                                    <div className="flex flex-col md:flex-row">
                                        <div className="w-full md:w-72 h-48 md:h-auto bg-black relative flex-shrink-0 group">
                                            {scene.visualKeyframe ? <img src={`data:image/png;base64,${scene.visualKeyframe}`} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-gray-600"><PhotoIcon className="w-10 h-10 opacity-30" /></div>}
                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                <button className="p-3 bg-white text-black rounded-full shadow-lg hover:scale-110 transition-transform"><PhotoIcon className="w-5 h-5"/></button>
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
                            <SparklesIcon className="w-16 h-16 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Ready to Direct</h4>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SkincareStudio;
