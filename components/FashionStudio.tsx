
import React, { useState, useEffect } from 'react';
import type { Language, Theme, FashionStudioFormData, FashionScene, FashionMode, UGCAspectRatio, FashionModelBodyType, HandGender, UGCModelAge, FashionGarmentSlot, FashionGarmentType, FashionPosePreset, FashionFraming, FashionClothingFit, FashionTuckStyle, UGCContentStructure, UGCScriptStyle, FashionCinematicMove, VideoMood } from '../types';
import { FASHION_BODY_TYPES, FASHION_GARMENT_TYPES, FASHION_POSE_PRESETS, FASHION_FRAMING, FASHION_CLOTHING_FITS, FASHION_TUCK_STYLES, FASHION_LOCATIONS, FASHION_CINEMATIC_MOVES, VIDEO_MOODS, UGC_CONTENT_STRUCTURES, UGC_SCRIPT_STYLES, UGC_TARGET_AUDIENCES, HAND_GENDERS, UGC_ASPECT_RATIOS, UGC_MODEL_AGES, UGC_MODEL_ETHNICITIES } from '../constants';
import { generateFashionVariations, generateFashionUGC, generateFashionCinematic, regenerateFashionSceneImage, analyzeFashionItem, retryOperation } from '../services/geminiService';
import { CameraIcon, SparklesIcon, PhotoIcon, ArrowPathIcon, ArrowDownTrayIcon, XMarkIcon, PlayIcon, ArrowLeftIcon, ArrowRightIcon, UsersIcon } from './icons';
import CyberDropdown from './CyberDropdown';
import ScenePreviewModal from './ScenePreviewModal';

