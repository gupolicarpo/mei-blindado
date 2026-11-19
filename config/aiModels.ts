// config/aiModels.ts
//
// ARQUIVO DE CONFIGURAÇÃO CENTRAL DE IA
// ─────────────────────────────────────
// Altere aqui para trocar modelos sem mexer em nenhum outro arquivo.
//
// REGRA FIXA (não altere):
//   processDocument → sempre Gemini  (único provider com OCR multimodal confiável)
//   speakAlert      → sempre Gemini TTS
//
// CONFIGURÁVEL:
//   chat       → conversa com o assistente fiscal
//   audit      → relatório de auditoria com análise de risco
//
// PROVIDERS DISPONÍVEIS: 'gemini' | 'openai'
//
// MODELOS GEMINI:
//   gemini-2.5-flash                      — melhor custo-benefício, raciocínio fiscal
//   gemini-2.5-flash-lite-preview-06-17   — mais barato, bom para chat simples
//
// MODELOS OPENAI:
//   gpt-4o-mini   — mais barato, rápido, bom para chat e textos curtos (~$0.15/1M input)
//   gpt-4o        — mais capaz, melhor para auditoria complexa (~$2.50/1M input)
//   o1-mini       — raciocínio, mais lento mas preciso para análises

export type Provider = 'gemini' | 'openai';

export interface ModelConfig {
  provider: Provider;
  model: string;
  /** Descrição para fins de log/debug */
  label: string;
}

const AI_MODELS = {
  // ── Fixos (não altere) ──────────────────────────────────────────────────
  documentOCR: {
    provider: 'gemini' as Provider,
    model: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash — OCR de notas fiscais',
  },
  tts: {
    provider: 'gemini' as Provider,
    model: 'gemini-2.5-flash-preview-tts',
    label: 'Gemini TTS — alertas de voz',
  },

  // ── Configuráveis — troque provider e model livremente ─────────────────
  chat: {
    provider: 'gemini' as Provider,
    model: 'gemini-2.5-flash-lite-preview-06-17',
    label: 'Gemini 2.5 Flash Lite — chat fiscal',
    //
    // Para usar OpenAI no chat, substitua pelas linhas abaixo:
    // provider: 'openai' as Provider,
    // model: 'gpt-4o-mini',
    // label: 'GPT-4o Mini — chat fiscal',
  },

  audit: {
    provider: 'gemini' as Provider,
    model: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash — relatório de auditoria',
    //
    // Para usar OpenAI na auditoria, substitua pelas linhas abaixo:
    // provider: 'openai' as Provider,
    // model: 'gpt-4o',
    // label: 'GPT-4o — relatório de auditoria',
  },
} as const satisfies Record<string, ModelConfig>;

export default AI_MODELS;
