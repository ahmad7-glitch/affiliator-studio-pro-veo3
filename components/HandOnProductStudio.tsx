
import React, { useState } from 'react';
import type { Language, Theme, ImageGenerationFormData, HandSkinTone, HandGender, HandCount, LightingMode, CameraAngle, ShotDistance, GeneratedImage, ScriptPlatform, ScriptTone } from '../types';
import { HAND_SKIN_TONES, HAND_GENDERS, HAND_COUNTS, LIGHTING_MODES, CAMERA_ANGLES, SHOT_DISTANCES, BACKGROUND_PRESETS, SCRIPT_PLATFORMS, SCRIPT_TONES } from '../constants';
import { generateProductImages, retryOperation, generateScriptFromImage } from '../services/geminiService';
import { PhotoIcon, SparklesIcon, ArrowPathIcon, ArrowDownTrayIcon, XMarkIcon, ArrowLeftIcon, ArrowRightIcon, DocumentTextIcon } from './icons';
import CyberDropdown from './CyberDropdown';
import BackgroundGalleryModal from './BackgroundGalleryModal';

declare var marked: {
    parse(markdown: string): string;
};

interface HandOnProductStudioProps {
    language: Language;
    theme: Theme;
}

const HandOnProductStudio: React.FC<HandOnProductStudioProps> = ({ language, theme }) => {
    const [formData, setFormData] = useState<ImageGenerationFormData>({
        productName: '',
        productDescription: '',
        keyFeatures: '',
        adjectives: '',
        productImage: null,
        handSkinTone: 'Light',
        handGender: 'Female',
        handCount: '1 Hand',
        lighting: 'Studio Halus (Softbox)',
        cameraAngle: 'Sejajar Mata (Eye Level)',
        shotDistance: 'Jarak Sedang (Medium)',
        backgroundThemes: [BACKGROUND_PRESETS[0]],
        backgroundReferenceImage: null,
        imageCount: 1,
        usePro: false
    });

    const [productPreview, setProductPreview] = useState<string | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [currentPreviewIndex, setCurrentPreviewIndex] = useState(0);
    const [scriptPlatform, setScriptPlatform] = useState<ScriptPlatform>('TikTok');
    const [scriptTone, setScriptTone] = useState<ScriptTone>('Review Jujur');
    const [isGeneratingScript, setIsGeneratingScript] = useState(false);
    const [generatedScript, setGeneratedScript] = useState<string>('');
    const [isGalleryOpen, setIsGalleryOpen] = useState(false);

    const handleImageUpload = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            setFormData(prev => ({ ...prev, productImage: file }));
            setProductPreview(reader.result as string);
        };
        reader.readAsDataURL(file);
    };

    const handleGenerate = async () => {
        if (!formData.productImage) { setError("Please upload a product image."); return; }
        if (formData.usePro) {
             try {
                /* @ts-ignore */
                const hasKey = await window.aistudio.hasSelectedApiKey();
                if (!hasKey) { /* @ts-ignore */ await window.aistudio.openSelectKey(); }
             } catch (e) { console.error("API Key check failed", e); }
        }
        setIsGenerating(true);
        setError(null);
        setGeneratedImages([]);
        try {
            await retryOperation(async () => {
                const images = await generateProductImages(formData);
                setGeneratedImages(images.map((base64, idx) => ({ id: Date.now().toString() + idx, base64 })));
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying... (${attempt}/3)`));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Generation failed.");
        } finally {
            setIsGenerating(false);
            setRetryStatus(null);
        }
    };

    const handleGenerateScript = async () => {
        if (generatedImages.length === 0) return;
        setIsGeneratingScript(true);
        try {
            const script = await generateScriptFromImage(generatedImages[currentPreviewIndex].base64, formData.productName, language === 'ID' ? 'Indonesian' : 'English', scriptTone, scriptPlatform);
            setGeneratedScript(script);
        } catch (e) { console.error(e); } finally { setIsGeneratingScript(false); }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "atelier-input block w-full";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Configuration</h3>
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
                        <label className={ATELIER_LABEL}>1. Product Image</label>
                        <label className={`block w-full aspect-[4/3] rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${productPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                            {productPreview ? <img src={productPreview} className="w-full h-full object-contain p-6" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 group-hover:text-gray-400"><PhotoIcon className="w-8 h-8 mb-3" /><span className="text-[10px] font-bold uppercase tracking-widest">Upload Product</span></div>}
                            <input type="file" className="hidden" onChange={(e) => handleImageUpload(e.target.files?.[0])} accept="image/*" />
                        </label>
                    </section>
                    <section>
                        <label className={ATELIER_LABEL}>2. Hand Details</label>
                        <div className="grid grid-cols-2 gap-3 mb-3">
                            <CyberDropdown label="Skin Tone" value={formData.handSkinTone} options={HAND_SKIN_TONES} onChange={(val) => setFormData(prev => ({...prev, handSkinTone: val as HandSkinTone}))} />
                            <CyberDropdown label="Gender" value={formData.handGender} options={HAND_GENDERS} onChange={(val) => setFormData(prev => ({...prev, handGender: val as HandGender}))} />
                        </div>
                    </section>
                    <section>
                        <label className={ATELIER_LABEL}>3. Studio Setup</label>
                        <div className="space-y-4">
                            <CyberDropdown label="Lighting" value={formData.lighting} options={LIGHTING_MODES} onChange={(val) => setFormData(prev => ({...prev, lighting: val as LightingMode}))} />
                            <CyberDropdown label="Camera Angle" value={formData.cameraAngle} options={CAMERA_ANGLES} onChange={(val) => setFormData(prev => ({...prev, cameraAngle: val as CameraAngle}))} />
                        </div>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerate} disabled={isGenerating || !formData.productImage} className="w-full py-4 bg-gradient-to-r from-verde-500 to-verde-600 hover:from-verde-400 hover:to-verde-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] disabled:opacity-50 transition-all flex items-center justify-center uppercase tracking-wider">
                        {isGenerating ? <ArrowPathIcon className="w-4 h-4 animate-spin mr-2"/> : <SparklesIcon className="w-4 h-4 mr-2"/>}
                        {isGenerating ? 'Rendering...' : 'Generate Photos'}
                    </button>
                </div>
            </div>
            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Hand-on Product Studio
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGenerating ? (
                        <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
                            <div className="relative w-20 h-20">
                                <div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 rounded-full animate-spin"></div>
                                <div className="absolute inset-2 border-r-2 border-b-2 border-white rounded-full animate-spin animation-delay-150"></div>
                            </div>
                            <p className="text-xl font-display text-verde-500 tracking-wide">{retryStatus || 'Creating Magic...'}</p>
                        </div>
                    ) : generatedImages.length > 0 ? (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-6 z-10 relative">
                            {generatedImages.map((img, idx) => (
                                <div key={img.id} onClick={() => { setCurrentPreviewIndex(idx); setIsPreviewOpen(true); }} className="group relative rounded-xl overflow-hidden bg-verde-900 border border-white/10 shadow-2xl cursor-pointer hover:border-verde-500/30 transition-all">
                                    <img src={`data:image/png;base64,${img.base64}`} className="w-full h-full object-cover aspect-square transition-transform duration-700 group-hover:scale-105" />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center z-10 relative opacity-40">
                            <PhotoIcon className="w-16 h-16 text-gray-500 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Empty Studio</h4>
                        </div>
                    )}
                </div>
            </div>
            {isPreviewOpen && generatedImages.length > 0 && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 animate-fade-in" onClick={() => setIsPreviewOpen(false)}>
                    <div className="absolute inset-0 bg-black/95 backdrop-blur-xl" />
                    <div className="relative w-full lg:w-[60vw] h-[90vh] bg-verde-900 border border-white/10 rounded-2xl shadow-2xl flex flex-col lg:flex-row overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="flex-1 relative flex items-center justify-center bg-black p-4 lg:p-8 group">
                             <img src={`data:image/png;base64,${generatedImages[currentPreviewIndex].base64}`} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl ring-1 ring-white/10" />
                             <button onClick={() => setIsPreviewOpen(false)} className="absolute top-4 left-4 p-2 bg-black/50 text-white rounded-full transition-colors border border-white/10 z-50"><XMarkIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="w-full lg:w-80 bg-verde-900 border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col flex-shrink-0">
                            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-verde-900">
                                <h3 className="text-sm font-bold text-white uppercase tracking-widest">Export Options</h3>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                                <button onClick={() => {
                                    const link = document.createElement('a');
                                    link.href = `data:image/png;base64,${generatedImages[currentPreviewIndex].base64}`;
                                    link.download = `verde_studio_${generatedImages[currentPreviewIndex].id}.png`;
                                    link.click();
                                }} className="w-full flex items-center justify-center px-4 py-4 rounded-lg bg-white text-black hover:bg-gray-200 font-bold text-xs uppercase tracking-wider transition-all">
                                    <ArrowDownTrayIcon className="w-4 h-4 mr-2" /> Download Image
                                </button>
                                <div className="pt-6 border-t border-white/10">
                                    <h4 className={ATELIER_LABEL + " text-verde-500"}>AI Copywriter</h4>
                                    <div className="space-y-4 mb-4">
                                        <CyberDropdown label="Platform" value={scriptPlatform} options={SCRIPT_PLATFORMS} onChange={(val) => setScriptPlatform(val as ScriptPlatform)} />
                                        <CyberDropdown label="Tone" value={scriptTone} options={SCRIPT_TONES} onChange={(val) => setScriptTone(val as ScriptTone)} />
                                    </div>
                                    <button onClick={handleGenerateScript} disabled={isGeneratingScript} className="w-full py-4 bg-verde-800 hover:bg-verde-700 text-white rounded-lg text-xs font-bold border border-white/10 flex justify-center items-center uppercase tracking-wider transition-all">
                                        {isGeneratingScript ? <ArrowPathIcon className="w-4 h-4 mr-2 animate-spin"/> : <DocumentTextIcon className="w-4 h-4 mr-2" />}
                                        Generate Caption
                                    </button>
                                    {generatedScript && (
                                         <div className="mt-4 p-4 bg-verde-950 rounded-xl border border-white/10 text-xs font-mono text-gray-300 max-h-40 overflow-y-auto custom-scrollbar leading-relaxed">
                                            <div dangerouslySetInnerHTML={{ __html: marked.parse(generatedScript) }} />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HandOnProductStudio;
