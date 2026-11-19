import React from 'react';
import { Transaction, TransactionType } from '../types';

interface Props {
  transactions: Transaction[];
  userCategories: string[];
}

// Paleta de cores para até 8 categorias — roda ciclicamente
const COLOR_PALETTE = [
  { bg: 'bg-indigo-50',  border: 'border-indigo-200', text: 'text-indigo-700',  bar: '#4f46e5' },
  { bg: 'bg-yellow-50',  border: 'border-yellow-200', text: 'text-yellow-700',  bar: '#ca8a04' },
  { bg: 'bg-emerald-50', border: 'border-emerald-200',text: 'text-emerald-700', bar: '#059669' },
  { bg: 'bg-orange-50',  border: 'border-orange-200', text: 'text-orange-700',  bar: '#ea580c' },
  { bg: 'bg-sky-50',     border: 'border-sky-200',    text: 'text-sky-700',     bar: '#0284c7' },
  { bg: 'bg-pink-50',    border: 'border-pink-200',   text: 'text-pink-700',    bar: '#db2777' },
  { bg: 'bg-violet-50',  border: 'border-violet-200', text: 'text-violet-700',  bar: '#7c3aed' },
  { bg: 'bg-gray-50',    border: 'border-gray-200',   text: 'text-gray-700',    bar: '#6b7280' },
];

const PlatformBreakdown: React.FC<Props> = ({ transactions, userCategories }) => {
  const revenueTransactions = transactions.filter(t => t.type === TransactionType.REVENUE);
  const totalRevenue = revenueTransactions.reduce((acc, t) => acc + t.amount, 0);

  // Garante que "Outros" é sempre a última categoria
  const allCategories = [
    ...userCategories.filter(c => c !== 'Outros'),
    'Outros',
  ];

  const stats = allCategories.map((cat, idx) => {
    const catTx = revenueTransactions.filter(t =>
      cat === 'Outros'
        ? !t.platform || !userCategories.filter(c => c !== 'Outros').includes(t.platform)
        : t.platform === cat
    );
    const amount = catTx.reduce((acc, t) => acc + t.amount, 0);
    const count  = catTx.length;
    const share  = totalRevenue > 0 ? (amount / totalRevenue) * 100 : 0;
    const color  = COLOR_PALETTE[idx % COLOR_PALETTE.length];
    return { name: cat, amount, count, share, color };
  });

  // Esconde categorias com zero se houver mais de 4 categorias total
  const visible = allCategories.length > 4
    ? stats.filter(s => s.amount > 0)
    : stats;

  if (visible.length === 0) return null;

  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-4">
        <h3 className="font-black text-xs uppercase tracking-widest text-gray-400">Origens de Receita</h3>
        <div className="h-px flex-1 bg-gray-100"></div>
      </div>

      <div className={`grid gap-4 ${visible.length <= 2 ? 'grid-cols-2' : visible.length === 3 ? 'grid-cols-3' : 'grid-cols-2 md:grid-cols-4'}`}>
        {visible.map(s => (
          <div key={s.name} className={`p-4 rounded-2xl border ${s.color.bg} ${s.color.border} shadow-sm hover:shadow-md transition-all`}>
            <div className="flex justify-between items-start mb-3">
              <span className={`text-[10px] font-black uppercase tracking-tighter ${s.color.text}`}>
                {s.name}
              </span>
              <span className="text-[10px] font-bold text-gray-400 bg-white/60 px-2 py-0.5 rounded-full">
                {s.count} {s.count === 1 ? 'lançamento' : 'lançamentos'}
              </span>
            </div>
            <div className="flex flex-col">
              <span className={`text-lg font-black leading-none mb-1 ${s.amount > 0 ? 'text-gray-900' : 'text-gray-300'}`}>
                R$ {s.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1 bg-white/50 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${s.share}%`, background: s.color.bar, opacity: 0.5 }}
                  />
                </div>
                <span className={`text-[10px] font-black ${s.color.text}`}>{s.share.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PlatformBreakdown;
