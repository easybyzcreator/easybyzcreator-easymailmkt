
import { GoogleGenAI, Type } from "@google/genai";

export const generateEmailContent = async (theme: string, brandName: string) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Gere conteúdo para um email marketing persuasivo baseado no tema: "${theme}". O nome da marca é "${brandName}". Retorne um JSON estruturado em português do Brasil. Use gatilhos mentais de escassez e urgência se fizer sentido.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING, description: 'Assunto do email' },
            headline: { type: Type.STRING, description: 'Título principal atraente' },
            bodyText: { type: Type.STRING, description: 'Corpo do texto do email formatado com parágrafos' },
            buttonText: { type: Type.STRING, description: 'Texto curto para o botão de ação' }
          },
          required: ["subject", "headline", "bodyText", "buttonText"]
        }
      }
    });

    if (!response.text) throw new Error("Resposta vazia da IA");
    return JSON.parse(response.text);
  } catch (error: any) {
    throw error;
  }
};

export const generateEmailImage = async (prompt: string, aspectRatio: '1:1' | '16:9' | '4:3' = '1:1') => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { text: `Gere uma imagem profissional para e-mail marketing. Tema: ${prompt}. Estilo: Fotografia comercial de alta qualidade, limpa e moderna.` }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("Não foi possível extrair a imagem da resposta da IA.");
  } catch (error: any) {
    throw error;
  }
};
