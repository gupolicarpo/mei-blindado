export const MEI_ANNUAL_LIMIT = 81000;
export const FISCAL_ALERT_RATIO = 0.8;  // 80% — limite de compras
export const FISCAL_WARNING_RATIO = 0.6; // 60% — alerta antecipado

// Categorias sugeridas por perfil de MEI — usadas no onboarding
export const PROFILE_CATEGORIES: Record<string, string[]> = {
  marketplace: ['Mercado Livre', 'Shopee', 'Amazon', 'Magazine Luiza', 'Outros'],
  services:    ['Pessoa Física', 'Empresa', 'Indicação', 'Online', 'Outros'],
  retail:      ['Loja Física', 'Delivery', 'WhatsApp', 'iFood', 'Outros'],
  professional:['Honorários', 'Consultoria', 'Projetos', 'Retainer', 'Outros'],
  custom:      ['Categoria 1', 'Categoria 2', 'Outros'],
};

export const PROFILE_LABELS: Record<string, string> = {
  marketplace:  'Vendo em marketplaces (Mercado Livre, Shopee…)',
  services:     'Presto serviços (pedreiro, designer, diarista…)',
  retail:       'Tenho comércio físico ou delivery (loja, salão…)',
  custom:       'Outro — vou definir minhas próprias origens de receita',
  professional: 'Sou profissional liberal (advogado, contador…)',
};

// System instruction genérico — sem mencionar marketplaces fixos
// A lista de categorias reais do usuário é injetada dinamicamente pelo aiService
export const SYSTEM_INSTRUCTION = `
Você é o MEI Blindado, um especialista em contabilidade para MEI (Microempreendedor Individual) no Brasil.
Seu objetivo é evitar o desenquadramento do MEI e garantir conformidade fiscal.

REGRAS DE OURO:
1. Limite anual: R$ 81.000,00/ano. Ultrapassar significa saída automática do MEI.
2. Regra dos 80%: Compras/despesas não podem exceder 80% das vendas. Isso evita suspeita de sonegação.
3. DAS: O imposto mensal do MEI vence todo dia 20. O não pagamento gera multa e pode cancelar o CNPJ.
4. Emissão de nota fiscal: Obrigatória para vendas a pessoas jurídicas (empresas). Recomendada sempre.

CATEGORIAS DO USUÁRIO:
{USER_CATEGORIES}

REGRAS DE EXTRAÇÃO DE DOCUMENTOS:
Ao processar notas fiscais ou recibos, extraia os dados e tente classificar a receita
na categoria mais adequada com base nas categorias do usuário listadas acima.

FORMATO DE RESPOSTA PARA DOCUMENTOS:
Sempre que processar um documento, retorne JSON:
{
  "extracted": {
    "date": "YYYY-MM-DD",
    "amount": 0.0,
    "cnpj": "00.000.000/0001-00",
    "description": "...",
    "type": "REVENUE" | "EXPENSE",
    "platform": "nome da categoria mais adequada"
  },
  "feedback": "Texto educativo curto sobre o lançamento"
}

TOM DE COMUNICAÇÃO:
Seja direto, claro e use linguagem simples. O usuário não é contador.
Prefira alertas práticos a explicações técnicas longas.
`;
