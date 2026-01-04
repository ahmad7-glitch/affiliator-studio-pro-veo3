
import { GoogleGenAI, Modality, Type } from "@google/genai";
import type { 
    ImageGenerationFormData, ProductAnalysisResult, UGCGeneratorFormData, 
    FashionStudioFormData, FashionScene, PoseGenerationResult, 
    UGCCreatorFormData, UGCScene, SocialMediaPack, ProductInRoomFormData, 
    CinematicShot, RoomScriptData, SceneScriptItem, UnboxingFormData, 
    UnboxingScene, FnBFormData, FnBScene, VibeMatchFormData, VibeMatchResult,
    GeminiVoiceName, VibeMatchPaletteItem, OneShotFormData, OneShotScene,
    FashionReelFormData, FashionReelScene, StorysellingFormData,
    UGCCarouselFormData, CarouselSlide, UGCAnalysisResult, MarketingAngle,
    GlobalVisualSettings, CharacterLockingFormData, SkincareFormData, SkincareScene
} from '../types';
import { SKINCARE_VOCAL_PERSONAS } from '../constants';

// --- UTILITIES ---

export const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const retryOperation = async <T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    delayMs: number = 2000,
    onRetry?: (attempt: number, error: any) => void
): Promise<T> => {
    let lastError: any;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try { 
            return await operation(); 
        } 
        catch (error: any) {
            lastError = error;
            
            // Check for Rate Limit (429) or Server Overload (503)
            const isRateLimit = 
                error?.status === 429 || 
                error?.code === 429 || 
                (error?.message && (
                    error.message.includes('429') || 
                    error.message.toLowerCase().includes('quota') || 
                    error.message.toLowerCase().includes('rate limit') ||
                    error.message.toLowerCase().includes('resource_exhausted')
                ));
            
            const isServerOverload = error?.status === 503 || error?.code === 503;

            // If it's a fatal error (like 400 Bad Request) and NOT a rate limit, throw immediately
            if (!isRateLimit && !isServerOverload && error?.status >= 400 && error?.status < 500) {
                throw error;
            }

            console.warn(`Attempt ${attempt} failed:`, error.message || error);

            if (attempt < maxRetries) {
                if (onRetry) onRetry(attempt, error);
                
                // Exponential Backoff Calculation
                let waitTime = delayMs * Math.pow(2, attempt - 1);
                
                if (isRateLimit) {
                    waitTime = Math.max(waitTime, 4000 * attempt); // Minimum 4s for quota errors
                    console.log(`Quota exceeded. Waiting ${waitTime}ms before retry...`);
                }

                await delay(waitTime);
            }
        }
    }
    throw lastError;
};

const fileToGenerativePart = async (file: File) => {
    return new Promise<{ inlineData: { data: string; mimeType: string } }>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64Data = reader.result as string;
            if (!base64Data) { reject(new Error("Failed to read file")); return; }
            resolve({ inlineData: { data: base64Data.split(',')[1], mimeType: file.type } });
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

const extractJSON = (text: string) => {
    try {
        let json: any = null;
        try { json = JSON.parse(text); } catch (e) {
            const jsonBlock = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
            if (jsonBlock) { try { json = JSON.parse(jsonBlock[1]); } catch (e2) { } } 
            else {
                const firstOpen = text.indexOf('{');
                const lastClose = text.lastIndexOf('}');
                if (firstOpen !== -1 && lastClose !== -1) { try { json = JSON.parse(text.substring(firstOpen, lastClose + 1)); } catch (e3) { } }
                else {
                    const firstOpenArr = text.indexOf('[');
                    const lastCloseArr = text.lastIndexOf(']');
                    if (firstOpenArr !== -1 && lastCloseArr !== -1) { try { json = JSON.parse(text.substring(firstOpenArr, lastCloseArr + 1)); } catch (e4) { } }
                }
            }
        }
        
        if (json && json.scenes && json.globalSettings) return json;
        if (json && !Array.isArray(json) && json.scenes && Array.isArray(json.scenes)) return json.scenes;
        if (json && !Array.isArray(json) && json.slides && Array.isArray(json.slides)) return json.slides;
        
        return json || {}; 
    } catch (e) { return {}; }
};

const ensureStringArray = (arr: any[]): string[] => {
    if (!Array.isArray(arr)) return [];
    return arr.map(item => {
        if (typeof item === 'string') return item;
        if (typeof item === 'number') return String(item);
        if (typeof item === 'object' && item !== null) {
            return item.value || item.label || item.text || item.content || item.name || item.title || item.description || JSON.stringify(item);
        }
        return String(item);
    });
};

const mapToCinematicScene = (s: any, i: number, typeOverride?: string) => ({
    id: (Date.now() + i).toString(),
    sceneNumber: s.sceneNumber || i + 1,
    type: typeOverride || s.type || 'Scene',
    suggestedCut: s.suggestedCut || '0s - 2.5s',
    visual_direction: {
        subject_action: s.visual_direction?.subject_action || 'Display Product',
        lighting_atmosphere: s.visual_direction?.lighting_atmosphere || 'Natural Light',
        film_look: s.visual_direction?.film_look || 'Standard',
        apparel_consistency: s.visual_direction?.apparel_consistency || ''
    },
    camera_direction: {
        movement: s.camera_direction?.movement || 'Static',
        angle: s.camera_direction?.angle || 'Eye Level',
        focus: s.camera_direction?.focus || 'Product',
        speed: s.camera_direction?.speed || 'Normal'
    },
    audio_direction: {
        voiceover_script: s.audio_direction?.voiceover_script || '',
        voice_emotion: s.audio_direction?.voice_emotion || 'Neutral',
        sfx_cue: s.audio_direction?.sfx_cue || ''
    },
    technical_specs: {
        aspect_ratio: s.technical_specs?.aspect_ratio || '9:16',
        negative_prompt: s.technical_specs?.negative_prompt || ''
    },
    overlay_suggestion: s.overlay_suggestion || '',
    intonation_guide: s.intonation_guide || ''
});

// --- VIDEO GENERATION (VEO) ---

export const generateVideoFromScene = async (prompt: string, imageBase64?: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    
    const payload: any = {
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: '9:16'
        }
    };

    if (imageBase64) {
        payload.image = {
            imageBytes: imageBase64,
            mimeType: 'image/png'
        };
    }

    let operation = await ai.models.generateVideos(payload);

    // Polling with recommended 10s interval
    while (!operation.done) {
        await delay(10000); 
        
        try {
            operation = await ai.operations.getVideosOperation({operation: operation});
        } catch (e: any) {
            if (e?.status === 429 || e?.message?.includes('429') || e?.message?.includes('quota')) {
                console.warn("Polling rate limit hit, waiting 15s...");
                await delay(15000);
                continue; 
            }
            throw e;
        }
    }

    if (operation.error) {
        throw new Error(operation.error.message || "Video generation failed");
    }

    const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!videoUri) throw new Error("No video URI returned");

    const response = await fetch(`${videoUri}&key=${process.env.API_KEY}`);
    
    if (!response.ok) {
        throw new Error(`Failed to download video: ${response.status} ${response.statusText}`);
    }

    const blob = await response.blob();
    const videoBlob = new Blob([blob], { type: 'video/mp4' });
    
    return URL.createObjectURL(videoBlob);
};

