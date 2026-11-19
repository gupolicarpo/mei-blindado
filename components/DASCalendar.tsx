
import React from 'react';
import { DASPayment } from '../types';

interface Props {
  payments: DASPayment[];
  onToggle: (month: number) => void;
}

const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const DASCalendar: React.FC<Props> = ({ payments, onToggle }) => {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-bold text-gray-800">Calendário de DAS (Impostos)</h3>
        <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-full">Ano Corrente</span>
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
        {months.map((name, i) => {
          const isPaid = payments.find(p => p.month === i)?.paid;
          return (
            <button
              key={name}
              onClick={() => onToggle(i)}
              className={`flex flex-col items-center p-2 rounded-xl border transition-all ${
                isPaid 
                ? 'bg-green-50 border-green-200 text-green-700' 
                : 'bg-gray-50 border-gray-100 text-gray-400 hover:border-gray-300'
              }`}
            >
              <span className="text-[10px] uppercase font-bold">{name}</span>
              <div className={`w-4 h-4 mt-1 rounded-full border-2 flex items-center justify-center ${
                isPaid ? 'bg-green-500 border-green-500' : 'border-gray-300'
              }`}>
                {isPaid && <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20"><path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/></svg>}
              </div>
            </button>
          );
        })}
      </div>
      <p className="text-[10px] text-gray-400 mt-4 italic">* O vencimento é todo dia 20 de cada mês.</p>
    </div>
  );
};

export default DASCalendar;
