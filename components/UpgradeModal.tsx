import React, { useEffect, useState } from 'react';
import { FREE_SCAN_LIMIT, FREE_TRANSACTION_LIMIT } from '../hooks/useFiscalState';
import {
  PlayBillingProduct,
  PlayBillingPurchase,
  getPlayMonthlyProducts,
  isNativeAndroidBilling,
  openPlaySubscriptionManager,
  purchasePlayMonthlySubscription,
  restorePlayMonthlySubscription,
} from '../services/playBilling';

interface Props {
  onClose: () => void;
  reason: 'limit' | 'feature';
  featureName?: string;
  onSubscriptionActivated?: (purchase: PlayBillingPurchase) => Promise<boolean> | boolean;
}

const PAGSEGURO_MONTHLY_LINK = 'https://pag.ae/81Bks5jHN';
const PAGSEGURO_ANNUAL_LINK = 'https://pag.ae/81BksHf7G';

const UpgradeModal: React.FC<Props> = ({
  onClose,
  reason,
  featureName,
  onSubscriptionActivated,
}) => {
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState('');
  const [monthlyProduct, setMonthlyProduct] = useState<PlayBillingProduct | null>(null);
  const [billingReady, setBillingReady] = useState(false);

  useEffect(() => {
    if (!isNativeAndroidBilling()) return;

    let cancelled = false;

    const loadProducts = async () => {
      setBillingLoading(true);
      setBillingError('');

      try {
        const products = await getPlayMonthlyProducts();
        if (cancelled) return;
        setMonthlyProduct(products[0] ?? null);
        setBillingReady(true);
      } catch (error) {
        if (cancelled) return;
        setBillingError(error instanceof Error ? error.message : 'Nao foi possivel carregar a assinatura.');
      } finally {
        if (!cancelled) setBillingLoading(false);
      }
    };

    void loadProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  const monthlyOffer = monthlyProduct?.offers[0] ?? null;

  const handleNativeSubscribe = async () => {
    if (!billingReady || !monthlyProduct) {
      setBillingError('Assinatura mensal ainda nao carregou. Tente novamente.');
      return;
    }

    setBillingLoading(true);
    setBillingError('');

    try {
      const { purchase, pending } = await purchasePlayMonthlySubscription(monthlyOffer?.offerToken);

      if (pending || purchase.purchaseState === 'PENDING') {
        setBillingError('A assinatura ficou pendente no Google Play. Aguarde a confirmacao.');
        return;
      }

      const activated = (await onSubscriptionActivated?.(purchase)) ?? true;
      if (!activated) return;

      onClose();
    } catch (error) {
      setBillingError(error instanceof Error ? error.message : 'Nao foi possivel iniciar a assinatura.');
    } finally {
      setBillingLoading(false);
    }
  };

  const handleNativeRestore = async () => {
    setBillingLoading(true);
    setBillingError('');

    try {
      const { purchases } = await restorePlayMonthlySubscription();
      const restoredPurchase = purchases.find((purchase) => purchase.purchaseState === 'PURCHASED');

      if (!restoredPurchase) {
        setBillingError('Nenhuma assinatura mensal ativa foi encontrada nesta conta do Google Play.');
        return;
      }

      const activated = (await onSubscriptionActivated?.(restoredPurchase)) ?? true;
      if (!activated) return;

      onClose();
    } catch (error) {
      setBillingError(error instanceof Error ? error.message : 'Nao foi possivel restaurar a assinatura.');
    } finally {
      setBillingLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 p-8 text-center">
          <div className="mb-3 text-4xl">{reason === 'limit' ? '🔒' : '⭐'}</div>
          <h2 className="mb-1 text-xl font-black text-white">
            {reason === 'limit' ? 'Limite gratuito atingido' : `${featureName} e exclusivo do Pro`}
          </h2>
          <p className="text-sm text-indigo-200">
            {reason === 'limit'
              ? `Plano gratis: ${FREE_TRANSACTION_LIMIT} lancamentos + ${FREE_SCAN_LIMIT} scans`
              : 'Faca upgrade para acessar todos os recursos'}
          </p>
        </div>

        <div className="px-6 pb-3 pt-5">
          {billingError && (
            <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-600">
              {billingError}
            </div>
          )}

          <div className="mb-5 space-y-2">
            {[
              'Lancamentos ilimitados',
              'Scans de notas fiscais ilimitados',
              'Relatorio de auditoria com IA',
              'Exportar e importar backup',
              'Historico completo por ano',
              'Alertas proativos avancados',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 text-sm text-slate-700">
                <span className="font-bold text-emerald-500">✓</span>
                {item}
              </div>
            ))}
          </div>

          {isNativeAndroidBilling() ? (
            <div className="mb-4 space-y-3">
              <div className="relative rounded-2xl border-2 border-indigo-400 bg-indigo-50 p-5 text-center">
                <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-indigo-600 px-3 py-0.5 text-[9px] font-black uppercase tracking-widest text-white">
                  Assinatura mensal
                </div>
                <div className="mb-1 text-xs font-black uppercase tracking-widest text-indigo-400">
                  Google Play
                </div>
                <div className="text-2xl font-black text-indigo-700">
                  {monthlyOffer?.formattedPrice ?? 'R$14,90'}
                </div>
                <div className="mb-3 text-xs text-indigo-400">
                  {monthlyOffer?.billingPeriod === 'P1M'
                    ? 'renovacao mensal automatica'
                    : 'assinatura mensal'}
                </div>
                <button
                  onClick={() => void handleNativeSubscribe()}
                  disabled={billingLoading || !billingReady}
                  className="block w-full rounded-xl bg-indigo-600 py-3 text-xs font-bold uppercase tracking-widest text-white transition-all hover:bg-indigo-700 disabled:opacity-50"
                >
                  {billingLoading ? 'Processando...' : 'Assinar no Google Play'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => void handleNativeRestore()}
                  disabled={billingLoading}
                  className="w-full rounded-xl bg-slate-100 py-2.5 text-[11px] font-bold uppercase tracking-widest text-slate-700 transition-all hover:bg-slate-200 disabled:opacity-50"
                >
                  Restaurar
                </button>
                <button
                  onClick={() => void openPlaySubscriptionManager()}
                  disabled={billingLoading}
                  className="w-full rounded-xl bg-slate-100 py-2.5 text-[11px] font-bold uppercase tracking-widest text-slate-700 transition-all hover:bg-slate-200 disabled:opacity-50"
                >
                  Gerenciar
                </button>
              </div>
            </div>
          ) : (
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border-2 border-gray-200 p-4 text-center">
                <div className="mb-1 text-xs font-black uppercase tracking-widest text-gray-400">Mensal</div>
                <div className="text-2xl font-black text-slate-800">R$14,90</div>
                <div className="mb-3 text-xs text-gray-400">por mes</div>
                <a
                  href={PAGSEGURO_MONTHLY_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full rounded-xl bg-slate-100 py-2 text-xs font-bold uppercase tracking-widest text-slate-700 transition-all hover:bg-slate-200"
                >
                  Assinar
                </a>
              </div>
              <div className="relative rounded-2xl border-2 border-indigo-400 bg-indigo-50 p-4 text-center">
                <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-indigo-600 px-3 py-0.5 text-[9px] font-black uppercase tracking-widest text-white">
                  2 meses gratis
                </div>
                <div className="mb-1 text-xs font-black uppercase tracking-widest text-indigo-400">Anual</div>
                <div className="text-2xl font-black text-indigo-700">R$99</div>
                <div className="mb-3 text-xs text-indigo-400">por ano</div>
                <a
                  href={PAGSEGURO_ANNUAL_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full rounded-xl bg-indigo-600 py-2 text-xs font-bold uppercase tracking-widest text-white transition-all hover:bg-indigo-700"
                >
                  Assinar
                </a>
              </div>
            </div>
          )}

          <button
            onClick={onClose}
            className="w-full py-2 text-xs text-gray-400 transition-colors hover:text-gray-600"
          >
            Continuar no plano gratis
          </button>
        </div>
      </div>
    </div>
  );
};

export default UpgradeModal;