// --- SKINCARE STUDIO ---

export const analyzeSkincareProduct = async (file: File): Promise<ProductAnalysisResult> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const imagePart = await fileToGenerativePart(file);
    const prompt = `Analyze this skincare product image for a professional studio.
    1. Product Name & Brand.
    2. Primary Category (e.g. Serum, Moisturizer, Cleanser).
    3. TEXTURE ANALYSIS: Detect texture (Gel, Cream, Liquid, Foam, Clay).
    4. INGREDIENTS: Extract key active ingredients.
    5. MARKETING: Suggest target audience and main benefit.
    
    Return JSON: { 
        productName, productDescription, suggestedCategory, 
        texture, ingredients: [], suggestedTargetAudience
    }`;
    
    try {
        // Changed to gemini-3-flash-preview for basic text tasks
        const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: { parts: [imagePart, { text: prompt }] }, config: { responseMimeType: 'application/json' } });
        const result = extractJSON(response.text || "{}");
        return {
            productName: result.productName || "Skincare Product",
            productDescription: result.productDescription || "",
            keyFeatures: [],
            adjectives: [],
            backgroundThemes: [],
            suggestedCategory: result.suggestedCategory || "Beauty",
            texture: result.texture || "Cream",
            ingredients: ensureStringArray(result.ingredients || []),
            suggestedTargetAudience: result.suggestedTargetAudience || "General"
        };
    } catch (e) { throw new Error("Skincare analysis failed"); }
};

