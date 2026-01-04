
import React, { useEffect } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, XMarkIcon, ArrowPathIcon, ArrowDownTrayIcon } from './icons';

interface ScenePreviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    imageUrl: string | undefined;
    sceneNumber: number;
    totalScenes: number;
    onNext: () => void;
    onPrev: () => void;
    onRegenerate: () => void;
    onSave: () => void;
    isRegenerating: boolean;
}

const ScenePreviewModal: React.FC<ScenePreviewModalProps> = ({
    isOpen, onClose, imageUrl, sceneNumber, totalScenes,
    onNext, onPrev, onRegenerate, onSave, isRegenerating
}) => {
    
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!isOpen) return;
            if (e.key === 'ArrowRight') onNext();
            if (e.key === 'ArrowLeft') onPrev();
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onNext, onPrev, onClose]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-xl animate-fade-in" onClick={onClose}>
            
            {/* Close Button Top Right */}
            <button 
                onClick={onClose}
                className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-50"
            >
                <XMarkIcon className="w-6 h-6" />
            </button>

            {/* Navigation Buttons (Desktop) */}
            <button 
                onClick={(e) => { e.stopPropagation(); onPrev(); }}
                className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-50 hidden md:block"
            >
                <ArrowLeftIcon className="w-6 h-6" />
            </button>
            <button 
                onClick={(e) => { e.stopPropagation(); onNext(); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-50 hidden md:block"
            >
                <ArrowRightIcon className="w-6 h-6" />
            </button>

            {/* Main Content */}
            <div className="relative w-full max-w-7xl h-full flex flex-col items-center justify-center p-4 md:p-8" onClick={e => e.stopPropagation()}>
                
                {/* Image Container */}
                <div className="relative w-auto h-auto max-w-full max-h-[80vh] flex items-center justify-center">
                    {isRegenerating ? (
                        <div className="w-[300px] h-[500px] flex flex-col items-center justify-center bg-white/5 rounded-2xl border border-white/10">
                            <ArrowPathIcon className="w-12 h-12 text-indigo-500 animate-spin mb-4" />
                            <p className="text-white font-bold tracking-widest animate-pulse">REGENERATING...</p>
                        </div>
                    ) : imageUrl ? (
                        <img 
                            src={`data:image/png;base64,${imageUrl}`} 
                            alt={`Scene ${sceneNumber}`} 
                            className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl ring-1 ring-white/10"
                        />
                    ) : (
                        <div className="w-[300px] h-[500px] flex items-center justify-center bg-white/5 rounded-2xl border border-white/10 text-gray-500">
                            No Image Available
                        </div>
                    )}
                </div>

                {/* Bottom Controls Bar */}
                <div className="mt-6 flex items-center gap-4 bg-gray-900/80 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10">
                    
                    {/* Counter */}
                    <div className="text-white font-mono text-sm border-r border-white/10 pr-4 mr-2 hidden sm:block">
                        <span className="text-gray-400">SCENE</span> <span className="font-bold">{sceneNumber}</span> <span className="text-gray-500">/</span> {totalScenes}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3">
                        <button 
                            onClick={onClose}
                            className="flex items-center px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold text-xs transition-all border border-white/5"
                        >
                            Close
                        </button>

                        <button 
                            onClick={onRegenerate}
                            disabled={isRegenerating}
                            className="flex items-center px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
                        >
                            <ArrowPathIcon className={`w-4 h-4 mr-2 ${isRegenerating ? 'animate-spin' : ''}`} />
                            {isRegenerating ? 'Processing...' : 'Regenerate Scene'}
                        </button>

                        <button 
                            onClick={onSave}
                            disabled={!imageUrl || isRegenerating}
                            className="flex items-center px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-xs transition-all border border-white/10"
                        >
                            <ArrowDownTrayIcon className="w-4 h-4 mr-2" />
                            Save
                        </button>
                    </div>

                    {/* Mobile Nav */}
                    <div className="flex md:hidden border-l border-white/10 pl-4 ml-2 gap-2">
                        <button onClick={onPrev} className="p-2 text-white hover:text-indigo-400"><ArrowLeftIcon className="w-5 h-5"/></button>
                        <button onClick={onNext} className="p-2 text-white hover:text-indigo-400"><ArrowRightIcon className="w-5 h-5"/></button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ScenePreviewModal;
