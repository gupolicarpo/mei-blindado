import React from 'react';
import { Transaction, TransactionType } from '../types';
import { parseAppDate } from '../utils/date';

interface Props {
  transactions: Transaction[];
  userCategories: string[];
  onClose: () => void;
}

const SalesConsolidatedTable: React.FC<Props> = ({ transactions, userCategories, onClose }) => {
  const revenueTransactions = transactions.filter((t) => t.type === TransactionType.REVENUE);

  const categories = [...userCategories.filter((c) => c !== 'Outros'), 'Outros'];
  const dataMap: Record<string, Record<string, any>> = {};

  revenueTransactions.forEach((t) => {
    const date = parseAppDate(t.date);
    if (!date) return;

    const year = date.getFullYear();
    const monthIndex = date.getMonth();
    const monthName = date.toLocaleString('pt-BR', { month: 'long' });
    const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const category = t.platform && categories.includes(t.platform) ? t.platform : 'Outros';

    if (!dataMap[key]) {
      dataMap[key] = { _year: year, _month: monthIndex, _monthName: monthName };
      categories.forEach((cat) => {
        dataMap[key][cat] = 0;
      });
    }

    dataMap[key][category] += t.amount;
  });

  const sortedKeys = Object.keys(dataMap).sort((a, b) => {
    const rowA = dataMap[a];
    const rowB = dataMap[b];
    if (rowA._year !== rowB._year) return rowB._year - rowA._year;
    return rowB._month - rowA._month;
  });

  const columnTotals = categories.reduce((acc, category) => {
    acc[category] = revenueTransactions
      .filter((t) => (t.platform && categories.includes(t.platform) ? t.platform : 'Outros') === category)
      .reduce((sum, t) => sum + t.amount, 0);
    return acc;
  }, {} as Record<string, number>);

  const grandTotal = revenueTransactions.reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="fixed inset-0 z-[110] bg-slate-900/95 backdrop-blur-sm flex items-center justify-center p-4 sm:p-10">
      <div className="bg-white w-full max-w-6xl rounded-3xl shadow-2xl flex flex-col max-h-[90vh]">
        <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-3xl">
          <div>
            <h2 className="text-2xl font-black text-slate-800 tracking-tight italic uppercase">
              Consolidado por Origem de Receita
            </h2>
            <p className="text-sm text-slate-500 font-medium">
              Visao contabil detalhada de faturamento por origem
            </p>
          </div>
          <button
            onClick={onClose}
            className="bg-slate-200 hover:bg-rose-100 hover:text-rose-600 text-slate-600 p-3 rounded-2xl transition-all"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-auto p-8">
          {sortedKeys.length === 0 ? (
            <div className="text-center py-20 text-gray-400 italic">Nenhum dado de faturamento encontrado.</div>
          ) : (
            <table className="w-full border-collapse" style={{ minWidth: `${200 + categories.length * 140}px` }}>
              <thead>
                <tr className="bg-slate-800 text-white text-[10px] uppercase tracking-widest font-black">
                  <th className="p-4 text-left rounded-tl-xl border border-slate-700">Periodo</th>
                  {categories.map((category) => (
                    <th key={category} className="p-4 text-right border border-slate-700">
                      {category}
                    </th>
                  ))}
                  <th className="p-4 text-right rounded-tr-xl border border-slate-700 bg-indigo-600">
                    Total Mensal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {sortedKeys.map((key, idx) => {
                  const row = dataMap[key];
                  const rowTotal = categories.reduce((sum, category) => sum + (row[category] || 0), 0);

                  return (
                    <tr key={key} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                      <td className="p-4 border border-gray-200">
                        <div className="text-xs font-black text-slate-800 uppercase">{row._monthName}</div>
                        <div className="text-[10px] text-slate-400 font-bold">{row._year}</div>
                      </td>
                      {categories.map((category) => (
                        <td
                          key={category}
                          className={`p-4 text-right border border-gray-200 font-medium text-sm ${
                            (row[category] || 0) === 0 ? 'text-gray-300' : 'text-slate-600'
                          }`}
                        >
                          R$ {(row[category] || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                      ))}
                      <td className="p-4 text-right border border-gray-200 bg-indigo-50 font-black text-indigo-700 text-sm">
                        R$ {rowTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
                  <td className="p-4 border border-gray-300 rounded-bl-xl uppercase text-[10px]">Total</td>
                  {categories.map((category) => (
                    <td key={category} className="p-4 text-right border border-gray-300 text-sm">
                      R$ {(columnTotals[category] || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                  ))}
                  <td className="p-4 text-right border border-gray-300 bg-indigo-600 text-white rounded-br-xl text-sm">
                    R$ {grandTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="p-6 bg-gray-50 border-t border-gray-100 text-center">
          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
            MEI Blindado - Consolidado de Origens de Receita
          </p>
        </div>
      </div>
    </div>
  );
};

export default SalesConsolidatedTable;