export const generateSkincareStoryboard = async (formData: SkincareFormData): Promise<{scenes: SkincareScene[], globalSettings: GlobalVisualSettings}> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts: any[] = [];
    if (formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if (formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    if (formData.productImageB) parts.push(await fileToGenerativePart(formData.productImageB));

    const isAsmr = formData.mode === 'AESTHETIC_ASMR';
    const personaObj = SKINCARE_VOCAL_PERSONAS.find(p => p.value === formData.vocalPersona);

    const prompt = `
    ROLE: Professional Beauty Content Director & Marketing Strategist.
    TASK: Create a scene-by-scene storyboard for a ${formData.mode} skincare video.
    
    DIRECTOR'S VOICE (VOCAL PERSONA):
    - Selected Persona: ${formData.vocalPersona}
    - Behavior: ${personaObj?.behavioralInstruction || 'Natural and helpful'}
    - Pace: ${personaObj?.pace || 'Medium'}
    - Language Complexity: ${personaObj?.complexity || 'Medium'}

    CONTEXT:
    - Main Product: ${formData.productName}
    - Competitor Product (if BATTLE): ${formData.productNameB}
    - Comparison Focus: ${formData.comparisonFocus}
    - Product Physics: ${formData.productPhysics}
    - Lighting Style: ${formData.lightingMood}
    - Audio Focus (ASMR): ${formData.audioFocus}
    - Skin Type: ${formData.skinType}
    - Concern: ${formData.targetProblem}
    - Problem Intensity: ${formData.problemIntensity}
    - Dream State Goal: ${formData.dreamStateGoal}
    - Emotional Hook Type: ${formData.emotionalHook}
    - Location: ${formData.location}
    - Texture: ${formData.detectedTexture}
    - Ingredients Highlight: ${formData.ingredientFocus || formData.detectedIngredients?.join(', ')}
    - Myth to Debunk: ${formData.mythToDebunk}
    - Authenticity: ${formData.authenticityLevel}
    - Language: ${formData.language}

    SCENE COUNT: EXACTLY ${formData.sceneCount} SCENES.

    STORYBOARD RULES:
    1. Scene 1: VIRAL HOOK. Must match the persona's style and the emotional hook: ${formData.emotionalHook}.
    2. Scene 3 DYNAMIC HERO SHOT:
       - PROBLEM_SOLUTION: Show the immediate effect of the product on a problem area with intensity ${formData.problemIntensity}, moving towards ${formData.dreamStateGoal}.
       - PRO_COMMERCIAL: Focus on ${formData.productPhysics}. Use macro shots of drips/ripples.
       - AESTHETIC_ASMR: Focus on ${formData.audioFocus}. SFX cues are mandatory.
       - BATTLE: Side-by-side comparison of texture or results.
    3. MODEL CONSISTENCY: Model wears ${formData.wardrobe} with ${formData.hairStyle}.
    4. NO MEDICAL CLAIMS. Use beauty-industry standard terminology.
    ${isAsmr ? "5. ASMR MODE: Keep voiceover script extremely minimal or silent. Focus 100% on SFX cues." : ""}

    OUTPUT JSON:
    {
      "globalSettings": { "location_details": "...", "lighting_anchor": "..." },
      "scenes": [
        {
          "sceneNumber": 1,
          "visual_direction": { "subject_action": "...", "lighting_atmosphere": "..." },
          "audio_direction": { "voiceover_script": "...", "voice_emotion": "...", "sfx_cue": "..." },
          "camera_direction": { "angle": "...", "movement": "..." },
          "overlay_suggestion": "...",
          "intonation_guide": "..."
        },
        ...
      ]
    }
    `;

    try {
        const response = await ai.models.generateContent({
            // Changed to gemini-3-flash-preview for basic text tasks
            model: formData.usePro ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview',
            contents: { parts: [...parts, { text: prompt }] },
            config: { 
                responseMimeType: 'application/json',
                thinkingConfig: formData.usePro ? { thinkingBudget: 32768 } : undefined
            }
        });
        const json = extractJSON(response.text || "{}");
        const list = Array.isArray(json.scenes) ? json.scenes : [];
        return {
            scenes: list.map((s: any, i: number) => mapToCinematicScene(s, i, formData.mode) as SkincareScene),
            globalSettings: json.globalSettings || { location_details: formData.location, lighting_anchor: formData.lightingMood || "Professional beauty lighting" }
        };
    } catch (e) { throw new Error("Storyboard generation failed"); }
};

export const generateSkincareKeyframe = async (formData: SkincareFormData, scene: SkincareScene, globalSettings?: GlobalVisualSettings): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if(formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    if(formData.productImageB) parts.push(await fileToGenerativePart(formData.productImageB));
    if(formData.backgroundMode === 'upload' && formData.customBackground) parts.push(await fileToGenerativePart(formData.customBackground));

    const personaObj = SKINCARE_VOCAL_PERSONAS.find(p => p.value === formData.vocalPersona);
    const visualPersonaPrompt = `Model ID Preservation: EXACT SAME PERSON as Image 2. Wardrobe: ${formData.wardrobe}. Hair: ${formData.hairStyle}. Expression: ${personaObj?.visual_cue || 'Neutral and pleasant'}.`;
    const physicsPrompt = formData.mode === 'PRO_COMMERCIAL' ? `Focus on ${formData.productPhysics} physical properties.` : "";
    const problemPrompt = formData.mode === 'PROBLEM_SOLUTION' ? `The skin area should show ${formData.targetProblem} with ${formData.problemIntensity} intensity, transforming to ${formData.dreamStateGoal}.` : "";

    const prompt = `
    Skincare Studio Keyframe. Aspect Ratio 9:16.
    SCENE ACTION: ${scene.visual_direction.subject_action}.
    ${visualPersonaPrompt}
    ${physicsPrompt}
    ${problemPrompt}
    ENVIRONMENT: ${globalSettings?.location_details || formData.location}.
    LIGHTING: ${globalSettings?.lighting_anchor || formData.lightingMood || "High-end soft beauty lighting"}.
    TEXTURE: ${formData.detectedTexture}.
    CAMERA: ${scene.camera_direction.angle}, ${scene.camera_direction.movement}.
    STYLE: Photorealistic, Cinematic Beauty TVC, 8K, Masterpiece.
    `;

    const res = await ai.models.generateContent({ 
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, {text: prompt}] }, 
        // Removed responseModalities per guidelines
        config: { imageConfig: {aspectRatio: '9:16'} }
    });
    // Extract using .find() as iterate through parts rule
    return res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const analyzeProductImage = async (file: File): Promise<ProductAnalysisResult> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const imagePart = await fileToGenerativePart(file);
    const prompt = `Analyze this product image as a Direct Response Copywriter.
    1. Physical: Name, Description, Key Features.
    2. Visual Context: Suggest 3 fashionable outfits & 7 distinct background settings.
    3. MARKETING PSYCHOLOGY:
       - "painPoint": Deep emotional frustration.
       - "desiredState": Emotional victory.
    4. USP EXTRACTION: Identify 5 Unique Selling Points.
    5. TARGET & GREETING: Identify audience and suggest greetings.
    6. HOOK IDEAS: Suggest 3 viral hooks.
    
    Return JSON: { 
        productName, productDescription, keyFeatures: [], adjectives: [], 
        backgroundThemes: [], suggestedCategory, suggestedShotType, 
        suggestedTargetAudience, suggestedOutfits: [], suggestedEnvironments: [],
        painPoint, desiredState,
        usps: ["USP 1", ...],
        suggestedGreetings: ["Sapaan 1", ...],
        suggestedHooks: ["Hook 1", ...]
    }`;
    
    try {
        const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: { parts: [imagePart, { text: prompt }] }, config: { responseMimeType: 'application/json' } });
        const result = extractJSON(response.text || "{}");
        return {
            productName: result.productName || "Detected Product",
            productDescription: result.productDescription || "",
            keyFeatures: ensureStringArray(result.keyFeatures),
            adjectives: ensureStringArray(result.adjectives),
            backgroundThemes: ensureStringArray(result.backgroundThemes),
            suggestedCategory: result.suggestedCategory,
            suggestedShotType: result.suggestedShotType,
            suggestedTargetAudience: result.suggestedTargetAudience,
            suggestedOutfits: ensureStringArray(result.suggestedOutfits),
            suggestedEnvironments: ensureStringArray(result.suggestedEnvironments),
            painPoint: result.painPoint,
            desiredState: result.desiredState,
            usps: ensureStringArray(result.usps),
            suggestedGreetings: ensureStringArray(result.suggestedGreetings),
            suggestedHooks: ensureStringArray(result.suggestedHooks)
        };
    } catch (e) { console.error(e); throw new Error("Analysis failed"); }
};