interface FashionStudioProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const FashionStudio: React.FC<FashionStudioProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [activeMode, setActiveMode] = useState<FashionMode>('lookbook');
    const [formData, setFormData] = useState<FashionStudioFormData>({
        garments: [{ id: '1', file: null, type: 'Top (Atasan)' }],
        useModelReference: false,
        modelReferenceImage: null,
        modelGender: 'Female',
        modelEthnicity: 'Asian (Indonesian)',
        modelAge: 'Young Adult',
        modelBodyType: 'Standard',
        location: 'Studio Polos (White)',
        posePreset: 'Catalog Front (Standar)',
        framing: 'Full Body',
        clothingFit: 'Regular Fit',
        tuckStyle: 'Untucked (Keluar)',
        aspectRatio: '9:16',
        contentStructure: UGC_CONTENT_STRUCTURES[0].value,
        scriptStyle: UGC_SCRIPT_STYLES[0].value,
        targetAudience: UGC_TARGET_AUDIENCES[0].value,
        scriptLanguage: 'Bahasa Indonesia',
        cinematicMove: 'Slow Motion Walk',
        cinematicMood: VIDEO_MOODS[0].value,
        usePro: false
    });

    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedImages, setGeneratedImages] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);
    const [garmentPreview, setGarmentPreview] = useState<string | null>(null);
    const [modelRefPreview, setModelRefPreview] = useState<string | null>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [currentPreviewIndex, setCurrentPreviewIndex] = useState(0);

    useEffect(() => {
        if (globalModel && globalModelPreview && !formData.modelReferenceImage) {
            setFormData(prev => ({ ...prev, useModelReference: true, modelReferenceImage: globalModel }));
            setModelRefPreview(globalModelPreview);
        }
    }, [globalModel, globalModelPreview]);

    const handleGarmentUpload = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            setGarmentPreview(reader.result as string);
            setFormData(prev => {
                const newGarments = [...prev.garments];
                newGarments[0].file = file;
                return { ...prev, garments: newGarments };
            });
            analyzeFashionItem(file).then(desc => {
                setFormData(prev => {
                    const newGarments = [...prev.garments];
                    newGarments[0].description = desc;
                    return { ...prev, garments: newGarments };
                });
            });
        };
        reader.readAsDataURL(file);
    };

    const handleModelRefChange = (file: File | undefined) => {
        if (file) {
            setFormData(prev => ({ ...prev, modelReferenceImage: file }));
            const reader = new FileReader();
            reader.onloadend = () => setModelRefPreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handleGenerate = async () => {
        if (!formData.garments[0].file) { setError("Upload garment first."); return; }
        if (formData.usePro) {
            try {
                /* @ts-ignore */
                const hasKey = await window.aistudio.hasSelectedApiKey();
                if (!hasKey) { /* @ts-ignore */ await window.aistudio.openSelectKey(); }
            } catch (e) {}
        }

        setIsGenerating(true);
        setError(null);
        setRetryStatus(null);

        try {
            await retryOperation(async () => {
                const imgs = await generateFashionVariations(formData);
                setGeneratedImages(imgs);
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying... (${attempt}/3)`));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Generation failed.");
        } finally {
            setIsGenerating(false);
            setRetryStatus(null);
        }
    };

    const downloadImage = (base64: string, index: number) => {
        const link = document.createElement('a');
        link.href = `data:image/png;base64,${base64}`;
        link.download = `fashion_${activeMode}_${index}.png`;
        link.click();
    };

    const openPreview = (index: number) => { setCurrentPreviewIndex(index); setIsPreviewOpen(true); };
    const closePreview = () => setIsPreviewOpen(false);
    const goToPrevious = () => setCurrentPreviewIndex(prev => (prev > 0 ? prev - 1 : generatedImages.length - 1));
    const goToNext = () => setCurrentPreviewIndex(prev => (prev < generatedImages.length - 1 ? prev + 1 : 0));

    const CYBER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Fashion Studio</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className="flex bg-verde-800 p-1 rounded-xl border border-white/5">
                        {(['lookbook', 'ugc_host', 'cinematic'] as FashionMode[]).map(m => (
                            <button key={m} onClick={() => setActiveMode(m)} className={`flex-1 py-2 text-[10px] font-bold rounded-lg uppercase transition-all ${activeMode === m ? 'bg-verde-500 text-verde-950 shadow' : 'text-gray-500 hover:text-white'}`}>{m.replace('_', ' ')}</button>
                        ))}
                    </div>

                    <section>
                        <label className={CYBER_LABEL}>1. Garment</label>
                        <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${garmentPreview ? 'border-verde-500 bg-verde-800' : 'border-white/10 hover:border-verde-500/50 bg-verde-800'}`}>
                            {garmentPreview ? <img src={garmentPreview} className="w-full h-full object-contain p-4" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500"><CameraIcon className="w-8 h-8 mb-2" /><span className="text-[10px] font-bold uppercase">Upload Cloth</span></div>}
                            <input type="file" className="hidden" onChange={(e) => handleGarmentUpload(e.target.files?.[0])} accept="image/*" />
                        </label>
                    </section>

                    <section>
                        <label className={CYBER_LABEL}>2. Model Continuity</label>
                        <div className="flex items-center mb-4">
                            <input type="checkbox" id="useModelRef" checked={formData.useModelReference} onChange={(e) => setFormData(prev => ({ ...prev, useModelReference: e.target.checked }))} className="rounded text-verde-500 focus:ring-verde-500 h-4 w-4 mr-2 bg-verde-800 border-white/10" />
                            <label htmlFor="useModelRef" className="text-xs font-bold text-gray-400">Lock Face Identity</label>
                        </div>
                        {formData.useModelReference && (
                            <label className="block w-full rounded-xl border border-dashed border-verde-500/50 bg-verde-500/5 p-4 cursor-pointer hover:bg-verde-500/10 transition-colors">
                                <div className="flex items-center space-x-4">
                                    {modelRefPreview ? <img src={modelRefPreview} className="w-12 h-12 rounded-full object-cover border-2 border-verde-500" /> : <div className="w-12 h-12 rounded-full bg-verde-800 flex items-center justify-center text-verde-500"><UsersIcon className="w-6 h-6" /></div>}
                                    <div className="flex-1">
                                        <p className="text-xs font-bold text-white">Face Reference</p>
                                        <p className="text-[10px] text-gray-500">Inject into AI generation</p>
                                    </div>
                                </div>
                                <input type="file" className="hidden" onChange={(e) => handleModelRefChange(e.target.files?.[0])} accept="image/*" />
                            </label>
                        )}
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerate} disabled={isGenerating} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider">
                        {isGenerating ? <ArrowPathIcon className="w-5 h-5 animate-spin mr-2"/> : <SparklesIcon className="w-5 h-5 mr-2"/>}
                        {isGenerating ? 'Designing...' : 'Generate Look'}
                    </button>
                </div>
            </div>

            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Fashion Canvas
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGenerating ? (
                        <div className="h-full flex flex-col items-center justify-center space-y-6">
                            <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white animate-spin"></div></div>
                            <p className="text-xl font-display text-verde-500 tracking-wide uppercase">{retryStatus || 'Crafting Ensemble...'}</p>
                        </div>
                    ) : generatedImages.length > 0 ? (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                            {generatedImages.map((img, idx) => (
                                <div key={idx} onClick={() => openPreview(idx)} className="group relative rounded-xl overflow-hidden bg-verde-900 border border-white/10 shadow-2xl cursor-pointer aspect-[9/16] hover:border-verde-500/30 transition-all">
                                    <img src={`data:image/png;base64,${img}`} className="w-full h-full object-cover" />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center opacity-40">
                            <CameraIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Studio Empty</h4>
                        </div>
                    )}
                </div>
            </div>

            {isPreviewOpen && generatedImages.length > 0 && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 animate-fade-in" onClick={closePreview}>
                    <div className="absolute inset-0 bg-black/95 backdrop-blur-xl" />
                    <div className="relative w-full max-w-6xl h-[90vh] flex flex-col items-center justify-center" onClick={e => e.stopPropagation()}>
                        <img src={`data:image/png;base64,${generatedImages[currentPreviewIndex]}`} className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl" />
                        <button onClick={goToPrevious} className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 text-white rounded-full"><ArrowLeftIcon className="w-6 h-6" /></button>
                        <button onClick={goToNext} className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 text-white rounded-full"><ArrowRightIcon className="w-6 h-6" /></button>
                        <div className="mt-8 flex gap-4">
                             <button onClick={() => downloadImage(generatedImages[currentPreviewIndex], currentPreviewIndex)} className="flex items-center px-8 py-3 bg-white text-verde-950 rounded-full font-bold shadow-xl hover:scale-105 transition-transform uppercase tracking-wider text-xs"><ArrowDownTrayIcon className="w-5 h-5 mr-2" /> Download</button>
                             <button onClick={closePreview} className="flex items-center px-8 py-3 bg-verde-800 text-white rounded-full font-bold border border-white/10 hover:bg-verde-700 transition-all uppercase tracking-wider text-xs">Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FashionStudio;
