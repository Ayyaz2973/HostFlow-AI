import { GoogleGenAI, Type } from "@google/genai";

async function callGemini(prompt: string | any[], model?: string, config?: any) {
  // Try server first
  try {
    const response = await fetch('/api/gemini/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, model, config })
    });
    
    if (response.ok) {
      return response.json();
    }
  } catch (e) {
    console.log("Server API not available, trying client-side...");
  }

  // Fallback to client-side if key is available
  const clientKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (clientKey) {
    const ai = new GoogleGenAI({ apiKey: clientKey });
    const modelName = model || "gemini-3-flash-preview";
    const result = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config
    });
    return { text: result.text };
  }

  throw new Error('Gemini API key not found in environment');
}

export interface GenerationOptions {
  propertyType: string;
  location: string;
  vibe: 'Luxurious' | 'Cozy' | 'Modern' | 'Adventurous' | 'Historic' | 'Charming' | 'Rustic';
  targetAudience: string;
  keyFeatures: string[];
  language?: string;
  seoKeywords?: string;
  checkInInstructions?: string;
  localRecommendations?: string;
  emergencyContact?: string;
  model?: string;
  customPrompt?: string;
}

export const generateHostContent = async (prompt: string, model?: string) => {
  try {
    const data = await callGemini(prompt, model);
    return data.text || "No content generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Failed to generate content. Check server configuration.");
  }
};

export const generateListingContent = async (options: GenerationOptions) => {
  const modelName = options.model || "gemini-3-flash-preview";
  const languagePrompt = options.language ? `IMPORTANT: Generate ALL content in ${options.language}.` : '';
  const prompt = `Generate a world-class Airbnb listing title and description for a ${options.vibe} ${options.propertyType} in ${options.location}.
  Target Audience: ${options.targetAudience}
  Key Features: ${options.keyFeatures.join(', ')}
  ${languagePrompt}
  
  ${options.seoKeywords ? `CRITICAL: Naturally incorporate these SEO keywords for search optimization: ${options.seoKeywords}.` : ''}

  Return the response in JSON format with:
  - 'title' (catchy, click-worthy, SEO-optimized)
  - 'description' (engaging, story-driven, highlighting benefits)
  - 'seoKeywords' (a comma-separated string of the keywords optimized for).`;

  const data = await callGemini(prompt, modelName, {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        seoKeywords: { type: Type.STRING }
      },
      required: ["title", "description", "seoKeywords"]
    }
  });

  return JSON.parse(data.text || '{}');
};

export const generateWelcomeLetter = async (options: GenerationOptions) => {
  const modelName = options.model || "gemini-3-flash-preview";
  const languagePrompt = options.language ? `IMPORTANT: Write the entire letter in ${options.language}.` : '';
  const prompt = `Write a warm, world-class welcome letter for guests staying at a ${options.vibe} ${options.propertyType} in ${options.location}.
  ${languagePrompt}
  
  Please incorporate these specific details if provided:
  ${options.checkInInstructions ? `- Check-in Instructions: ${options.checkInInstructions}` : ''}
  ${options.localRecommendations ? `- Local Recommendations: ${options.localRecommendations}` : ''}
  ${options.emergencyContact ? `- Emergency Contact: ${options.emergencyContact}` : ''}
  - Property Highlights: ${options.keyFeatures.join(', ')}

  The letter should include a space for host name and guest name. The tone should be ${options.vibe}.
  Return the response in JSON format with 'subject' and 'body'.`;

  const data = await callGemini(prompt, modelName, {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        subject: { type: Type.STRING },
        body: { type: Type.STRING }
      },
      required: ["subject", "body"]
    }
  });

  return JSON.parse(data.text || '{}');
};

export const generateGuidebook = async (options: GenerationOptions) => {
  const modelName = options.model || "gemini-3-flash-preview";
  const languagePrompt = options.language ? `IMPORTANT: Translate all names and tips into ${options.language}.` : '';
  const prompt = `Generate a "Local Secret Guidebook" for guests staying in ${options.location}.
  ${languagePrompt}
  Include categories like 'Best Morning Coffee', 'Dinner with a View', 'Hidden Outdoor Spot', 'Local Living', and critically: 'Local Events & Festivals' (actual upcoming or recurring notable events in ${options.location}).
  
  For each spot or event, provide:
  - 'category'
  - 'placeName'
  - 'tip' (include dates/descriptions for events)
  - 'vibe' (one word descriptor)

  Return as a JSON array of objects.`;

  const data = await callGemini(prompt, modelName, {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          placeName: { type: Type.STRING },
          tip: { type: Type.STRING },
          vibe: { type: Type.STRING }
        },
        required: ["category", "placeName", "tip", "vibe"]
      }
    }
  });

  return JSON.parse(data.text || '[]');
};