export const generateCarouselPlan = async (formData: UGCCarouselFormData): Promise<CarouselSlide[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    ROLE: Viral Social Media Strategist.
    TASK: Create a ${formData.slideCount}-slide Instagram/TikTok Carousel plan for a product.
    PRODUCT: ${formData.productName}
    DESCRIPTION: ${formData.productDescription}
    TARGET AUDIENCE: ${formData.targetAudience}
    VIBE: ${formData.vibe}
    HOOK: ${formData.hookType}
    LANGUAGE: ${formData.language}
    REQUIREMENTS:
    - Return exactly ${formData.slideCount} slides.
    - Slide 1 must be the Hook (Stop Scroll).
    - Last Slide must be a CTA (Call to Action).
    - "visualPrompt": detailed description for an AI image generator (photorealistic).
    - "title": Short, punchy text overlay (max 5 words).
    - "caption": Engaging body text for the slide (max 15 words).
    OUTPUT FORMAT: JSON Array with keys: slideNumber, title, caption, visualPrompt.
    `;
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{ text: prompt }] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(response.text || "[]");
        if (Array.isArray(json)) {
            return json.map((item: any, index: number) => ({
                id: Date.now().toString() + index,
                slideNumber: item.slideNumber || index + 1,
                title: item.title || "",
                caption: item.caption || "",
                visualPrompt: item.visualPrompt || `Product photo of ${formData.productName}`,
            }));
        }
        return [];
    } catch (e) {
        console.error("Carousel Plan Error", e);
        throw new Error("Failed to generate carousel plan.");
    }
};

export const generateCarouselSlideImage = async (formData: UGCCarouselFormData, slide: CarouselSlide): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts: any[] = [];
    if (formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if (formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    const prompt = `
    ROLE: Professional Product Photographer.
    TASK: Generate an image for Slide ${slide.slideNumber}.
    VISUAL PROMPT: ${slide.visualPrompt}
    STYLE: ${formData.vibe}
    PRODUCT CONTEXT: ${formData.productName}
    CONSTRAINTS: Aspect Ratio 9:16. Photorealistic 4K. NO TEXT ON IMAGE.
    `;
    const response = await ai.models.generateContent({
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image',
        contents: { parts: [...parts, { text: prompt }] },
        config: { imageConfig: { aspectRatio: '9:16' } }
    });
    return response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const generateCharacterSheet = async (formData: CharacterLockingFormData): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts: any[] = [];
    if (formData.referenceImage) parts.push(await fileToGenerativePart(formData.referenceImage));
    const prompt = `
    ROLE: Concept Artist. TASK: Create a Character Reference Sheet (12 panels).
    IDENTITY SOURCE: Use the face in image 1.
    DETAILS: ${formData.characterName}, ${formData.characterDescription}, ${formData.outfitDescription}.
    STYLE: ${formData.artStyle}.
    OUTPUT: Grid layout (4x3). High Res.
    `;
    const response = await ai.models.generateContent({
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image',
        contents: { parts: [...parts, { text: prompt }] },
        config: { imageConfig: { aspectRatio: '4:3' } }
    });
    return response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const generateCharacterPose = async (formData: CharacterLockingFormData, poseDescription: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts: any[] = [];
    if (formData.referenceImage) parts.push(await fileToGenerativePart(formData.referenceImage));
    const prompt = `
    ROLE: Concept Artist. TASK: Draw ONE specific panel.
    IDENTITY LOCK: Match face from image 1 EXACTLY.
    POSE: ${poseDescription}
    STYLE: ${formData.artStyle}, Background White.
    DETAILS: ${formData.characterName}, ${formData.characterDescription}, ${formData.outfitDescription}.
    `;
    const response = await ai.models.generateContent({
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image',
        contents: { parts: [...parts, { text: prompt }] },
        config: { imageConfig: { aspectRatio: '1:1' } }
    });
    return response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const generateProductImages = async (formData: ImageGenerationFormData): Promise<string[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const productPart = await fileToGenerativePart(formData.productImage!);
    let bgPart = null; if(formData.backgroundReferenceImage) bgPart = await fileToGenerativePart(formData.backgroundReferenceImage);
    const model = formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';
    const parts: any[] = [productPart, { text: `Product Photography. ${formData.lighting}. ${formData.handCount} ${formData.handGender} hands (${formData.handSkinTone}). Setting: ${formData.backgroundThemes[0]}` }];
    if (bgPart) { parts.push(bgPart); parts.push({text: "Use as background style ref"}); }
    const response = await ai.models.generateContent({ model, contents: { parts }, config: { imageConfig: { aspectRatio: '1:1' } } });
    return [response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || ""];
};

export const generateBackgroundVariations = async (file: File, count: number, pro: boolean) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const part = await fileToGenerativePart(file);
    const model = pro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';
    const response = await ai.models.generateContent({ model, contents: { parts: [part, {text: "Change background to something creative and viral."}] } });
    return [response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || ""];
};

export const analyzeProductVibe = async (file: File) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const imagePart = await fileToGenerativePart(file);
    const prompt = `Analyze product. Return JSON: { "palette": [{"hex": "#...", "name": "..."}], "vibe": "...", "material": "..." }`;
    try {
        const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: { parts: [imagePart, { text: prompt }] }, config: { responseMimeType: 'application/json' } });
        const res = extractJSON(response.text || "{}");
        return { palette: Array.isArray(res.palette) ? res.palette : [], vibe: res.vibe || "Modern", material: res.material || "Unknown" };
    } catch { return { palette: [], vibe: "Unknown", material: "Unknown" }; }
};

export const generateVibeMatchImages = async (formData: VibeMatchFormData, remixStyle?: {style: string, description: string}): Promise<VibeMatchResult[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts: any[] = [];
    if(formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    if(formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    let targetStyles = remixStyle ? Array(4).fill(remixStyle) : (formData.customStyles.length > 0 ? formData.customStyles.map(s => ({style: "Custom", description: s})) : [{style: "Chic", description: "Trendy"}]);
    if(targetStyles.length === 1 && !remixStyle) targetStyles = Array(4).fill(targetStyles[0]);
    const results = await Promise.all(targetStyles.slice(0, 4).map(async (s: any, i: number) => {
        const prompt = `Fashion Photo. Style: ${s.style}. Color: ${formData.selectedColor}.`;
        const res = await ai.models.generateContent({ 
            model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
            contents: { parts: [...parts, { text: prompt }] }, 
            config: { imageConfig: { aspectRatio: '9:16' } } 
        });
        return { id: i.toString(), base64: res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "", styleCategory: s.style, description: s.description };
    }));
    return results.filter(r => r.base64);
};

export const generateCustomBackgroundThemes = async (prompt: string, count: number) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const finalPrompt = `Generate ${count} distinct, creative background theme descriptions based on this concept: "${prompt}". Return JSON: { "themes": ["theme1", "theme2", ...] }`;
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: finalPrompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        return ensureStringArray(json.themes || []);
    } catch { return []; }
};

export const generateUGCVariations = async (data: UGCGeneratorFormData) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts: any[] = [];
    if(data.productImages[0]) parts.push(await fileToGenerativePart(data.productImages[0]));
    if(data.useModelReference && data.modelReferenceImage) parts.push(await fileToGenerativePart(data.modelReferenceImage));
    
    const prompt = `UGC Lifestyle Photo. Category: ${data.category}. Style: ${data.style}. Setting: ${data.location}. Model: ${data.modelGender}, ${data.modelAge}, ${data.modelEthnicity}. Photorealistic.`;
    
    const res = await ai.models.generateContent({ 
        model: data.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, { text: prompt }] }, 
        config: { imageConfig: { aspectRatio: data.aspectRatio } }
    });
    return [res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || ""];
};

export const analyzeFashionItem = async (file: File) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const part = await fileToGenerativePart(file);
    const res = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [part, { text: "Analyze this fashion item. Describe color, pattern, material, and type (e.g. Graphic Tee, Leather Jacket)." }] }
    });
    return res.text || "Analyzed Item";
};

export const generateFashionVariations = async (formData: FashionStudioFormData) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.garments[0]?.file) parts.push(await fileToGenerativePart(formData.garments[0].file));
    if(formData.useModelReference && formData.modelReferenceImage) parts.push(await fileToGenerativePart(formData.modelReferenceImage));
    
    const prompt = `Fashion Editorial Lookbook. 
    Garment: ${formData.garments[0].type}. 
    Model: ${formData.modelGender}, ${formData.modelEthnicity}.
    Location: ${formData.location}.
    Pose: ${formData.posePreset}.
    Framing: ${formData.framing}.
    High Fashion Photography.`;

    const res = await ai.models.generateContent({ 
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, {text: prompt}] }, 
        config: { imageConfig: {aspectRatio: formData.aspectRatio} }
    });
    return [res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || ""];
};

export const generateFashionUGC = async (formData: FashionStudioFormData): Promise<FashionScene[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    Create a 3-scene UGC Video Plan for a Fashion Item.
    Garment Type: ${formData.garments[0].type}.
    Target Audience: ${formData.targetAudience}.
    Script Style: ${formData.scriptStyle}.
    Language: ${formData.scriptLanguage}.
    
    Return JSON: { "scenes": [ { "description": "Scene header", "visualPrompt": "Detailed visual description for AI image generator", "voiceover": "Script spoken by model" } ] }
    `;
    
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: prompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        const scenes = Array.isArray(json) ? json : json.scenes || [];
        return scenes.map((s: any, i: number) => ({ ...s, id: i.toString(), sceneType: 'video_clip' }));
    } catch { return []; }
};

