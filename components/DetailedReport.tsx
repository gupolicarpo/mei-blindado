
import React from 'react';
import { FiscalStats } from '../types';

interface Props {
  stats: FiscalStats;
  onClose: () => void;
}

const DetailedReport: React.FC<Props> = ({ stats, onClose }) => {
  const remainingLimit = stats.revenueLimit - stats.totalRevenue;
  const currentMonth = new Date().getMonth() + 1;
  const monthsRemaining = 12 - currentMonth + 1;
  const recommendedMonthly = remainingLimit > 0 ? (remainingLimit / Math.max(monthsRemaining, 1)) : 0;
  
  const profit = stats.totalRevenue - stats.totalExpenses;

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
      <div className="bg-white w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden transform transition-all scale-100 opacity-100">
        
        {/* Header do Relatório */}
        <div className="bg-indigo-600 px-8 py-8 text-white flex justify-between items-start">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className={`text-[10px] font-black px-2 py-1 rounded uppercase ${stats.status === 'RED' ? 'bg-rose-500' : 'bg-indigo-500'}`}>
                ESTADO: {stats.status}
              </span>
              <h2 className="text-2xl font-black italic tracking-tighter">RELATÓRIO DE BLINDAGEM</h2>
            </div>
            <p className="text-indigo-100 text-sm font-medium">Análise consolidada do ano fiscal de {new Date().getFullYear()}</p>
          </div>
          <button 
            onClick={onClose}
            className="bg-white/10 hover:bg-white/20 p-2 rounded-xl transition-all"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 lg:p-10 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* COLUNA 1: FATURAMENTO E LIMITES */}
            <div className="space-y-6">
              <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Faturamento e Limites</h4>
              
              <div className="bg-gray-50 p-6 rounded-3xl">
                <p className="text-xs text-gray-500 mb-1">Saldo Disponível (Anual)</p>
                <h3 className={`text-xl font-black ${remainingLimit < 5000 ? 'text-rose-600' : 'text-gray-900'}`}>
                  R$ {remainingLimit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </h3>
                <div className="mt-4 w-full bg-gray-200 h-1.5 rounded-full">
                  <div 
                    className="bg-indigo-600 h-full rounded-full transition-all duration-1000" 
                    style={{ width: `${Math.min(stats.revenuePercentage, 100)}%` }}
                  />
                </div>
              </div>

              <div className="bg-indigo-50 p-6 rounded-3xl border border-indigo-100">
                <p className="text-xs text-indigo-600 font-bold uppercase mb-2">Projeção Recomendada</p>
                <p className="text-xs text-indigo-900 leading-tight">
                  Sua média mensal de vendas até o fim do ano deve ser de:
                </p>
                <h3 className="text-xl font-black text-indigo-700 mt-2">
                  R$ {recommendedMonthly.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </h3>
                <p className="text-[10px] text-indigo-400 mt-1">* Com base nos {monthsRemaining} meses restantes.</p>
              </div>
            </div>

            {/* COLUNA 2: ANÁLISE DE RISCO (80%) */}
            <div className="space-y-6">
              <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Relação de Compras (80%)</h4>
              
              <div className="bg-gray-50 p-6 rounded-3xl flex flex-col items-center justify-center text-center">
                <div className="relative w-24 h-24 mb-4">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="48" cy="48" r="42" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-gray-200" />
                    <circle 
                      cx="48" cy="48" r="42" stroke="currentColor" strokeWidth="8" fill="transparent" 
                      strokeDasharray={264}
                      strokeDashoffset={264 - (264 * Math.min(stats.expenseRevenueRatio, 1)) }
                      className={`transition-all duration-1000 ${stats.expenseRevenueRatio > 0.8 ? 'text-rose-500' : 'text-emerald-500'}`} 
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-black">{(stats.expenseRevenueRatio * 100).toFixed(0)}%</span>
                  </div>
                </div>
                <p className="text-xs font-bold text-gray-700">Índice de Compras</p>
                <p className="text-[10px] text-gray-400 mt-2 px-2">
                  {stats.expenseRevenueRatio > 0.8 
                    ? 'ALERTA: Risco de malha fina por excesso de compras.' 
                    : 'Dentro da margem de segurança fiscal.'}
                </p>
              </div>

              <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100">
                <p className="text-xs text-emerald-600 font-bold uppercase mb-1">Lucro Bruto (Aprox.)</p>
                <h3 className="text-xl font-black text-emerald-700">
                  R$ {profit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </h3>
              </div>
            </div>

            {/* COLUNA 3: CHECKLIST */}
            <div className="space-y-6">
              <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Saúde Fiscal</h4>
              
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs ${stats.dasPaidCount >= currentMonth - 1 ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                    {stats.dasPaidCount >= currentMonth - 1 ? '✓' : '!'}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-800">DAS do Ano</p>
                    <p className="text-[10px] text-gray-500">{stats.dasPaidCount} meses quitados.</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs ${stats.revenuePercentage > 95 ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'}`}>
                    {stats.revenuePercentage > 95 ? '!' : '✓'}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-800">Teto de 81k</p>
                    <p className="text-[10px] text-gray-500">{stats.revenuePercentage.toFixed(1)}% utilizado.</p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gray-900 rounded-2xl text-white">
                <p className="text-[10px] font-bold text-indigo-400 mb-1 uppercase">DICA BLINDADA</p>
                <p className="text-[10px] leading-tight opacity-70">
                  Evite fazer compras no seu CNPJ que ultrapassem 80% do que você emite de nota de venda. Isso evita que o governo ache que você está escondendo faturamento.
                </p>
              </div>
            </div>

          </div>
        </div>

        <div className="bg-gray-50 p-4 flex justify-center border-t border-gray-100">
          <p className="text-[9px] text-gray-400 font-bold uppercase tracking-tighter">MEI BLINDADO - RELATÓRIO EXECUTIVO FISCAL</p>
        </div>
      </div>
    </div>
  );
};

export default DetailedReport;
