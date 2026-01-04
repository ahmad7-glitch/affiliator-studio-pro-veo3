
import React from 'react';
import type { AppName } from '../types';
import { ArrowRightIcon } from './icons';
import { MENU_ITEMS } from '../constants';

interface HomepageProps {
    setActiveApp: (app: AppName) => void;
}

const Homepage: React.FC<HomepageProps> = ({ setActiveApp }) => {
    // Filter active groups
    const categories = [
        "Video & Storytelling",
        "Photography & Visuals",
        "Utilities & Styling"
    ];

    const getAppsByCategory = (category: string) => {
        return MENU_ITEMS.filter(item => item.group === category && item.active);
    };

    return (
        <div className="h-full w-full overflow-y-auto custom-scrollbar bg-verde-950 relative selection:bg-verde-500/30">
            
            {/* Ambient Light */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-verde-600/5 rounded-full blur-[120px] pointer-events-none"></div>

            {/* Hero Section */}
            <div className="relative pt-20 pb-16 px-8 md:px-16 text-center max-w-5xl mx-auto">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-verde-500/20 bg-verde-500/5 backdrop-blur-md mb-6">
                    <span className="w-1.5 h-1.5 rounded-full bg-verde-500 animate-pulse"></span>
                    <span className="text-[10px] font-bold tracking-widest text-verde-400 uppercase">Verde Edition v3.0</span>
                </div>
                
                <h1 className="text-5xl md:text-7xl font-display font-bold text-white mb-6 tracking-tight leading-tight">
                    The Art of <br/>
                    <span className="text-emerald-gradient">Algorithmic Luxury</span>
                </h1>
                
                <p className="text-lg text-gray-400 max-w-2xl mx-auto font-light leading-relaxed">
                    Transform raw products into editorial-grade assets using our suite of specialized AI directors. Select a studio below to begin your production.
                </p>
            </div>

            {/* Grid Section */}
            <div className="px-8 md:px-16 pb-24 max-w-7xl mx-auto space-y-16">
                {categories.map((category) => {
                    const apps = getAppsByCategory(category);
                    if (apps.length === 0) return null;

                    return (
                        <div key={category} className="animate-fade-in">
                            <div className="flex items-center gap-4 mb-8">
                                <h2 className="text-sm font-bold text-gray-500 uppercase tracking-[0.2em]">{category}</h2>
                                <div className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent"></div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {apps.map((app) => {
                                    const Icon = app.icon;
                                    return (
                                        <div 
                                            key={app.name}
                                            onClick={() => setActiveApp(app.name)}
                                            className="group relative h-64 bg-verde-900 border border-white/5 rounded-2xl p-8 hover:border-verde-500/30 transition-all duration-500 cursor-pointer overflow-hidden flex flex-col justify-between"
                                        >
                                            {/* Hover Glow */}
                                            <div className="absolute inset-0 bg-gradient-to-br from-verde-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                                            
                                            <div className="relative z-10">
                                                <div className="w-12 h-12 rounded-xl bg-verde-800 border border-white/5 flex items-center justify-center text-gray-400 group-hover:text-verde-400 group-hover:border-verde-500/30 transition-all duration-500 mb-6 shadow-lg">
                                                    <Icon className="w-6 h-6" />
                                                </div>
                                                <h3 className="text-xl font-display font-bold text-gray-100 group-hover:text-white transition-colors">{app.name}</h3>
                                            </div>

                                            <div className="relative z-10 flex items-center justify-between mt-auto">
                                                <span className="text-xs font-medium text-gray-500 group-hover:text-verde-500 transition-colors uppercase tracking-wider">Launch Studio</span>
                                                <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center group-hover:bg-verde-500 group-hover:border-verde-500 group-hover:text-black transition-all duration-300">
                                                    <ArrowRightIcon className="w-4 h-4 transform -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default Homepage;