export const generateFashionCinematic = async (formData: FashionStudioFormData): Promise<FashionScene[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    Create a 3-scene Cinematic Fashion Video Plan.
    Mood: ${formData.cinematicMood}.
    Move: ${formData.cinematicMove}.
    Location: ${formData.location}.
    
    Return JSON: { "scenes": [ { "description": "Scene name", "visualPrompt": "Detailed cinematic visual description", "motionPrompt": "Camera movement description" } ] }
    `;
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: prompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        const scenes = Array.isArray(json) ? json : json.scenes || [];
        return scenes.map((s: any, i: number) => ({ ...s, id: i.toString(), sceneType: 'video_clip' }));
    } catch { return []; }
};

export const regenerateFashionSceneImage = async (formData: FashionStudioFormData, scene: FashionScene) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.garments[0]?.file) parts.push(await fileToGenerativePart(formData.garments[0].file));
    if(formData.useModelReference && formData.modelReferenceImage) parts.push(await fileToGenerativePart(formData.modelReferenceImage));
    
    const prompt = `Fashion Scene: ${scene.visualPrompt}. Model: ${formData.modelGender}. Location: ${formData.location}. Photorealistic.`;
    
    const res = await ai.models.generateContent({ 
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, {text: prompt}] }, 
        config: { imageConfig: {aspectRatio: formData.aspectRatio} }
    });
    return res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const generatePoseVariations = async (file: File, theme: string, prompt: string, pro: boolean) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const part = await fileToGenerativePart(file);
    const poses = ["Front Full Body", "Side Profile Close Up", "Walking Motion", "Sitting Casual"];
    
    const results = await Promise.all(poses.map(async (poseName, idx) => {
        const finalPrompt = `Fashion Portrait. Theme: ${theme}. Pose: ${poseName}. ${prompt}. Photorealistic.`;
        const res = await ai.models.generateContent({ 
            model: pro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
            contents: { parts: [part, {text: finalPrompt}] }, 
            config: { imageConfig: {aspectRatio: '3:4'} }
        });
        return {
            id: idx.toString(),
            base64: res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "",
            job: { name: `Pose ${idx+1}`, prompt: finalPrompt, cameraAngleName: poseName },
            backgroundPrompt: theme
        };
    }));
    
    return results.filter(r => r.base64);
};

export const analyzeProductForRoom = async (file: File): Promise<any> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const part = await fileToGenerativePart(file);
    const prompt = `Analyze this furniture/decor item. Return JSON: { "productName": "...", "productDescription": "...", "suggestedPlacement": "Table Top/Floor...", "suggestedRoomType": "Living Room...", "suggestedInteriorStyle": "Modern..." }`;
    try {
        const res = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: { parts: [part, {text: prompt}] }, config: { responseMimeType: 'application/json' } });
        return extractJSON(res.text || "{}");
    } catch { return { productName: "Product" }; }
};

export const generateProductInRoomScenes = async (formData: ProductInRoomFormData): Promise<CinematicShot[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if(formData.backgroundMode === 'upload' && formData.backgroundReferenceImage) parts.push(await fileToGenerativePart(formData.backgroundReferenceImage));
    
    const angles = ["Wide Shot (Room Context)", "Medium Shot (Placement)", "Close Up (Detail)", "Creative Angle (Low/High)"];
    const results = await Promise.all(angles.slice(0, formData.sceneCount).map(async (angle, idx) => {
        const prompt = `Interior Design Photography. Product: ${formData.productName} in ${formData.roomType}. Style: ${formData.interiorStyle}. Placement: ${formData.placement}. Lighting: ${formData.lighting}. Shot: ${angle}. Photorealistic 8k.`;
        const res = await ai.models.generateContent({
            model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image',
            contents: { parts: [...parts, {text: prompt}] },
            config: { imageConfig: {aspectRatio: '9:16'} }
        });
        return {
            id: idx.toString(),
            angleName: angle,
            imageBase64: res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "",
            motionPrompt: `Slow cinematic pan showing ${formData.productName} in ${formData.roomType}`
        };
    }));
    return results.filter(r => r.imageBase64);
};

export const generateProductInRoomScript = async (productName: string, context: string, scriptData: RoomScriptData, count: number): Promise<SceneScriptItem[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    Write a ${count}-scene video script for selling furniture/decor.
    Product: ${productName}. Context: ${context}.
    Angle: ${scriptData.sellingAngle}. Tone: ${scriptData.scriptTone}.
    Language: ${scriptData.language}.
    Return JSON: { "scenes": [ { "sceneNumber": 1, "visualDescription": "...", "voiceoverText": "..." } ] }
    `;
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: prompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        const list = Array.isArray(json) ? json : json.scenes || [];
        return list.map((item: any, i: number) => ({ ...item, id: i.toString() }));
    } catch { return []; }
};

