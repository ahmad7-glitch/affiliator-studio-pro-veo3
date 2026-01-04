
import React, { useState, useEffect } from 'react';
import type { Theme, Language, AppName } from './types';
import { AppName as AppNameEnum } from './types';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import Homepage from './components/Homepage'; 
import HandOnProductStudio from './components/HandOnProductStudio';
import BackgroundChangerStudio from './components/BackgroundChangerStudio';
import UGCReviewStudio from './components/UGCReviewStudio';
import FashionStudio from './components/FashionStudio';
import AIPoseGenerator from './components/AIPoseGenerator';
import UGCCreatorStudio from './components/UGCCreatorStudio';
import UGCCarouselStudio from './components/UGCCarouselStudio'; 
import ProductInRoomStudio from './components/ProductInRoomStudio';
import UnboxingAestheticStudio from './components/UnboxingAestheticStudio';
import FnBStudio from './components/FnBStudio';
import StorysellingStudio from './components/StorysellingStudio';
import VibeMatchStylist from './components/VibeMatchStylist';
import OneShotVideoStudio from './components/OneShotVideoStudio';
import FashionReelStudio from './components/FashionReelStudio'; 
import CharacterLockingStudio from './components/CharacterLockingStudio';
import SkincareStudio from './components/SkincareStudio';

const App: React.FC = () => {
    const [theme, setTheme] = useState<Theme>('dark');
    const [language, setLanguage] = useState<Language>('ID');
    const [activeApp, setActiveApp] = useState<AppName>(AppNameEnum.Home); 
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    // --- GLOBAL CAST STATE ---
    const [globalModel, setGlobalModel] = useState<File | null>(null);
    const [globalModelPreview, setGlobalModelPreview] = useState<string | null>(null);

    const handleGlobalModelUpload = (file: File) => {
        setGlobalModel(file);
        const reader = new FileReader();
        reader.onloadend = () => {
            setGlobalModelPreview(reader.result as string);
        };
        reader.readAsDataURL(file);
    };

    useEffect(() => {
        document.documentElement.classList.add('dark');
    }, []);
    
    const supportedApps = [
        AppNameEnum.Home, 
        AppNameEnum.HandOnProduct, 
        AppNameEnum.BackgroundChanger, 
        AppNameEnum.UGCReview, 
        AppNameEnum.Fashion,
        AppNameEnum.FnB,
        AppNameEnum.AIPose,
        AppNameEnum.UGCCreator,
        AppNameEnum.UGCCarousel, 
        AppNameEnum.Storyselling,
        AppNameEnum.VibeMatch, 
        AppNameEnum.ProductInRoom,
        AppNameEnum.Unboxing,
        AppNameEnum.OneShotVideo,
        AppNameEnum.FashionReel,
        AppNameEnum.CharacterLocking,
        AppNameEnum.SkincareStudio
    ];

    return (
        <div className="flex h-screen w-screen overflow-hidden font-sans bg-verde-950 relative text-gray-100">
            
            {/* Ambient Background Effects (Green Luxury) */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-verde-900 via-verde-950 to-black opacity-80"></div>
                <div className="absolute -top-[20%] left-[10%] w-[50%] h-[50%] rounded-full bg-verde-800/20 blur-[150px] animate-pulse"></div>
                <div className="absolute top-[40%] right-[0%] w-[40%] h-[40%] rounded-full bg-emerald-900/10 blur-[120px]"></div>
            </div>

            {/* Floating Layout */}
            <div className="z-10 flex w-full h-full relative">
                <Sidebar 
                    activeApp={activeApp} 
                    setActiveApp={setActiveApp} 
                    isOpen={isSidebarOpen}
                    onClose={() => setIsSidebarOpen(false)}
                />
                
                <div className="flex flex-col flex-1 min-w-0 h-full relative">
                    <Header 
                        theme={theme} 
                        setTheme={setTheme} 
                        language={language} 
                        setLanguage={setLanguage} 
                        onMenuClick={() => setIsSidebarOpen(true)}
                        globalModelPreview={globalModelPreview}
                        onGlobalModelUpload={handleGlobalModelUpload}
                    />
                    
                    <main className="flex-1 overflow-hidden relative z-0">
                        <div className="h-full w-full">
                            
                            {/* Homepage */}
                            <div className={activeApp === AppNameEnum.Home ? 'block h-full' : 'hidden'}>
                                <Homepage setActiveApp={setActiveApp} />
                            </div>

                            {/* App Components */}
                            <div className={activeApp === AppNameEnum.SkincareStudio ? 'block h-full' : 'hidden'}>
                                <SkincareStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.HandOnProduct ? 'block h-full' : 'hidden'}>
                                <HandOnProductStudio language={language} theme={theme} />
                            </div>

                            <div className={activeApp === AppNameEnum.BackgroundChanger ? 'block h-full' : 'hidden'}>
                                <BackgroundChangerStudio language={language} theme={theme} />
                            </div>
                            
                            <div className={activeApp === AppNameEnum.UGCCreator ? 'block h-full' : 'hidden'}>
                                <UGCCreatorStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.UGCCarousel ? 'block h-full' : 'hidden'}>
                                <UGCCarouselStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>
                            
                            <div className={activeApp === AppNameEnum.Storyselling ? 'block h-full' : 'hidden'}>
                                <StorysellingStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.VibeMatch ? 'block h-full' : 'hidden'}>
                                <VibeMatchStylist 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.OneShotVideo ? 'block h-full' : 'hidden'}>
                                <OneShotVideoStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.FashionReel ? 'block h-full' : 'hidden'}>
                                <FashionReelStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.UGCReview ? 'block h-full' : 'hidden'}>
                                <UGCReviewStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.Fashion ? 'block h-full' : 'hidden'}>
                                <FashionStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.FnB ? 'block h-full' : 'hidden'}>
                                <FnBStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.AIPose ? 'block h-full' : 'hidden'}>
                                <AIPoseGenerator 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.CharacterLocking ? 'block h-full' : 'hidden'}>
                                <CharacterLockingStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            <div className={activeApp === AppNameEnum.ProductInRoom ? 'block h-full' : 'hidden'}>
                                <ProductInRoomStudio language={language} theme={theme} />
                            </div>

                            <div className={activeApp === AppNameEnum.Unboxing ? 'block h-full' : 'hidden'}>
                                <UnboxingAestheticStudio 
                                    language={language} 
                                    theme={theme} 
                                    globalModel={globalModel} 
                                    globalModelPreview={globalModelPreview} 
                                />
                            </div>

                            {/* Coming Soon */}
                            {!supportedApps.includes(activeApp) && (
                                <div className="flex items-center justify-center h-full p-8">
                                    <div className="max-w-md w-full text-center bg-verde-900/50 backdrop-blur-md border border-white/5 p-10 rounded-3xl shadow-2xl">
                                        <div className="w-20 h-20 bg-gradient-to-br from-verde-500 to-teal-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(16,185,129,0.4)]">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-10 h-10 text-white">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div>
                                        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400 mb-3">Coming Soon</h2>
                                        <p className="text-gray-400">
                                            Modul <span className="font-semibold text-verde-400">{activeApp}</span> sedang dalam pengembangan.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
};

export default App;
