import { SYSTEM_INSTRUCTION } from '../constants';
import AI_MODELS, { Provider } from '../config/aiModels';
import { getApiEndpoint } from './apiBaseUrl';

const PROXY: Record<Provider, () => string> = {
  gemini: () => getApiEndpoint('/api/gemini'),
  openai: () => getApiEndpoint('/api/openai'),
};

async function callGemini(model: string, body: object): Promise<any> {
  const endpoint = PROXY.gemini();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, ...body }),
  });

  if (!res.ok) {
    throw new Error(`Gemini [${res.status}]: ${await res.text()}`);
  }

  return res.json();
}

async function callOpenAI(model: string, messages: any[], systemPrompt: string): Promise<string> {
  const endpoint = PROXY.openai();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      max_tokens: 1024,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI [${res.status}]: ${await res.text()}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

function geminiText(data: any): string {
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

export const processDocument = async (base64Image: string, mimeType: string) => {
  const { model } = AI_MODELS.documentOCR;

  const data = await callGemini(model, {
    contents: [
      {
        parts: [
          { inlineData: { mimeType, data: base64Image } },
          {
            text:
              'Extraia os dados fiscais rigorosamente em JSON. Regras: date em YYYY-MM-DD; amount deve ser o valor total final apenas em numero; type deve ser exatamente REVENUE para venda/recebimento e EXPENSE para compra/entrada; platform deve ser o marketplace/origem identificavel ou "Outros".',
          },
        ],
      },
    ],
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          extracted: {
            type: 'OBJECT',
            properties: {
              date: { type: 'STRING' },
              amount: { type: 'NUMBER' },
              cnpj: { type: 'STRING' },
              description: { type: 'STRING' },
              type: { type: 'STRING' },
              platform: { type: 'STRING' },
            },
            required: ['date', 'amount', 'description', 'type'],
          },
          feedback: { type: 'STRING' },
        },
      },
    },
  });

  try {
    return JSON.parse(geminiText(data) || '{}');
  } catch {
    return {};
  }
};

export const chatWithAssistant = async (message: string, history: any[]): Promise<string> => {
  const { provider, model } = AI_MODELS.chat;

  if (provider === 'openai') {
    const openAiMessages = history.map((m) => ({
      role: m.role === 'model' ? 'assistant' : 'user',
      content: m.parts?.[0]?.text ?? '',
    }));
    openAiMessages.push({ role: 'user', content: message });
    return callOpenAI(model, openAiMessages, SYSTEM_INSTRUCTION);
  }

  const contents = [
    ...history.map((m) => ({ role: m.role, parts: m.parts })),
    { role: 'user', parts: [{ text: message }] },
  ];

  const data = await callGemini(model, {
    contents,
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
  });

  return geminiText(data) || 'Desculpe, nao consegui processar sua pergunta agora.';
};

export const generateAudit = async (transactions: any[], stats: any): Promise<string> => {
  const { provider, model } = AI_MODELS.audit;

  const prompt = `Analise este historico de transacoes MEI: ${JSON.stringify(transactions)}.
Status atual: Faturamento R$ ${stats.totalRevenue}, Compras R$ ${stats.totalExpenses}.
Gere um relatorio de auditoria curto (max. 200 palavras) com 3 pontos de atencao e um veredito de risco (Baixo, Medio ou Alto).`;

  if (provider === 'openai') {
    return callOpenAI(model, [{ role: 'user', content: prompt }], SYSTEM_INSTRUCTION);
  }

  const data = await callGemini(model, {
    contents: [{ parts: [{ text: prompt }] }],
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
  });

  return geminiText(data) || 'Nao foi possivel gerar o relatorio.';
};

export const speakAlert = async (text: string): Promise<void> => {
  const { model } = AI_MODELS.tts;

  try {
    const data = await callGemini(model, {
      contents: [{ parts: [{ text: `Diga de forma curta e profissional: ${text}` }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
        },
      },
    });

    const base64Audio = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) return;

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const audioCtx = new AudioCtx({ sampleRate: 24000 });

    const binary = atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const pcm = new Int16Array(bytes.buffer);
    const audioBuffer = audioCtx.createBuffer(1, pcm.length, 24000);
    const channel = audioBuffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) {
      channel[i] = pcm[i] / 32768.0;
    }

    const source = audioCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioCtx.destination);
    source.start();
  } catch (error) {
    console.error('Erro ao reproduzir alerta de voz:', error);
  }
};