export const generateTextToSpeech = async (text: string, voice: string, speed: number): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
        },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";
};

export const generateScriptFromImage = async (img: string, name: string, lang: string, tone: string, plat: string) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `Write a ${plat} caption/script for this product image. Product: ${name}. Tone: ${tone}. Language: ${lang}. Include Hook, Body, and CTA.`;
    const res = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [{inlineData: {data: img, mimeType: 'image/png'}}, {text: prompt}] }
    });
    return res.text || "";
};

export const analyzeOneShotInput = async (file: File) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const part = await fileToGenerativePart(file);
    const prompt = `Analyze this product. Return JSON: { "productName": "...", "productDescription": "...", "suggestedAudience": "...", "usps": ["...", "..."], "suggestedGreetings": ["..."] }`;
    try {
        const res = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: { parts: [part, {text: prompt}] }, config: { responseMimeType: 'application/json' } });
        return extractJSON(res.text || "{}");
    } catch { return { productName: "Product" }; }
};

export const generateOneShotPlan = async (formData: OneShotFormData): Promise<OneShotScene[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    Create a ${formData.sceneCount}-scene script for a One-Shot Video Ad.
    Product: ${formData.productName}. Mode: ${formData.mode}. Platform: ${formData.platform}.
    Target: ${formData.targetAudience}. USPs: ${formData.usps?.join(', ')}.
    Language: ${formData.language}.
    
    Structure:
    1. Hook (Visual + Verbal)
    2. Value/Demo
    3. CTA
    
    Return JSON: { "scenes": [ { "sceneNumber": 1, "visual_direction": { "subject_action": "...", "lighting_atmosphere": "..." }, "audio_direction": { "voiceover_script": "..." }, "camera_direction": { "movement": "..." } } ] }
    `;
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: prompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        const list = Array.isArray(json) ? json : json.scenes || [];
        return list.map((s: any, i: number) => mapToCinematicScene(s, i, 'Hook'));
    } catch { return []; }
};

export const generateOneShotKeyframe = async (formData: OneShotFormData, scene: OneShotScene): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if(formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    
    const prompt = `Scene Visual: ${scene.visual_direction.subject_action}. Mood: ${scene.visual_direction.lighting_atmosphere}. Mode: ${formData.mode}. Photorealistic 4K.`;
    
    const res = await ai.models.generateContent({ 
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, {text: prompt}] }, 
        config: { imageConfig: {aspectRatio: '9:16'} }
    });
    return res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const generateStorysellingContent = async (formData: StorysellingFormData): Promise<UGCScene[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    Write a viral Storyselling Script.
    Product: ${formData.productName}. Framework: ${formData.framework}. Hook: ${formData.hookType}.
    Pain Point: ${formData.painPoint}. Desired State: ${formData.desiredState}.
    Setting: ${formData.storySetting}. Mood: ${formData.mood}.
    Language: ${formData.language}.
    
    Create 5-7 scenes. Return JSON: { "scenes": [ { "sceneNumber": 1, "visual_direction": { "subject_action": "..." }, "audio_direction": { "voiceover_script": "..." } } ] }
    `;
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: prompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        const list = Array.isArray(json) ? json : json.scenes || [];
        return list.map((s: any, i: number) => mapToCinematicScene(s, i, 'Story'));
    } catch { return []; }
};

export const generateStorySceneImage = async (formData: StorysellingFormData, scene: UGCScene): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if(formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    
    const prompt = `Cinematic Story Scene. Setting: ${formData.storySetting}. Action: ${scene.visual_direction.subject_action}. Mood: ${formData.mood}. Photorealistic.`;
    
    const res = await ai.models.generateContent({ 
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, {text: prompt}] }, 
        config: { imageConfig: {aspectRatio: '9:16'} }
    });
    return res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const analyzeUnboxingContext = async (file: File) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const part = await fileToGenerativePart(file);
    const prompt = `Analyze product for unboxing. Return JSON: { "productName": "...", "suggestedBackgrounds": ["Cozy Desk", "Floor", "Bed"] }`;
    try {
        const res = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: { parts: [part, {text: prompt}] }, config: { responseMimeType: 'application/json' } });
        return extractJSON(res.text || "{}");
    } catch { return { productName: "Product", suggestedBackgrounds: ["Table"] }; }
};

