
import React from 'react';
import { FiscalStats } from '../types';

interface Props {
  stats: FiscalStats;
}

const FiscalStatus: React.FC<Props> = ({ stats }) => {
  const statusColors = {
    GREEN: 'bg-green-100 text-green-800 border-green-200',
    YELLOW: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    RED: 'bg-red-100 text-red-800 border-red-200'
  };

  const statusIcons = {
    GREEN: '✅ Seguro',
    YELLOW: '⚠️ Atenção',
    RED: '🚨 Perigo'
  };

  const ratioPercent = (stats.expenseRevenueRatio * 100).toFixed(1);

  return (
    <>
      {/* SEMÁFORO FISCAL */}
      <div className={`p-5 rounded-2xl border shadow-sm ${statusColors[stats.status]} transition-all flex flex-col justify-between`}>
        <div className="flex justify-between items-center mb-1">
          <h3 className="font-black uppercase text-[10px] tracking-widest opacity-70">Semáforo Fiscal</h3>
          <span className="text-xl">{statusIcons[stats.status]}</span>
        </div>
        <p className="text-[11px] font-medium leading-tight mt-auto">
          {stats.status === 'GREEN' && 'Contas equilibradas. Continue emitindo notas corretamente.'}
          {stats.status === 'YELLOW' && 'Compras aproximando do limite. Revise suas vendas.'}
          {stats.status === 'RED' && 'Risco iminente de desenquadramento ou fiscalização.'}
        </p>
      </div>

      {/* FATURAMENTO ANUAL */}
      <div className="p-5 rounded-2xl border bg-white shadow-sm border-gray-200 flex flex-col justify-between">
        <h3 className="text-gray-400 text-[10px] font-black uppercase tracking-widest mb-1">Faturamento (Anual)</h3>
        <div className="flex flex-col">
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-black text-slate-800">R$ {stats.totalRevenue.toLocaleString('pt-BR')}</span>
            <span className="text-gray-400 text-[9px] font-bold">/ R$ 81k</span>
          </div>
          <div className="w-full bg-gray-100 h-1.5 rounded-full mt-2 overflow-hidden">
            <div 
              className={`h-full transition-all duration-1000 ${stats.revenuePercentage > 90 ? 'bg-red-500' : 'bg-indigo-600'}`} 
              style={{ width: `${Math.min(stats.revenuePercentage, 100)}%` }}
            />
          </div>
          <p className="text-[9px] text-gray-400 mt-2 font-bold uppercase tracking-tighter">{stats.revenuePercentage.toFixed(1)}% do teto anual utilizado.</p>
        </div>
      </div>

      {/* RELAÇÃO COMPRAS/VENDAS */}
      <div className="p-5 rounded-2xl border bg-white shadow-sm border-gray-200 flex flex-col justify-between">
        <h3 className="text-gray-400 text-[10px] font-black uppercase tracking-widest mb-1">Compras vs Vendas (80%)</h3>
        <div className="flex flex-col">
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-black text-slate-800">{ratioPercent}%</span>
            <span className="text-gray-400 text-[9px] font-bold uppercase">de compras</span>
          </div>
          <div className="w-full bg-gray-100 h-1.5 rounded-full mt-2 overflow-hidden">
            <div 
              className={`h-full transition-all duration-1000 ${stats.expenseRevenueRatio >= 0.8 ? 'bg-red-500' : stats.expenseRevenueRatio >= 0.6 ? 'bg-yellow-500' : 'bg-green-500'}`} 
              style={{ width: `${Math.min(stats.expenseRevenueRatio * 100, 100)}%` }}
            />
          </div>
          <p className="text-[9px] text-gray-400 mt-2 font-bold uppercase tracking-tighter">Gasto: R$ {stats.totalExpenses.toLocaleString('pt-BR')}</p>
        </div>
      </div>
    </>
  );
};

export default FiscalStatus;
