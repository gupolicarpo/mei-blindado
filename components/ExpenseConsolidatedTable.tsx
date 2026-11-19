
import React from 'react';
import { Transaction, TransactionType } from '../types';
import { parseAppDate } from '../utils/date';

interface Props {
  transactions: Transaction[];
  onClose: () => void;
}

const ExpenseConsolidatedTable: React.FC<Props> = ({ transactions, onClose }) => {
  // Agrupar dados por Ano e Mês
  const dataMap: Record<string, any> = {};
  
  // Totais anuais para o Dashboard superior
  let totalAnnualRevenue = 0;
  let totalAnnualExpenses = 0;

  transactions.forEach(t => {
    const date = parseAppDate(t.date);
    if (!date) return;

    const year = date.getFullYear();
    const monthIndex = date.getMonth();
    const month = date.toLocaleString('pt-BR', { month: 'long' });
    const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

    if (!dataMap[key]) {
      dataMap[key] = { 
        _year: year, 
        _month: monthIndex, 
        _monthName: month,
        revenue: 0,
        expense: 0
      };
    }

    if (t.type === TransactionType.REVENUE) {
      dataMap[key].revenue += t.amount;
      totalAnnualRevenue += t.amount;
    } else {
      dataMap[key].expense += t.amount;
      totalAnnualExpenses += t.amount;
    }
  });

  // Ordenar chaves para processamento acumulado
  const sortedKeys = Object.keys(dataMap).sort((a, b) => {
    const dataA = dataMap[a];
    const dataB = dataMap[b];
    if (dataA._year !== dataB._year) return dataA._year - dataB._year; // Crescente para acumular
    return dataA._month - dataB._month;
  });

  // Calcular acumulados por ano
  const yearAccumulated: Record<number, { rev: number, exp: number }> = {};
  const processedRows = sortedKeys.map(key => {
    const row = dataMap[key];
    const year = row._year;
    
    if (!yearAccumulated[year]) {
      yearAccumulated[year] = { rev: 0, exp: 0 };
    }
    
    yearAccumulated[year].rev += row.revenue;
    yearAccumulated[year].exp += row.expense;

    const ytdRev = yearAccumulated[year].rev;
    const ytdExp = yearAccumulated[year].exp;
    const ytdLimit = ytdRev * 0.8;
    
    // REGRA DE OURO: Se o valor for muito baixo (ex: < 2000), consideramos "Estoque Inicial" e não erro.
    const TOLERANCE = 2000;
    const isOverLimit = ytdExp > ytdLimit && ytdExp > TOLERANCE;
    const isInitialStock = ytdExp <= TOLERANCE && ytdRev === 0;

    return {
      ...row,
      key,
      ytdRev,
      ytdExp,
      ytdLimit,
      isOverLimit,
      isInitialStock,
      margin: ytdLimit - ytdExp
    };
  }).reverse(); // Reverte para mostrar o mais recente no topo da tabela

  const maxAllowedPurchaseOverall = totalAnnualRevenue * 0.8;
  const progressionPercentage = maxAllowedPurchaseOverall > 0 
    ? (totalAnnualExpenses / maxAllowedPurchaseOverall) * 100 
    : 0;

  return (
    <div className="fixed inset-0 z-[110] bg-slate-900/95 backdrop-blur-sm flex items-center justify-center p-4 sm:p-10">
      <div className="bg-white w-full max-w-6xl rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-rose-50/50">
          <div>
            <h2 className="text-2xl font-black text-rose-900 tracking-tight italic uppercase">Gestão de Limite de Compras</h2>
            <p className="text-sm text-rose-700 font-medium italic">Análise inteligente de conformidade fiscal (Regra dos 80%)</p>
          </div>
          <button 
            onClick={onClose}
            className="bg-white hover:bg-rose-100 text-rose-600 p-3 rounded-2xl shadow-sm border border-rose-100 transition-all"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Dashboard Superior */}
        <div className="bg-slate-50 p-8 grid grid-cols-1 md:grid-cols-4 gap-6 border-b border-gray-200">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Faturamento Bruto</p>
            <p className="text-xl font-black text-slate-800">R$ {totalAnnualRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
          
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
            <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-1">Teto Compras (80%)</p>
            <p className="text-xl font-black text-indigo-600">R$ {maxAllowedPurchaseOverall.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
            <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest mb-1">Compras Realizadas</p>
            <p className="text-xl font-black text-rose-600">R$ {totalAnnualExpenses.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-center">
             <div className="flex justify-between items-end mb-2">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Uso do Limite</p>
                <span className={`text-xs font-black ${progressionPercentage > 90 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {progressionPercentage.toFixed(1)}%
                </span>
             </div>
             <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-1000 ${progressionPercentage > 85 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(progressionPercentage, 100)}%` }}
                />
             </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-auto p-8">
          <table className="w-full border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-slate-800 text-white text-[10px] uppercase tracking-widest font-black text-center">
                <th className="p-4 text-left rounded-tl-xl border border-slate-700">Mês / Ano</th>
                <th className="p-4 border border-slate-700">Venda no Mês</th>
                <th className="p-4 border border-slate-700 bg-slate-700">Teto Acumulado (YTD)</th>
                <th className="p-4 border border-slate-700">Compras no Mês</th>
                <th className="p-4 rounded-tr-xl border border-slate-700">Status Acumulado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {processedRows.map((row, idx) => (
                <tr key={row.key} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                  <td className="p-4 border border-gray-200">
                    <div className="flex flex-col">
                      <span className="text-xs font-black text-slate-800 uppercase">{row._monthName}</span>
                      <span className="text-[10px] text-slate-400 font-bold">{row._year}</span>
                    </div>
                  </td>
                  <td className="p-4 text-center border border-gray-200 text-slate-600 font-medium">
                    R$ {row.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="p-4 text-center border border-gray-200 bg-slate-100/30 font-bold text-slate-800 italic">
                    R$ {row.ytdLimit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                  <td className={`p-4 text-center border border-gray-200 font-black ${row.revenue === 0 && row.expense > 0 ? 'text-amber-600' : 'text-slate-700'}`}>
                    R$ {row.expense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="p-4 text-center border border-gray-200">
                    {row.isOverLimit ? (
                      <div className="flex flex-col items-center">
                        <span className="text-[9px] bg-rose-600 text-white px-2 py-0.5 rounded-full font-black uppercase mb-1">⚠️ Excesso Real</span>
                        <span className="text-[10px] text-rose-600 font-bold">R$ {Math.abs(row.margin).toLocaleString('pt-BR')} acima</span>
                      </div>
                    ) : row.isInitialStock ? (
                      <div className="flex flex-col items-center">
                        <span className="text-[9px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-black uppercase mb-1">📦 Estoque Inicial</span>
                        <span className="text-[10px] text-amber-600 font-bold italic text-center leading-tight">Aguardando faturamento<br/>para equilibrar</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <span className="text-[9px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-black uppercase mb-1">✓ Saudável</span>
                        <span className="text-[10px] text-emerald-600 font-bold">Saldo: R$ {row.margin.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              
              {processedRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-20 text-center text-gray-400 italic">Nenhuma movimentação para análise acumulada.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Alerta Legislativo */}
        <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-4 max-w-3xl">
            <div className="bg-indigo-500 p-2 rounded-xl">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-[10px] leading-relaxed opacity-80">
              <strong>Lógica Blindada:</strong> O status agora avalia o acumulado do ano. Compras para formação de estoque inicial (até R$ 2.000,00) são permitidas mesmo sem faturamento prévio, visando a natureza prática do início de operações.
            </p>
          </div>
          <div className="hidden lg:block text-right">
             <p className="text-[9px] font-black uppercase text-indigo-400 tracking-widest">Year-To-Date (YTD) Analysis</p>
             <p className="text-[8px] opacity-40">MEI BLINDADO V2.1</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExpenseConsolidatedTable;