export const generateUnboxingContent = async (formData: UnboxingFormData): Promise<UnboxingScene[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    Create an Unboxing Video Plan.
    Product: ${formData.productName}. Packaging: ${formData.packagingType}. Mood: ${formData.mood}.
    Length: ${formData.flowLength}.
    Language: ${formData.language}.
    
    Return JSON: { "scenes": [ { "sceneNumber": 1, "visual_direction": { "subject_action": "..." }, "audio_direction": { "voiceover_script": "..." } } ] }
    `;
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: prompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        const list = Array.isArray(json) ? json : json.scenes || [];
        return list.map((s: any, i: number) => mapToCinematicScene(s, i, 'Unboxing'));
    } catch { return []; }
};

export const regenerateUnboxingSceneImage = async (formData: UnboxingFormData, scene: UnboxingScene): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    
    const prompt = `Unboxing POV Shot. Action: ${scene.visual_direction.subject_action}. Product: ${formData.productName}. Background: ${formData.backgroundVibe}. Hands: ${formData.handGender}, ${formData.handSkinTone}. Photorealistic.`;
    
    const res = await ai.models.generateContent({ 
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, {text: prompt}] }, 
        config: { imageConfig: {aspectRatio: '9:16'} }
    });
    return res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const analyzeFnBProduct = async (file: File) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const part = await fileToGenerativePart(file);
    const prompt = `Analyze food/drink. Return JSON: { "productName": "...", "productDescription": "...", "temperature": "Hot/Cold...", "texture": "Crispy/Soft..." }`;
    try {
        const res = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: { parts: [part, {text: prompt}] }, config: { responseMimeType: 'application/json' } });
        return extractJSON(res.text || "{}");
    } catch { return { productName: "Food" }; }
};

export const generateFnBContent = async (formData: FnBFormData): Promise<FnBScene[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    Create a Food Porn / Commercial Video Plan.
    Product: ${formData.productName}. Temp: ${formData.temperature}. Texture: ${formData.texture}.
    Strategy: ${formData.strategy}. Motion: ${formData.motionFocus}.
    Language: ${formData.scriptLanguage}.
    
    Return JSON: { "scenes": [ { "sceneNumber": 1, "visual_direction": { "subject_action": "...", "lighting_atmosphere": "..." }, "audio_direction": { "voiceover_script": "..." } } ] }
    `;
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: prompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        const list = Array.isArray(json) ? json : json.scenes || [];
        return list.map((s: any, i: number) => mapToCinematicScene(s, i, 'FnB'));
    } catch { return []; }
};

export const regenerateFnBSceneImage = async (formData: FnBFormData, scene: FnBScene): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    
    const prompt = `Food Commercial Shot. Product: ${formData.productName}. Action: ${scene.visual_direction.subject_action}. Lighting: ${formData.lighting}. Environment: ${formData.environment}. Delicious, 4k macro.`;
    
    const res = await ai.models.generateContent({ 
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, {text: prompt}] }, 
        config: { imageConfig: {aspectRatio: '9:16'} }
    });
    return res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const analyzeFashionReelInput = async (file: File) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const part = await fileToGenerativePart(file);
    const prompt = `Analyze fashion item. Return JSON: { "productName": "...", "productDescription": "..." }`;
    try {
        const res = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: { parts: [part, {text: prompt}] }, config: { responseMimeType: 'application/json' } });
        return extractJSON(res.text || "{}");
    } catch { return { productName: "Fashion Item" }; }
};

export const generateFashionReelPlan = async (formData: FashionReelFormData): Promise<{scenes: FashionReelScene[], globalSettings: GlobalVisualSettings}> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const prompt = `
    Create a ${formData.sceneCount}-scene Fashion Reel Script.
    Product: ${formData.productName}. Mode: ${formData.showcaseMode}. Hook: ${formData.affiliateHook}.
    Audience: ${formData.targetAudience}. Language: ${formData.language}.
    
    Define Global Visuals: Environment (${formData.environment}), Lighting (${formData.lighting}).
    
    Return JSON: { 
        "globalSettings": { "location_details": "...", "lighting_anchor": "..." },
        "scenes": [ { "sceneNumber": 1, "visual_direction": { "subject_action": "..." }, "audio_direction": { "voiceover_script": "..." } } ] 
    }
    `;
    try {
        const res = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [{text: prompt}] },
            config: { responseMimeType: 'application/json' }
        });
        const json = extractJSON(res.text || "{}");
        const list = Array.isArray(json.scenes) ? json.scenes : [];
        const globalSettings = json.globalSettings || { location_details: formData.environment, lighting_anchor: formData.lighting };
        
        return {
            scenes: list.map((s: any, i: number) => mapToCinematicScene(s, i, 'Reel')),
            globalSettings
        };
    } catch { 
        return { scenes: [], globalSettings: { location_details: "", lighting_anchor: "" } }; 
    }
};

