
import React, { useState } from 'react';
import type { Language, Theme, ProductInRoomFormData, ProductPlacement, RoomType, InteriorStyle, RoomSellingAngle, UGCScriptStyle, ScriptTone, CinematicShot, SceneScriptItem } from '../types';
import { PRODUCT_PLACEMENTS, ROOM_TYPES, INTERIOR_STYLES, LIGHTING_MODES, ROOM_SELLING_ANGLES, UGC_SCRIPT_STYLES, SCRIPT_TONES, LANGUAGES, GEMINI_VOICES } from '../constants';
import { generateProductInRoomScenes, analyzeProductForRoom, generateProductInRoomScript, generateTextToSpeech, retryOperation } from '../services/geminiService';
import { CubeIcon, SparklesIcon, PhotoIcon, ArrowPathIcon, ArrowDownTrayIcon, XMarkIcon, DocumentTextIcon, VideoCameraIcon, SpeakerWaveIcon, PlayIcon } from './icons';
import CyberDropdown from './CyberDropdown';
import ErrorAlert from './ErrorAlert';

interface ProductInRoomStudioProps {
    language: Language;
    theme: Theme;
}

const ProductInRoomStudio: React.FC<ProductInRoomStudioProps> = ({ language, theme }) => {
    const [formData, setFormData] = useState<ProductInRoomFormData>({
        productImage: null,
        productName: '',
        productDescription: '',
        placement: PRODUCT_PLACEMENTS[0].value,
        roomType: ROOM_TYPES[0].value,
        interiorStyle: INTERIOR_STYLES[0].value,
        customInteriorStyle: '',
        lighting: LIGHTING_MODES[0].value,
        backgroundMode: 'ai',
        backgroundReferenceImage: null,
        sceneCount: 3,
        usePro: false
    });

    const [productPreview, setProductPreview] = useState<string | null>(null);
    const [bgRefPreview, setBgRefPreview] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [scenes, setScenes] = useState<CinematicShot[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [retryStatus, setRetryStatus] = useState<string | null>(null);

    const [isGeneratingScript, setIsGeneratingScript] = useState(false);
    const [scriptItems, setScriptItems] = useState<SceneScriptItem[]>([]);
    const [scriptSettings, setScriptSettings] = useState({
        sellingAngle: 'Softselling',
        targetPersona: 'Home Owner',
        scriptStyle: 'Santai & Akrab (Bestie)',
        scriptTone: 'Soft Selling / Storytelling',
        voice: 'Puck',
        language: 'ID'
    });

    const handleImageUpload = (type: 'product' | 'bgRef', file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            if (type === 'product') {
                setFormData(prev => ({ ...prev, productImage: file }));
                setProductPreview(reader.result as string);
                setIsAnalyzing(true);
                analyzeProductForRoom(file).then(res => {
                    setFormData(prev => ({
                        ...prev,
                        productName: res.productName || '',
                        productDescription: res.productDescription || '',
                    }));
                }).finally(() => setIsAnalyzing(false));
            } else {
                setFormData(prev => ({ ...prev, backgroundReferenceImage: file }));
                setBgRefPreview(reader.result as string);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleGenerateScenes = async () => {
        if (!formData.productImage) { setError("Upload product first."); return; }
        
        // Mandatory API Key Selection Check for High-Quality Image Generation
        if (formData.usePro) {
            try {
                // @ts-ignore
                if (window.aistudio && window.aistudio.hasSelectedApiKey) {
                    // @ts-ignore
                    const hasKey = await window.aistudio.hasSelectedApiKey();
                    if (!hasKey) {
                        // @ts-ignore
                        await window.aistudio.openSelectKey();
                        // Guidelines: assume key selection was successful after triggering openSelectKey()
                    }
                }
            } catch (e) {
                console.error("API Key check failed", e);
            }
        }

        setIsGenerating(true);
        setError(null);
        setScenes([]);
        setRetryStatus(null);

        try {
            await retryOperation(async () => {
                const results = await generateProductInRoomScenes(formData);
                setScenes(results);
            }, 3, 2000, (attempt) => setRetryStatus(`Retrying... (${attempt}/3)`));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Scene generation failed.");
        } finally {
            setIsGenerating(false);
            setRetryStatus(null);
        }
    };

    const handleGenerateScript = async () => {
        if (scenes.length === 0) return;
        setIsGeneratingScript(true);
        try {
            const items = await generateProductInRoomScript(
                formData.productName, 
                formData.roomType, 
                { ...scriptSettings, language: scriptSettings.language as Language }, 
                scenes.length
            );
            setScriptItems(items);
        } catch (e) {
            console.error(e);
            setError("Failed to generate script.");
        } finally {
            setIsGeneratingScript(false);
        }
    };

    const handleGenerateAudio = async (index: number, text: string) => {
        if (!text) return;
        setScriptItems(prev => prev.map((it, i) => i === index ? { ...it, isLoadingAudio: true } : it));
        try {
            const base64 = await generateTextToSpeech(text, scriptSettings.voice, 1);
            setScriptItems(prev => prev.map((it, i) => i === index ? { ...it, audioBase64: base64, isLoadingAudio: false } : it));
        } catch (e) {
            console.error(e);
            setScriptItems(prev => prev.map((it, i) => i === index ? { ...it, isLoadingAudio: false } : it));
            setError("Failed to generate speech.");
        }
    };

    const playPcmAudio = async (base64: string) => {
        try {
            const binaryString = atob(base64);
            const len = binaryString.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            const dataInt16 = new Int16Array(bytes.buffer);
            const frameCount = dataInt16.length;
            const audioBuffer = audioCtx.createBuffer(1, frameCount, 24000);
            const channelData = audioBuffer.getChannelData(0);
            for (let i = 0; i < frameCount; i++) {
                channelData[i] = dataInt16[i] / 32768.0;
            }
            const source = audioCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioCtx.destination);
            source.start();
        } catch (e) {
            console.error("Audio Playback Error", e);
            setError("Failed to play audio.");
        }
    };

    const ATELIER_LABEL = "block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3";
    const ATELIER_INPUT = "atelier-input block w-full";

    return (
        <div className="flex flex-col lg:flex-row h-full relative overflow-y-auto lg:overflow-hidden bg-verde-950 text-white">
            <ErrorAlert error={error} onClose={() => setError(null)} />
            
            {/* Config Panel */}
            <div className="flex-shrink-0 lg:w-[420px] lg:flex-none order-1 lg:order-2 bg-verde-900 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col lg:overflow-hidden lg:h-full z-10 shadow-xl">
                <div className="p-6 border-b border-white/10 bg-verde-900/50 backdrop-blur-md">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">Interior Director</h3>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 space-y-8">
                    <div className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-300 ${formData.usePro ? 'bg-verde-500/10 border-verde-500/30' : 'bg-verde-800 border-white/10'}`}>
                        <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${formData.usePro ? 'bg-verde-500 text-verde-950' : 'bg-gray-800 text-gray-500'}`}><SparklesIcon className="w-4 h-4" /></div>
                            <div><p className={`text-xs font-bold ${formData.usePro ? 'text-verde-400' : 'text-gray-400'}`}>Pro Mode</p></div>
                        </div>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, usePro: !prev.usePro }))} className={`w-10 h-5 rounded-full relative transition-colors ${formData.usePro ? 'bg-verde-500' : 'bg-gray-700'}`}><span className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${formData.usePro ? 'translate-x-5' : ''}`} /></button>
                    </div>

                    <section>
                        <label className={ATELIER_LABEL}>1. Product Image</label>
                        <label className={`block w-full aspect-[4/3] rounded-xl border border-dashed cursor-pointer overflow-hidden relative transition-all group ${productPreview ? 'border-verde-500/50 bg-verde-800' : 'border-white/10 hover:border-white/20 bg-verde-800'}`}>
                            {isAnalyzing && <div className="absolute inset-0 bg-black/80 z-20 flex flex-col items-center justify-center"><ArrowPathIcon className="w-6 h-6 text-verde-500 animate-spin mb-2"/><span className="text-[10px] text-verde-500 font-bold uppercase">Scanning...</span></div>}
                            {productPreview ? <img src={productPreview} className="w-full h-full object-contain p-6" /> : <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 group-hover:text-gray-400"><CubeIcon className="w-8 h-8 mb-3" /><span className="text-[10px] font-bold uppercase tracking-widest">Upload Product</span></div>}
                            <input type="file" className="hidden" onChange={(e) => handleImageUpload('product', e.target.files?.[0])} accept="image/*" />
                        </label>
                        <div className="mt-4"><input type="text" placeholder="Product Name" value={formData.productName} onChange={e => setFormData(prev => ({...prev, productName: e.target.value}))} className={ATELIER_INPUT} /></div>
                    </section>

                    <section>
                        <label className={ATELIER_LABEL}>2. Room Environment</label>
                        <div className="space-y-4">
                            <CyberDropdown label="Room Type" value={formData.roomType} options={ROOM_TYPES} onChange={v => setFormData(prev => ({...prev, roomType: v}))} />
                            <CyberDropdown label="Interior Style" value={formData.interiorStyle} options={INTERIOR_STYLES} onChange={v => setFormData(prev => ({...prev, interiorStyle: v}))} />
                            <CyberDropdown label="Lighting" value={formData.lighting} options={LIGHTING_MODES} onChange={v => setFormData(prev => ({...prev, lighting: v}))} />
                        </div>
                    </section>

                    <section>
                        <label className={ATELIER_LABEL}>3. Scene Count</label>
                        <div className="flex bg-verde-800 p-1 rounded-xl border border-white/5">
                            {[1, 2, 3, 4].map(n => (
                                <button key={n} onClick={() => setFormData(prev => ({...prev, sceneCount: n}))} className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${formData.sceneCount === n ? 'bg-verde-500 text-verde-950' : 'text-gray-400 hover:text-white'}`}>{n}</button>
                            ))}
                        </div>
                    </section>
                </div>
                <div className="p-6 border-t border-white/10 bg-verde-900 z-10 pb-20 lg:pb-6">
                    <button onClick={handleGenerateScenes} disabled={isGenerating || !formData.productImage} className="w-full py-4 bg-gradient-to-r from-verde-500 to-verde-600 hover:from-verde-400 hover:to-verde-500 text-verde-950 rounded-lg font-bold text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] disabled:opacity-50 transition-all flex items-center justify-center uppercase tracking-wider">
                        {isGenerating ? <ArrowPathIcon className="w-4 h-4 animate-spin mr-2"/> : <SparklesIcon className="w-4 h-4 mr-2"/>}
                        {isGenerating ? 'Rendering...' : 'Generate Scenes'}
                    </button>
                </div>
            </div>

            {/* Canvas Panel */}
            <div className="flex-none min-h-[50vh] lg:h-full lg:flex-1 order-2 lg:order-1 min-w-0 bg-verde-950 flex flex-col relative border-t lg:border-t-0 lg:border-r border-white/10">
                <div className="p-6 border-b border-white/10 bg-verde-950/80 backdrop-blur-md flex justify-between items-center">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest flex items-center">
                        <span className="w-2 h-2 rounded-full bg-verde-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] mr-3"></span>
                        Design Canvas
                    </h2>
                </div>
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-8 bg-verde-950 relative">
                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
                    
                    {isGenerating ? (
                        <div className="h-full flex flex-col items-center justify-center space-y-6">
                            <div className="relative w-20 h-20">
                                <div className="absolute inset-0 border-t-2 border-l-2 border-verde-500 rounded-full animate-spin"></div>
                                <div className="absolute inset-2 border-r-2 border-b-2 border-white rounded-full animate-spin animation-delay-150"></div>
                            </div>
                            <p className="text-xl font-display text-verde-500 tracking-wide uppercase">{retryStatus || 'Architecting Room...'}</p>
                        </div>
                    ) : scenes.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto z-10 relative">
                            {scenes.map((scene, idx) => (
                                <div key={scene.id} className="group relative bg-verde-900 rounded-2xl border border-white/10 overflow-hidden shadow-2xl transition-all hover:border-verde-500/30">
                                    <div className="aspect-[9/16] relative">
                                        <img src={`data:image/png;base64,${scene.imageBase64}`} className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <button onClick={() => {
                                                const link = document.createElement('a');
                                                link.href = `data:image/png;base64,${scene.imageBase64}`;
                                                link.download = `interior_${idx+1}.png`;
                                                link.click();
                                            }} className="p-4 bg-white text-black rounded-full shadow-xl hover:scale-110 transition-transform"><ArrowDownTrayIcon className="w-6 h-6"/></button>
                                        </div>
                                    </div>
                                    <div className="p-4 bg-verde-900/90 backdrop-blur-md">
                                        <p className="text-[10px] font-bold text-verde-500 uppercase tracking-widest mb-1">ANGLE: {scene.angleName}</p>
                                        <p className="text-xs text-gray-300 italic">Motion: {scene.motionPrompt}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center opacity-40">
                            <CubeIcon className="w-20 h-20 text-gray-600 mb-6" />
                            <h4 className="font-bold text-white mb-2 font-display text-2xl">Empty Studio</h4>
                            <p className="text-sm text-gray-500">Configure interior on the right.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProductInRoomStudio;
