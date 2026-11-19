import React, { useState } from 'react';
import { Transaction, TransactionType } from '../types';
import { parseAppDate } from '../utils/date';

interface Props {
  transactions: Transaction[];
  onRemove: (id: string) => void;
}

const platformColors: Record<string, string> = {
  'Mercado Livre': 'bg-yellow-100 text-yellow-700',
  'Magazine Luiza': 'bg-blue-100 text-blue-700',
  'Amazon':         'bg-orange-100 text-orange-700',
  'Outros':         'bg-gray-100 text-gray-700',
};

const TransactionList: React.FC<Props> = ({ transactions, onRemove }) => {
  // FIX: modal de confirmação React — sem window.confirm (não funciona em iframes / mobile)
  const [pendingDelete, setPendingDelete] = useState<{ id: string; description: string } | null>(null);

  const confirmDelete = () => {
    if (pendingDelete) {
      onRemove(pendingDelete.id);
      setPendingDelete(null);
    }
  };

  if (transactions.length === 0) {
    return (
      <div className="bg-white rounded-2xl border p-12 text-center border-dashed border-gray-300">
        <p className="text-gray-400 font-medium italic">Sem faturamento registrado até o momento.</p>
      </div>
    );
  }

  return (
    <>
      {/* Modal de confirmação */}
      {pendingDelete && (
        <div className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm">
            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <h3 className="font-black text-gray-900 text-base mb-1">Remover lançamento?</h3>
              <p className="text-sm text-gray-500 leading-snug">
                "<span className="font-semibold text-gray-700">{pendingDelete.description}</span>" será removido permanentemente.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setPendingDelete(null)}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-xl text-sm transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl text-sm transition-colors"
              >
                Remover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabela */}
      <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-gray-50 flex justify-between items-center bg-white">
          <div>
            <h3 className="font-bold text-gray-800">Lançamentos</h3>
            <p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Detalhamento Financeiro</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50/50 text-[10px] text-gray-400 uppercase tracking-widest font-black">
              <tr>
                <th className="px-6 py-4">Data / Plataforma</th>
                <th className="px-6 py-4">Descrição</th>
                <th className="px-6 py-4 text-right">Valor</th>
                <th className="px-6 py-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {transactions.map(t => (
                <tr key={t.id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      {/* FIX: +T12:00 evita que a data seja interpretada como UTC e apareça um dia antes */}
                      <span className="text-xs text-gray-500 font-medium">
                        {parseAppDate(t.date)?.toLocaleDateString('pt-BR') ?? 'Data invalida'}
                      </span>
                      {t.type === TransactionType.REVENUE && (
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full w-fit uppercase ${platformColors[t.platform || 'Outros']}`}>
                          {t.platform || 'Outros'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-bold text-gray-700 block">{t.description}</span>
                    <span className="text-[10px] text-gray-400 font-mono">{t.cnpj || 'Sem CNPJ'}</span>
                  </td>
                  <td className={`px-6 py-4 text-sm font-black text-right ${
                    t.type === TransactionType.REVENUE ? 'text-emerald-600' : 'text-rose-600'
                  }`}>
                    {t.type === TransactionType.REVENUE ? '+' : '-'} R$ {t.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => setPendingDelete({ id: t.id, description: t.description })}
                      // FIX: sempre visível em mobile (touch), hover-only em desktop
                      className="p-2 text-gray-300 hover:text-rose-600 transition-all sm:opacity-0 sm:group-hover:opacity-100"
                      aria-label={`Remover ${t.description}`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};

export default TransactionList;
