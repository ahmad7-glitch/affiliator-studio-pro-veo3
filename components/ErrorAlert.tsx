
import React from 'react';
import { XMarkIcon, ExclamationTriangleIcon } from './icons';

interface ErrorAlertProps {
    error: string | null;
    onClose: () => void;
}

const ErrorAlert: React.FC<ErrorAlertProps> = ({ error, onClose }) => {
    if (!error) return null;

    const isQuotaError = error.includes('429') || error.toLowerCase().includes('quota') || error.toLowerCase().includes('resource');

    return (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4 sm:p-6 pointer-events-none">
            <div className="pointer-events-auto bg-[#1a1a1a] border border-red-500/30 rounded-xl p-5 max-w-md w-full shadow-[0_0_50px_rgba(220,38,38,0.2)] animate-fade-in relative overflow-hidden">
                {/* Accent Line */}
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500"></div>
                
                <div className="flex gap-4">
                    <div className="p-2 bg-red-500/10 rounded-lg h-fit">
                        <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />
                    </div>
                    <div className="flex-1">
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-1">
                            {isQuotaError ? 'System Capacity Reached' : 'Process Interrupted'}
                        </h3>
                        <p className="text-xs text-gray-400 leading-relaxed mb-4">
                            {error}
                        </p>
                        
                        {isQuotaError && (
                            <div className="text-[10px] text-gray-500 bg-black/30 p-2 rounded border border-white/5 mb-3">
                                <strong>Advisory:</strong> High traffic volume detected. Please pause requests for 60 seconds to restore quota.
                            </div>
                        )}

                        <button 
                            onClick={onClose}
                            className="text-xs font-bold text-white hover:text-red-400 transition-colors uppercase tracking-widest"
                        >
                            Dismiss Notification
                        </button>
                    </div>
                    <button onClick={onClose} className="text-gray-600 hover:text-white h-fit">
                        <XMarkIcon className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ErrorAlert;