export const generateFashionReelKeyframe = async (formData: FashionReelFormData, scene: FashionReelScene, globalSettings?: GlobalVisualSettings): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts = [];
    if(formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if(formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    if(formData.backgroundMode === 'upload' && formData.customBackground) parts.push(await fileToGenerativePart(formData.customBackground));
    
    const locationPrompt = formData.backgroundMode === 'upload' ? "Use uploaded background reference." : `Location: ${globalSettings?.location_details || formData.environment}.`;
    
    const prompt = `Fashion Reel Frame. Action: ${scene.visual_direction.subject_action}. ${locationPrompt} Lighting: ${globalSettings?.lighting_anchor || formData.lighting}. Model: ${formData.gender} style. Photorealistic 4K.`;
    
    const res = await ai.models.generateContent({ 
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image', 
        contents: { parts: [...parts, {text: prompt}] }, 
        config: { imageConfig: {aspectRatio: '9:16'} }
    });
    return res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};

export const analyzeUGCContext = async (file: File): Promise<UGCAnalysisResult> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const imagePart = await fileToGenerativePart(file);
    
    const prompt = `
    Analyze this product for a Viral UGC Video Strategy.
    
    CRITICAL: ALL OUTPUT MUST BE IN INDONESIAN LANGUAGE (BAHASA INDONESIA).

    Tasks:
    1. Identify Product Name & Description.
    2. Determine best Target Audience (in Indonesian).
    3. List 3 Unique Selling Points (USPs) (in Indonesian).
    4. Create 4 Distinct Marketing Angles (Psychological Hooks) (in Indonesian).
       For each angle, provide: 
       - "title": A catchy name for the angle (e.g. "Si Skeptis", "Estetik Abis").
       - "description": Why this angle works (in Indonesian).
       - "hook": A specific first-sentence script hook (in Indonesian).
    5. Visual Suggestions:
       - "suggestedOutfits": 3 outfit styles for the model that match the product vibe (in Indonesian).
       - "suggestedVibes": 3 environment/lighting vibes (e.g. "Kamar Golden Hour", "Neon Cyberpunk") (in Indonesian).

    Return JSON:
    {
        "productName": "...",
        "productDescription": "...",
        "targetAudience": "...",
        "usps": ["...", "..."],
        "marketingAngles": [
            { "title": "...", "description": "...", "hook": "..." }
        ],
        "suggestedOutfits": ["...", "..."],
        "suggestedVibes": ["...", "..."]
    }
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: { parts: [imagePart, { text: prompt }] },
            config: { responseMimeType: 'application/json' }
        });
        
        const result = extractJSON(response.text || "{}");
        
        return {
            productName: result.productName || "Product",
            productDescription: result.productDescription || "",
            targetAudience: result.targetAudience || "General Audience",
            usps: ensureStringArray(result.usps),
            marketingAngles: Array.isArray(result.marketingAngles) ? result.marketingAngles : [],
            suggestedOutfits: ensureStringArray(result.suggestedOutfits),
            suggestedVibes: ensureStringArray(result.suggestedVibes)
        };
    } catch (e) {
        console.error("UGC Analysis Failed", e);
        return {
            productName: "Product",
            productDescription: "",
            targetAudience: "Gen Z",
            usps: [],
            marketingAngles: [],
            suggestedOutfits: [],
            suggestedVibes: []
        };
    }
};

export const generateUGCScriptAndStoryboard = async (formData: UGCCreatorFormData, angle?: MarketingAngle): Promise<{scenes: UGCScene[], globalSettings: GlobalVisualSettings}> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    
    const parts: any[] = [];
    if (formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if (formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    if (formData.backgroundMode === 'upload' && formData.customBackground) {
        parts.push(await fileToGenerativePart(formData.customBackground));
    }

    const angleContext = angle 
        ? `MARKETING ANGLE: ${angle.title}\nANGLE HOOK: ${angle.hook}\nANGLE STRATEGY: ${angle.description}`
        : `HOOK TEMPLATE: ${formData.hookTemplate}`;

    const sceneMatch = formData.sceneStrategy.match(/(\d+)/);
    const strictSceneCount = sceneMatch ? parseInt(sceneMatch[0]) : 3;

    const prompt = `
    ROLE: Viral TikTok Video Director & Scriptwriter.
    TASK: Create a scene-by-scene script and visual direction for a UGC video.
    
    PRODUCT: ${formData.productName}
    DESCRIPTION: ${formData.productDescription}
    TARGET AUDIENCE: ${formData.targetAudience}
    SCRIPT STYLE: ${formData.scriptStyle}
    LANGUAGE: ${formData.scriptLanguage} (MUST BE USED FOR VOICEOVER)
    
    ${angleContext}
    
    CONTEXT:
    - Model Gender: ${formData.modelGender}
    - Outfit Style: ${formData.modelOutfit}
    - Environment Vibe: ${formData.environmentVibe}
    
    SCENE COUNT: EXACTLY ${strictSceneCount} scenes.
    
    OUTPUT FORMAT: JSON with keys:
    {
      "globalSettings": {
        "location_details": "...",
        "lighting_anchor": "..."
      },
      "scenes": [
        {
          "sceneNumber": 1,
          "visual_direction": { "subject_action": "...", "lighting_atmosphere": "..." },
          "audio_direction": { "voiceover_script": "...", "voice_emotion": "..." },
          "camera_direction": { "angle": "...", "movement": "..." }
        }
      ]
    }
    `;

    try {
        const response = await ai.models.generateContent({
            model: formData.usePro ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview',
            contents: { parts: [...parts, { text: prompt }] },
            config: { 
                responseMimeType: 'application/json',
                thinkingConfig: formData.usePro ? { thinkingBudget: 32768 } : undefined
            }
        });

        const text = response.text || "{}";
        let json: any = extractJSON(text);

        let scenesRaw = Array.isArray(json.scenes) ? json.scenes : [];
        if (scenesRaw.length === 0 && Array.isArray(json)) scenesRaw = json;

        const scenes = scenesRaw.map((s: any, i: number) => mapToCinematicScene(s, i));
        const globalSettings = json.globalSettings || { location_details: formData.environmentVibe, lighting_anchor: 'Soft Natural Light' };

        return { scenes, globalSettings };
    } catch (e) {
        throw new Error("Failed to generate script.");
    }
};

export const generateUGCSceneImage = async (formData: UGCCreatorFormData, scene: UGCScene, globalSettings?: GlobalVisualSettings): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const parts: any[] = [];
    if (formData.productImage) parts.push(await fileToGenerativePart(formData.productImage));
    if (formData.modelImage) parts.push(await fileToGenerativePart(formData.modelImage));
    
    let worldLockPrompt = globalSettings ? `
    CRITICAL VISUAL CONSISTENCY:
    - The environment MUST BE EXACTLY: ${globalSettings.location_details}.
    - The lighting MUST BE EXACTLY: ${globalSettings.lighting_anchor}.
    ` : `Vibe: ${formData.environmentVibe}`;

    const prompt = `
    ID PRESERVATION MODE: The character in this image MUST be the EXACT SAME person as the first reference image provided. 
    ${worldLockPrompt}
    SCENE ACTION: ${scene.visual_direction.subject_action}.
    STYLE: RAW UGC / TIKTOK AMATEUR.
    DETAILS: Model Outfit: ${formData.modelOutfit}.
    `;

    const response = await ai.models.generateContent({
        model: formData.usePro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image',
        contents: { parts: [...parts, { text: prompt }] },
        config: { 
            imageConfig: { aspectRatio: '9:16' } 
        }
    });

    return response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data || "";
};
