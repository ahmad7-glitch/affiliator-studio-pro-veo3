
import React, { useState, useEffect } from 'react';
import type { Language, Theme, UGCGeneratorFormData, UGCCategory, UGCGeneratedResult, UGCAspectRatio } from '../types';
import { 
    UGC_CATEGORIES, UGC_STYLE_OPTIONS, UGC_ASPECT_RATIOS, 
    UGC_LOCATIONS, UGC_COLOR_TONES, UGC_CAMERA_ANGLES_OPT, 
    UGC_MODEL_AGES, UGC_MODEL_ETHNICITIES, HAND_GENDERS 
} from '../constants';
import { generateUGCVariations, retryOperation } from '../services/geminiService';
import { PhotoIcon, SparklesIcon, ArrowPathIcon, ArrowDownTrayIcon, XMarkIcon, UsersIcon } from './icons';
import CyberDropdown from './CyberDropdown';

interface UGCReviewStudioProps {
    language: Language;
    theme: Theme;
    globalModel?: File | null;
    globalModelPreview?: string | null;
}

const UGCReviewStudio: React.FC<UGCReviewStudioProps> = ({ language, theme, globalModel, globalModelPreview }) => {
    const [formData, setFormData] = useState<UGCGeneratorFormData>({
        productImages: [null, null, null],
        category: 'Fashion',
        style: UGC_STYLE_OPTIONS['Fashion'][0].value,
        aspectRatio: '9:16',
        cameraAngle: '',
        location: '',
        colorTone: '',
        useModelReference: false,
        modelReferenceImage: null,
        modelGender: 'Female',
        modelEthnicity: 'Asian (Indonesian)',
        modelAge: 'Young Adult',
        usePro: false,
    });

    const [imagePreviews, setImagePreviews] = useState<(string | null)[]>([null, null, null]);
    const [modelRefPreview, setModelRefPreview] = useState<string | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedResults, setGeneratedResults] = useState<UGCGeneratedResult[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);

    useEffect(() => {
        if (globalModel && globalModelPreview && !formData.modelReferenceImage) {
            setFormData(prev => ({ 
                ...prev, 
                useModelReference: true, 
                modelReferenceImage: globalModel 
            }));
            setModelRefPreview(globalModelPreview);
        }
    }, [globalModel, globalModelPreview]);

    useEffect(() => {
        setFormData(prev => ({
            ...prev,
            style: UGC_STYLE_OPTIONS[prev.category][0].value
        }));
    }, [formData.category]);

    const handleProductImageChange = (index: number, file: File | undefined) => {
        if (file) {
            const newImages = [...formData.productImages];
            newImages[index] = file;
            setFormData(prev => ({ ...prev, productImages: newImages }));

            const reader = new FileReader();
            reader.onloadend = () => {
                const newPreviews = [...imagePreviews];
                newPreviews[index] = reader.result as string;
                setImagePreviews(newPreviews);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveProductImage = (index: number) => {
        const newImages = [...formData.productImages];
        newImages[index] = null;
        setFormData(prev => ({ ...prev, productImages: newImages }));

        const newPreviews = [...imagePreviews];
        newPreviews[index] = null;
        setImagePreviews(newPreviews);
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
        if (!formData.productImages[0]) {
            setError("Minimal upload 1 foto produk utama.");
            return;
        }

        if (formData.usePro) {
             try {
                /* @ts-ignore */
                const hasKey = await window.aistudio.hasSelectedApiKey();
                if (!hasKey) { /* @ts-ignore */ await window.aistudio.openSelectKey(); }
             } catch (e) { console.error("API Key check failed", e); }
        }

        setIsGenerating(true);
        setError(null);
        setRetryStatus(null);
        setGeneratedResults([]);

        try {
            await retryOperation(async () => {
                const images = await generateUGCVariations(formData);
                setGeneratedResults(images.map((base64, idx) => ({
                    id: Date.now().toString() + idx,
                    base64
                })));
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying... (${attempt}/3)`));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Gagal membuat variasi foto UGC.");
        } finally {
            setIsGenerating(false);
            setRetryStatus(null);
        }
    };

    const downloadImage = (base64: string, index: number) => {
        const link = document.createElement('a');
        link.href = `data:image/png;base64,${base64}`;
        link.download = `ugc_photo_${formData.category}_${index + 1}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    
    const CYBER_LABEL = "block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <div className="flex-1 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Photo Config</h3>
                </div>
                
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${formData.usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/5'}`}>
                        <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${formData.usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div>
                            <div>
                                <p className={`text-xs font-bold ${formData.usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p>
                            </div>
                        </div>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, usePro: !prev.usePro }))} className={`w-10 h-5 rounded-full relative transition-colors ${formData.usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${formData.usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={CYBER_LABEL}>1. Products (Max 3)</label>
                        <div className="grid grid-cols-3 gap-3">
                            {[0, 1, 2].map((index) => (
                                <div key={index} className="relative group">
                                    <label className={`block w-full aspect-square rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all ${imagePreviews[index] ? 'border-verde-500 bg-verde-800' : 'border-white/10 hover:border-verde-500/50 bg-verde-800'}`}>
                                        {imagePreviews[index] ? (
                                            <img src={imagePreviews[index]!} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500">
                                                <PhotoIcon className="w-6 h-6 mb-1" />
                                                <span className="text-[9px] font-bold uppercase">{index === 0 ? 'Main' : 'Add'}</span>
                                            </div>
                                        )}
                                        <input type="file" className="hidden" onChange={(e) => handleProductImageChange(index, e.target.files?.[0])} accept="image/*" />
                                    </label>
                                    {imagePreviews[index] && (
                                        <button onClick={(e) => { e.preventDefault(); handleRemoveProductImage(index); }} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-sm hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity"><XMarkIcon className="w-3 h-3" /></button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="space-y-4">
                        <label className={CYBER_LABEL}>2. Category & Style</label>
                        <CyberDropdown value={formData.category} options={UGC_CATEGORIES} onChange={(val) => setFormData(prev => ({ ...prev, category: val as UGCCategory }))} />
                        <CyberDropdown value={formData.style} options={UGC_STYLE_OPTIONS[formData.category]} onChange={(val) => setFormData(prev => ({ ...prev, style: val }))} />
                    </section>

                    <section className="space-y-4">
                        <label className={CYBER_LABEL}>3. Custom Identity</label>
                        <div className="flex items-center mb-2">
                            <input type="checkbox" id="useModelRef" checked={formData.useModelReference} onChange={(e) => setFormData(prev => ({ ...prev, useModelReference: e.target.checked }))} className="rounded text-verde-500 focus:ring-verde-500 h-4 w-4 mr-2 bg-verde-800 border-white/10" />
                            <label htmlFor="useModelRef" className="text-xs font-bold text-gray-400">Maintain Face Continuity</label>
                        </div>
                        {formData.useModelReference && (
                            <label className="block w-full rounded-xl border border-dashed border-verde-500/50 bg-verde-500/5 p-4 cursor-pointer hover:bg-verde-500/10 transition-colors">
                                <div className="flex items-center space-x-4">
                                    {modelRefPreview ? <img src={modelRefPreview} className="w-12 h-12 rounded-full object-cover border-2 border-verde-500" /> : <div className="w-12 h-12 rounded-full bg-verde-800 flex items-center justify-center text-verde-500"><UsersIcon className="w-6 h-6" /></div>}
                                    <div className="flex-1">
                                        <p className="text-xs font-bold text-white">Face Reference</p>
                                        <p className="text-[10px] text-gray-500">Inject identity into scenes</p>
                                    </div>
                                </div>
                                <input type="file" className="hidden" onChange={(e) => handleModelRefChange(e.target.files?.[0])} accept="image/*" />
                            </label>
                        )}
                    </section>
                </div>

                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerate} disabled={isGenerating || !formData.productImages[0]} className="w-full py-4 bg-gradient-to-r from-verde-500 to-teal-600 hover:from-verde-400 hover:to-teal-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center uppercase tracking-wider transform active:scale-[0.98]">
                        {isGenerating ? <><ArrowPathIcon className="w-5 h-5 animate-spin mr-2"/>{retryStatus || 'Rendering...'}</> : <><SparklesIcon className="w-5 h-5 mr-2"/>Create Photos</>}
                    </button>
                </div>
            </div>

             <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 flex justify-between items-center bg-verde-950/80 backdrop-blur-md">
                    <h3 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Photo Gallery
                    </h3>
                    <div className="flex items-center space-x-2 bg-verde-900 rounded-full p-1 border border-white/5">
                        {UGC_ASPECT_RATIOS.map(r => (
                            <button key={r} onClick={() => setFormData(prev => ({ ...prev, aspectRatio: r as UGCAspectRatio }))} className={`px-3 py-1.5 text-[10px] rounded-full font-bold transition-all ${formData.aspectRatio === r ? 'bg-verde-500 text-verde-950' : 'text-gray-500 hover:text-gray-300'}`}>{r}</button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    {isGenerating ? (
                         <div className="h-full flex flex-col items-center justify-center space-y-6">
                            <div className="relative w-20 h-20"><div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 animate-spin"></div><div className="absolute inset-4 border-r-2 border-b-2 border-white animate-spin"></div></div>
                            <p className="text-xl font-display text-verde-500 tracking-wide uppercase">{retryStatus || 'Composing Shots...'}</p>
                        </div>
                    ) : generatedResults.length > 0 ? (
                        <div className={`grid gap-6 ${formData.aspectRatio === '9:16' ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2'}`}>
                            {generatedResults.map((result, index) => (
                                <div key={result.id} className="group relative rounded-xl overflow-hidden bg-verde-900 border border-white/10 shadow-2xl transition-all hover:border-verde-500/30">
                                    <div className={`w-full ${formData.aspectRatio === '9:16' ? 'aspect-[9/16]' : formData.aspectRatio === '4:5' ? 'aspect-[4/5]' : 'aspect-square'}`}>
                                        <img src={`data:image/png;base64,${result.base64}`} className="w-full h-full object-cover" />
                                    </div>
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <button onClick={() => downloadImage(result.base64, index)} className="bg-white text-verde-950 rounded-full p-4 shadow-xl transform scale-90 group-hover:scale-100 transition-all"><ArrowDownTrayIcon className="w-6 h-6" /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                         <div className="flex flex-col items-center justify-center h-full text-center opacity-40">
                            <PhotoIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Studio Empty</h4>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UGCReviewStudio;