export const generateReviewReply = async (reviewText: string, tone: string, model?: string) => {
  const modelName = model || "gemini-3-flash-preview";
  const prompt = `Generate a professional and warm response to this guest review: "${reviewText}". 
  The tone should be ${tone}. Address any specific points mentioned in the review.
  Return as JSON with a 'reply' field.`;

  const data = await callGemini(prompt, modelName, {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        reply: { type: Type.STRING }
      },
      required: ["reply"]
    }
  });

  return JSON.parse(data.text || '{}');
};

export const generateSocialMedia = async (options: GenerationOptions) => {
  const modelName = options.model || "gemini-3-flash-preview";
  const languagePrompt = options.language ? `IMPORTANT: Write the caption in ${options.language}.` : '';
  const prompt = `Create a high-engagement Instagram/Facebook post caption for a ${options.vibe} ${options.propertyType} in ${options.location}.
  ${languagePrompt}
  Include 5-7 relevant hashtags. Focus on the experience of staying there.
  Return as JSON with 'caption' and 'hashtags' (array).`;

  const data = await callGemini(prompt, modelName, {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        caption: { type: Type.STRING },
        hashtags: { type: Type.ARRAY, items: { type: Type.STRING } }
      },
      required: ["caption", "hashtags"]
    }
  });

  return JSON.parse(data.text || '{}');
};

export const generateHouseRules = async (options: GenerationOptions) => {
  const modelName = options.model || "gemini-3-flash-preview";
  const languagePrompt = options.language ? `IMPORTANT: Write all rules in ${options.language}.` : '';
  const prompt = `Generate a set of clear, respectful house rules for a ${options.propertyType}. 
  ${languagePrompt}
  Include standard rules (No smoking, quiet hours) and one unique rule based on these features: ${options.keyFeatures.join(', ')}.
  Return as JSON array of strings.`;

  const data = await callGemini(prompt, modelName, {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    }
  });

  return JSON.parse(data.text || '[]');
};

export const generateMarketingPlan = async (options: GenerationOptions) => {
  const modelName = options.model || "gemini-3-flash-preview";
  const languagePrompt = options.language ? `Generate the plan in ${options.language}.` : '';
  const prompt = `Create a 3-step digital marketing strategy for a vacation rental host.
  Property: ${options.vibe || 'Modern'} ${options.propertyType} in ${options.location}.
  Target Audience: ${options.targetAudience}.
  ${languagePrompt}

  Return JSON with:
  - 'channels' (array of suggested social platforms)
  - 'strategy' (detailed paragraph of approach)
  - 'newsletter' (a sample email to send to past guests inviting them back)
  - 'growthTip' (one pro tip for increasing bookings)`;

  const data = await callGemini(prompt, modelName, {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        channels: { type: Type.ARRAY, items: { type: Type.STRING } },
        strategy: { type: Type.STRING },
        newsletter: { type: Type.STRING },
        growthTip: { type: Type.STRING }
      },
      required: ["channels", "strategy", "newsletter", "growthTip"]
    }
  });

  return JSON.parse(data.text || '{}');
};

export const generateImageForListing = async (prompt: string, style: string = "Photorealistic") => {
  const fullPrompt = `${prompt}. Style: ${style}. High resolution, professional architecture and interior photography.`;

  try {
    const response = await fetch('/api/gemini/generate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        prompt: fullPrompt,
        config: {
          imageConfig: {
            aspectRatio: "16:9",
            imageSize: "1K"
          }
        }
      })
    });
    
    if (!response.ok) throw new Error('Failed to generate image via server');
    const data = await response.json();
    if (!data.imageUrl) throw new Error("No image data returned from server.");
    return data.imageUrl;
  } catch (error) {
    console.error("Gemini Image API Error:", error);
    throw error;
  }
};
