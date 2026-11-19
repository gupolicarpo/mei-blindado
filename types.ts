export enum TransactionType {
  REVENUE = 'REVENUE',
  EXPENSE = 'EXPENSE'
}

// Antes era uma union fixa de marketplaces.
// Agora é string livre — o usuário define suas próprias categorias no onboarding.
export type PlatformType = string;

export interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: TransactionType;
  platform?: PlatformType;
  cnpj?: string;
  source?: string; // 'upload' | 'manual'
}

export interface DASPayment {
  month: number; // 0-11
  year: number;
  paid: boolean;
}

export interface FiscalStats {
  totalRevenue: number;
  totalExpenses: number;
  revenueLimit: number;
  revenuePercentage: number;
  expenseRevenueRatio: number;
  status: 'GREEN' | 'YELLOW' | 'RED';
  dasPaidCount: number;
}

export interface Message {
  role: 'user' | 'model';
  parts: { text: string }[];
}

// Perfis de MEI para o onboarding — cada um sugere categorias diferentes
export type MEIProfile =
  | 'marketplace'   // vende em plataformas online
  | 'services'      // presta serviços (pedreiro, designer, etc)
  | 'retail'        // comércio físico (loja, salão)
  | 'professional'  // profissional liberal (advogado, contador)
  | 'custom';       // define do zero