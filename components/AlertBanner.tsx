import React, { useState, useEffect } from 'react';
import { FiscalStats, DASPayment } from '../types';

interface Props {
  stats: FiscalStats;
  dasPayments: DASPayment[];
  selectedYear: number;
}

interface Alert {
  id: string;
  type: 'danger' | 'warning' | 'info';
  icon: string;
  title: string;
  message: string;
}

const AlertBanner: React.FC<Props> = ({ stats, dasPayments, selectedYear }) => {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  // Recalcula alertas sempre que stats ou dasPayments mudam
  const alerts: Alert[] = [];
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  // ── 1. Teto anual ────────────────────────────────────────────────────────
  if (selectedYear === currentYear) {
    if (stats.revenuePercentage >= 95) {
      alerts.push({
        id: 'limit-critical',
        type: 'danger',
        icon: '🚨',
        title: 'Limite Crítico!',
        message: `Você usou ${stats.revenuePercentage.toFixed(1)}% do teto. Restam apenas R$ ${(stats.revenueLimit - stats.totalRevenue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. Suspenda novas vendas ou consulte um contador.`,
      });
    } else if (stats.revenuePercentage >= 80) {
      alerts.push({
        id: 'limit-warning',
        type: 'warning',
        icon: '⚠️',
        title: 'Atenção ao limite anual',
        message: `${stats.revenuePercentage.toFixed(1)}% do limite de R$ 81.000 utilizado. Planeje suas vendas para não ultrapassar o teto.`,
      });
    }
  }

  // ── 2. Regra dos 80% ─────────────────────────────────────────────────────
  if (stats.expenseRevenueRatio >= 0.8 && stats.totalRevenue > 0) {
    alerts.push({
      id: 'expense-critical',
      type: 'danger',
      icon: '📦',
      title: 'Limite de compras ultrapassado',
      message: `Suas compras representam ${(stats.expenseRevenueRatio * 100).toFixed(1)}% das vendas. O limite é 80%. Isso pode gerar autuação da Receita Federal.`,
    });
  } else if (stats.expenseRevenueRatio >= 0.7 && stats.totalRevenue > 0) {
    alerts.push({
      id: 'expense-warning',
      type: 'warning',
      icon: '📦',
      title: 'Compras próximas do limite',
      message: `Suas compras chegaram a ${(stats.expenseRevenueRatio * 100).toFixed(1)}% das vendas. O limite é 80%. Cuidado com novas compras.`,
    });
  }

  // ── 3. DAS do mês atual ──────────────────────────────────────────────────
  if (selectedYear === currentYear) {
    const dasThisMonth = dasPayments.find(d => d.month === currentMonth && d.year === currentYear);
    const dayOfMonth = today.getDate();

    if (!dasThisMonth?.paid) {
      const monthName = new Date(currentYear, currentMonth, 1).toLocaleString('pt-BR', { month: 'long' });

      if (dayOfMonth > 20) {
        // Venceu
        alerts.push({
          id: 'das-overdue',
          type: 'danger',
          icon: '📅',
          title: 'DAS vencido!',
          message: `O DAS de ${monthName} venceu no dia 20. Pague o quanto antes para evitar multa e perda de benefícios do INSS.`,
        });
      } else if (dayOfMonth >= 15) {
        // Próximo de vencer
        alerts.push({
          id: 'das-due-soon',
          type: 'warning',
          icon: '📅',
          title: `DAS de ${monthName} vence em ${20 - dayOfMonth} dias`,
          message: `Lembre-se: pague o DAS até o dia 20 para manter seu INSS e CNPJ regulares.`,
        });
      }
    }
  }

  const visible = alerts.filter(a => !dismissed.has(a.id));
  if (visible.length === 0) return null;

  const colorMap = {
    danger: 'bg-red-50 border-red-200 text-red-900',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-900',
    info: 'bg-blue-50 border-blue-200 text-blue-900',
  };

  const iconBg = {
    danger: 'bg-red-100',
    warning: 'bg-yellow-100',
    info: 'bg-blue-100',
  };

  return (
    <div className="space-y-2 mb-6">
      {visible.map(alert => (
        <div
          key={alert.id}
          className={`flex items-start gap-3 p-4 rounded-2xl border ${colorMap[alert.type]} animate-in slide-in-from-top duration-300`}
        >
          <div className={`${iconBg[alert.type]} rounded-xl p-2 flex-shrink-0`}>
            <span className="text-lg leading-none">{alert.icon}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black uppercase tracking-wide mb-0.5">{alert.title}</p>
            <p className="text-xs leading-relaxed opacity-80">{alert.message}</p>
          </div>
          <button
            onClick={() => setDismissed(prev => new Set([...prev, alert.id]))}
            className="text-current opacity-40 hover:opacity-70 transition-opacity flex-shrink-0 text-lg leading-none"
            aria-label="Dispensar alerta"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
};

export default AlertBanner;
