import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import { useFiscalState } from './hooks/useFiscalState';
import FiscalStatus from './components/FiscalStatus';
import PlatformBreakdown from './components/PlatformBreakdown';
import Chat from './components/Chat';
import TransactionList from './components/TransactionList';
import DASCalendar from './components/DASCalendar';
import DetailedReport from './components/DetailedReport';
import SalesConsolidatedTable from './components/SalesConsolidatedTable';
import ExpenseConsolidatedTable from './components/ExpenseConsolidatedTable';
import Onboarding, { shouldShowOnboarding } from './components/Onboarding';
import AlertBanner from './components/AlertBanner';
import LoginScreen from './components/LoginScreen';
import UpgradeModal from './components/UpgradeModal';
import { generateAudit, processDocument } from './services/aiService';
import {
  PlayBillingPurchase,
  getActivePlayMonthlySubscriptions,
  isNativeAndroidBilling,
} from './services/playBilling';
import { Transaction, TransactionType, PlatformType } from './types';
import { getDateYear, normalizeDateInput } from './utils/date';

const inferDocumentMimeType = (file: File) => {
  if (file.type) return file.type;

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';

  return 'application/octet-stream';
};

const normalizeExtractedAmount = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (typeof value !== 'string') return null;

  const cleaned = value.replace(/[^\d,.-]/g, '').trim();
  if (!cleaned) return null;

  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const normalizeExtractedType = (...values: unknown[]): TransactionType | null => {
  const combined = values
    .filter((value): value is string => typeof value === 'string')
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean)
    .join(' | ');

  if (!combined) return null;

  if (
    ['REVENUE', 'RECEITA', 'VENDA', 'VENDAS', 'INCOME', 'SALE', 'SALES', 'SAIDA', 'RECEBIMENTO'].some((token) =>
      combined.includes(token),
    )
  ) {
    return TransactionType.REVENUE;
  }
  if (
    ['EXPENSE', 'DESPESA', 'DESPESAS', 'COMPRA', 'COMPRAS', 'COST', 'PURCHASE', 'BUY', 'ENTRADA'].some((token) =>
      combined.includes(token),
    )
  ) {
    return TransactionType.EXPENSE;
  }

  return null;
};

const buildTransactionFromExtracted = (
  extracted: any,
  fallbackDescription: string,
): Omit<Transaction, 'id'> | null => {
  const date = normalizeDateInput(extracted?.date);
  const amount = normalizeExtractedAmount(extracted?.amount);
  const type = normalizeExtractedType(extracted?.type, extracted?.description, fallbackDescription);
  const description = String(extracted?.description ?? fallbackDescription).trim() || fallbackDescription;
  const cnpj = typeof extracted?.cnpj === 'string' ? extracted.cnpj.trim() || undefined : undefined;
  const platformName =
    typeof extracted?.platform === 'string' && extracted.platform.trim()
      ? extracted.platform.trim()
      : 'Outros';

  if (!date || amount === null || !type || !description) return null;

  return {
    date,
    amount,
    description,
    cnpj,
    type,
    platform: type === TransactionType.REVENUE ? (platformName as PlatformType) : undefined,
    source: 'upload',
  };
};

const App: React.FC = () => {
  // ── Auth ─────────────────────────────────────────────────────────────
  const {
    user,
    profile,
    isPro,
    loading: authLoading,
    authError,
    signInWithGoogle,
    signOut,
    deleteAccount,
    refreshProfile,
    syncProStatus,
    configured,
  } = useAuth();

  // ── Estado fiscal (agora recebe userId e isPro) ───────────────────────
  const {
    transactions, stats, dasPayments, userCategories,
    selectedYear, setSelectedYear, loading: dataLoading,
    canAddTransaction, freeUsagePercent, freeLimit,
    canScan, freeScanUsed, freeScanLimit,
    totalTransactionCount, availableYears,
    addTransaction, removeTransaction, toggleDas,
    saveUserCategories, exportData, importData,
    migrateFromLocalStorage,
  } = useFiscalState(user?.id ?? null, isPro);

  useEffect(() => {
    try {
      console.log(
        `[APP] render-state ${JSON.stringify({
          configured,
          authLoading,
          hasUser: Boolean(user),
          userId: user?.id ?? null,
          hasProfile: Boolean(profile),
          dataLoading,
          isPro,
        })}`
      );
    } catch {
      console.log('[APP] render-state');
    }
  }, [configured, authLoading, user, profile, dataLoading, isPro]);

  // Migra dados do localStorage quando usuário faz login pela primeira vez
  useEffect(() => {
    if (user) migrateFromLocalStorage();
  }, [user]);

  // ── UI state ──────────────────────────────────────────────────────────
  const [showOnboarding, setShowOnboarding]   = useState(false);
  const [auditLoading, setAuditLoading]       = useState(false);
  const [auditText, setAuditText]             = useState('');
  const [processingStatus, setProcessingStatus] = useState<{ current: number; total: number } | null>(null);
  const [showReport, setShowReport]           = useState(false);
  const [showTable, setShowTable]             = useState(false);
  const [showExpenseTable, setShowExpenseTable] = useState(false);
  const [deferredPrompt, setDeferredPrompt]   = useState<any>(null);
  const [blockedNotes, setBlockedNotes]       = useState<{ name: string; year: number; data: any }[]>([]);
  const [showBlockModal, setShowBlockModal]   = useState(false);
  const [errorMsg, setErrorMsg]               = useState('');
  const [showManualForm, setShowManualForm]   = useState(false);
  const [confirmSignOut, setConfirmSignOut]   = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [accountActionLoading, setAccountActionLoading] = useState(false);
  const [accountActionError, setAccountActionError] = useState('');

  // Modal de upgrade — 'limit' | 'feature' | null
  const [upgradeReason, setUpgradeReason]     = useState<'limit' | 'feature' | null>(null);
  const [upgradeFeature, setUpgradeFeature]   = useState('');

  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    description: '',
    amount: '',
    type: 'REVENUE' as 'REVENUE' | 'EXPENSE',
    platform: 'Outros' as PlatformType,
  });

  const noteInputRef   = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  // Mostra onboarding se for primeiro login e não tiver categorias ainda
  useEffect(() => {
    if (user && !dataLoading && userCategories.length === 0 && shouldShowOnboarding()) {
      setShowOnboarding(true);
    }
  }, [user, dataLoading, userCategories]);

  useEffect(() => {
    const handler = (e: any) => { e.preventDefault(); setDeferredPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Verifica se usuário voltou após pagamento (Stripe redireciona com ?payment=success)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'success') {
      refreshProfile();
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!user || !isNativeAndroidBilling()) return;

    let cancelled = false;

    const syncAndroidSubscription = async () => {
      try {
        const { purchases } = await getActivePlayMonthlySubscriptions();
        if (cancelled) return;

        const hasActiveSubscription = purchases.some((purchase) => purchase.purchaseState === 'PURCHASED');

        if (hasActiveSubscription !== isPro) {
          const result = await syncProStatus(hasActiveSubscription);
          if (!result.success && !cancelled) {
            setErrorMsg(result.error ?? 'Nao foi possivel sincronizar sua assinatura Google Play.');
            return;
          }

          if (!cancelled) {
            await refreshProfile();
          }
        }
      } catch (error) {
        if (!cancelled) {
          console.error('[BILLING] syncAndroidSubscription error', error);
        }
      }
    };

    void syncAndroidSubscription();

    return () => {
      cancelled = true;
    };
  }, [user?.id, isPro]);

  const handleSubscriptionActivated = async (_purchase: PlayBillingPurchase) => {
    const result = await syncProStatus(true);

    if (!result.success) {
      setErrorMsg(result.error ?? 'Nao foi possivel liberar o plano Pro apos a assinatura.');
      return false;
    }

    await refreshProfile();
    setUpgradeReason(null);
    setUpgradeFeature('');
    return true;
  };

  // ── Helpers de bloqueio freemium ──────────────────────────────────────
  const requirePro = (featureName: string): boolean => {
    if (isPro) return true;
    setUpgradeFeature(featureName);
    setUpgradeReason('feature');
    return false;
  };

  const requireCanAdd = (): boolean => {
    if (canAddTransaction) return true;
    setUpgradeReason('limit');
    return false;
  };

  // ── Auditoria IA (Pro only) ───────────────────────────────────────────
  const handleAudit = async () => {
    if (!requirePro('Relatório de auditoria com IA')) return;
    setAuditLoading(true);
    setAuditText('');
    try {
      const yearTrans = transactions.filter(t => getDateYear(t.date) === selectedYear);
      const report = await generateAudit(yearTrans, stats);
      setAuditText(report);
    } catch {
      setErrorMsg('Erro ao gerar auditoria. Verifique sua conexão.');
    } finally {
      setAuditLoading(false);
    }
  };

  // ── Upload de notas (Pro only) ────────────────────────────────────────
  const handleNotesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canScan) { setUpgradeReason('feature'); setUpgradeFeature(`Scan de notas fiscais (${freeScanUsed}/${freeScanLimit} usados)`); return; }
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList = Array.from(files) as File[];
    setProcessingStatus({ current: 0, total: fileList.length });
    const localBlocked: { name: string; year: number; data: any }[] = [];
    const failedFiles: string[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setProcessingStatus({ current: i + 1, total: fileList.length });
      try {
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve((reader.result as string).split(',')[1]);
          reader.readAsDataURL(file);
        });

        const result = await processDocument(base64, inferDocumentMimeType(file));
        const normalizedTransaction = buildTransactionFromExtracted(result?.extracted, file.name);

        if (!normalizedTransaction) {
          failedFiles.push(file.name);
          continue;
        }

        const extractedYear = getDateYear(normalizedTransaction.date);
        if (extractedYear === null) {
          failedFiles.push(file.name);
          continue;
        }

        if (extractedYear !== selectedYear) {
          localBlocked.push({ name: normalizedTransaction.description || file.name, year: extractedYear, data: normalizedTransaction });
          continue;
        }

        const inserted = await addTransaction(normalizedTransaction);
        if (!inserted) {
          failedFiles.push(file.name);
        }
      } catch (err) {
        failedFiles.push(file.name);
        console.error('Erro ao processar arquivo:', err);
      }
    }

    if (localBlocked.length > 0) { setBlockedNotes(localBlocked); setShowBlockModal(true); }
    if (failedFiles.length > 0) {
      alert(`Nao consegui importar ${failedFiles.length} arquivo(s): ${failedFiles.join(', ')}. Verifique se o PDF/imagem esta legivel e tente novamente.`);
    }
    setProcessingStatus(null);
    if (noteInputRef.current) noteInputRef.current.value = '';
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!requirePro('Importar backup')) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => importData(ev.target?.result as string);
    reader.readAsText(file);
  };

  const resolveBlock = async (year: number) => {
    const toImport = blockedNotes.filter(n => n.year === year);
    setSelectedYear(year);
    for (const n of toImport) {
      await addTransaction({
        date: n.data.date,
        amount: n.data.amount,
        description: n.data.description,
        cnpj: n.data.cnpj,
        type: n.data.type as TransactionType,
        platform: n.data.platform as PlatformType,
        source: 'upload',
      });
    }
    setShowBlockModal(false);
    setBlockedNotes([]);
  };

  const handleManualAdd = async () => {
    if (!requireCanAdd()) return;
    if (!form.description.trim() || !form.amount || parseFloat(form.amount) <= 0) return;
    await addTransaction({
      date: form.date, description: form.description.trim(),
      amount: parseFloat(form.amount), type: form.type as TransactionType,
      platform: form.type === 'REVENUE' ? form.platform : undefined, source: 'manual',
    });
    setForm({ date: new Date().toISOString().split('T')[0], description: '', amount: '', type: 'REVENUE', platform: 'Outros' });
    setShowManualForm(false);
  };

  const handleDeleteAccount = async () => {
    setAccountActionLoading(true);
    setAccountActionError('');

    const result = await deleteAccount();

    if (!result.success) {
      setAccountActionError(result.error ?? 'Nao foi possivel excluir a conta.');
      setAccountActionLoading(false);
      return;
    }

    setConfirmDeleteAccount(false);
    setConfirmSignOut(false);
    setAccountActionLoading(false);
  };

  // ── Loading / Login ───────────────────────────────────────────────────
  if (!configured) return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-8 text-center">
      <div className="text-4xl mb-4">⚙️</div>
      <h2 className="text-white font-black text-xl mb-2">Variáveis de ambiente não configuradas</h2>
      <p className="text-slate-400 text-sm mb-4">Crie o arquivo .env.local na raiz do projeto com:</p>
      <div className="bg-slate-800 rounded-xl p-4 text-left text-xs font-mono text-green-400">
        <p>VITE_SUPABASE_URL=https://xxx.supabase.co</p>
        <p>VITE_SUPABASE_ANON_KEY=eyJ...</p>
        <p>GEMINI_API_KEY=AIza...</p>
      </div>
      <p className="text-slate-500 text-xs mt-4">Após criar o arquivo, reinicie com: npx vite</p>
    </div>
  );

  if (authLoading) return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!user) return <LoginScreen onLogin={signInWithGoogle} authError={authError} />;

  if (dataLoading) return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
      <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-slate-400 text-sm font-medium">Carregando seus dados...</p>
    </div>
  );

  // ── Render principal ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20">

      {/* Onboarding */}
      {showOnboarding && (
        <Onboarding onComplete={async (cats) => { await saveUserCategories(cats); setShowOnboarding(false); }} />
      )}

      {/* Modal de upgrade freemium */}
      {upgradeReason && (
        <UpgradeModal
          reason={upgradeReason}
          featureName={upgradeFeature}
          onSubscriptionActivated={handleSubscriptionActivated}
          onClose={() => { setUpgradeReason(null); setUpgradeFeature(''); }}
        />
      )}

      {/* Modais de relatórios */}
      {showReport && <DetailedReport stats={stats} onClose={() => setShowReport(false)} />}
      {showTable && <SalesConsolidatedTable transactions={transactions} userCategories={userCategories} onClose={() => setShowTable(false)} />}
      {showExpenseTable && <ExpenseConsolidatedTable transactions={transactions} onClose={() => setShowExpenseTable(false)} />}

      {/* Modal confirmação de logout */}
      {confirmSignOut && (
        <div className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm text-center">
            <p className="font-black text-gray-900 mb-2">Sair da conta?</p>
            <p className="text-sm text-gray-500 mb-5">Seus dados ficam salvos na nuvem.</p>
            {accountActionError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-xs text-red-600">
                {accountActionError}
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setConfirmSignOut(false);
                  setAccountActionError('');
                }}
                disabled={accountActionLoading}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-xl text-sm transition-colors disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  setAccountActionLoading(true);
                  setAccountActionError('');
                  await signOut();
                  setConfirmSignOut(false);
                  setAccountActionLoading(false);
                }}
                disabled={accountActionLoading}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl text-sm transition-colors disabled:opacity-60"
              >
                {accountActionLoading ? 'Saindo...' : 'Sair'}
              </button>
            </div>
            <button
              onClick={() => {
                setConfirmDeleteAccount(true);
                setAccountActionError('');
              }}
              disabled={accountActionLoading}
              className="mt-4 text-sm font-bold text-red-600 hover:text-red-700 transition-colors disabled:opacity-60"
            >
              Excluir conta permanentemente
            </button>
            <a
              href="/account-deletion.html"
              target="_blank"
              rel="noreferrer"
              className="mt-3 block text-xs font-semibold text-slate-400 hover:text-slate-600"
            >
              Abrir pagina publica de exclusao
            </a>
          </div>
        </div>
      )}

      {confirmDeleteAccount && (
        <div className="fixed inset-0 z-[160] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm">
            <p className="font-black text-gray-900 mb-2 text-center">Excluir conta?</p>
            <p className="text-sm text-gray-500 mb-5 text-center">
              Essa acao apaga permanentemente seu perfil, lancamentos e categorias do MEI Blindado.
            </p>
            {accountActionError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-xs text-red-600">
                {accountActionError}
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setConfirmDeleteAccount(false);
                  setAccountActionError('');
                }}
                disabled={accountActionLoading}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-xl text-sm transition-colors disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={accountActionLoading}
                className="flex-1 bg-red-700 hover:bg-red-800 text-white font-bold py-3 rounded-xl text-sm transition-colors disabled:opacity-60"
              >
                {accountActionLoading ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal notas bloqueadas */}
      {showBlockModal && (
        <div className="fixed inset-0 z-[200] bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden border-4 border-rose-500">
            <div className="bg-rose-600 p-8 text-white text-center">
              <h2 className="text-2xl font-black uppercase tracking-tighter">Ano diferente detectado</h2>
              <p className="text-rose-100 text-sm mt-1">Notas de anos diferentes do exercício ativo ({selectedYear})</p>
            </div>
            <div className="p-8">
              <div className="space-y-2 mb-6 max-h-36 overflow-y-auto">
                {blockedNotes.map((note, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                    <span className="text-[10px] font-bold text-slate-500 truncate max-w-[150px] uppercase">{note.name}</span>
                    <span className="text-[10px] font-black bg-rose-100 text-rose-600 px-2 py-1 rounded-lg">ANO {note.year}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {Array.from(new Set(blockedNotes.map(n => n.year))).map((y: number) => (
                  <button key={y} onClick={() => resolveBlock(y)} className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-indigo-700 transition-all">
                    Mudar para {y} e Importar
                  </button>
                ))}
                <button onClick={() => { setShowBlockModal(false); setBlockedNotes([]); }} className="w-full bg-slate-100 text-slate-400 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-all">
                  Descartar e manter {selectedYear}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast de erro */}
      {errorMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[300] bg-red-600 text-white px-5 py-3 rounded-2xl shadow-xl text-sm font-bold flex items-center gap-3">
          {errorMsg}
          <button onClick={() => setErrorMsg('')} className="opacity-70 hover:opacity-100 text-lg leading-none">×</button>
        </div>
      )}

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-indigo-600 p-1.5 rounded-lg shadow-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black text-gray-900 tracking-tight italic uppercase hidden sm:block">MEI Blindado</h1>
              <div className="h-6 w-px bg-gray-200 mx-2 hidden sm:block"></div>
              <div className="flex flex-col">
                <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Ano Fiscal</label>
                <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="bg-slate-100 border border-slate-200 rounded-lg text-xs font-black text-indigo-600 uppercase tracking-widest px-3 py-1.5 focus:ring-2 focus:ring-indigo-500 cursor-pointer">
                  {availableYears.map(y => <option key={y} value={y}>Exercício {y}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Badge Pro / Grátis */}
            {isPro ? (
              <span className="hidden sm:flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 text-indigo-600 text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full">
                ⭐ Pro
              </span>
            ) : (
              <button onClick={() => setUpgradeReason('limit')}
                className="hidden sm:flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-600 text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full hover:bg-amber-100 transition-colors">
                {totalTransactionCount}/{freeLimit} grátis
              </button>
            )}

            {/* Instalar PWA */}
            {deferredPrompt && (
              <button onClick={async () => { deferredPrompt.prompt(); const { outcome } = await deferredPrompt.userChoice; if (outcome === 'accepted') setDeferredPrompt(null); }}
                className="hidden sm:flex bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-md hover:bg-emerald-700 items-center gap-2">
                ↓ Instalar
              </button>
            )}

            {/* Auditoria IA */}
            <button onClick={handleAudit} disabled={auditLoading}
              className="bg-indigo-600 text-white px-4 py-2 rounded-full text-xs font-bold shadow-md hover:bg-indigo-700 disabled:opacity-50 transition-all flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              {auditLoading ? 'Auditando...' : 'Auditoria'}
            </button>

            {/* Avatar + conta */}
            <button
              onClick={() => {
                setConfirmSignOut(true);
                setAccountActionError('');
              }}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
              title="Conta"
            >
              {profile?.avatar_url
                ? <img src={profile.avatar_url} className="w-8 h-8 rounded-full border-2 border-gray-200" alt="avatar" />
                : <div className="w-8 h-8 rounded-full bg-indigo-100 border-2 border-indigo-200 flex items-center justify-center text-indigo-600 font-black text-xs">
                    {profile?.name?.charAt(0) ?? user.email?.charAt(0) ?? 'U'}
                  </div>
              }
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Alertas proativos */}
        <AlertBanner stats={stats} dasPayments={dasPayments} selectedYear={selectedYear} />

        {/* Banner de upgrade para usuários grátis próximos do limite */}
        {!isPro && totalTransactionCount >= 3 && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-black text-amber-900">
                {totalTransactionCount >= freeLimit
                  ? 'Você atingiu o limite gratuito.'
                  : `${freeLimit - totalTransactionCount} lançamento${freeLimit - totalTransactionCount === 1 ? '' : 's'} restante${freeLimit - totalTransactionCount === 1 ? '' : 's'} no plano grátis.`}
              </p>
              <p className="text-xs text-amber-600 mt-0.5">Assine o Pro mensal para scans, auditoria e uso ilimitado.</p>
            </div>
            <button onClick={() => setUpgradeReason('limit')}
              className="flex-shrink-0 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs px-4 py-2 rounded-xl uppercase tracking-widest transition-colors">
              Ver Pro
            </button>
          </div>
        )}

        {/* Título */}
        <div className="flex items-center gap-2 mb-6">
          <span className={`w-2 h-2 rounded-full ${stats.status === 'GREEN' ? 'bg-emerald-500' : 'bg-rose-500'} animate-pulse`}></span>
          <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Escudo Fiscal Ativo — {selectedYear}</h2>
        </div>

        {/* Cards de status */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <FiscalStatus stats={stats} />
          <div className="flex flex-col gap-3">
            <button onClick={() => setShowExpenseTable(true)}
              className="group flex-1 bg-rose-600 border-none rounded-2xl p-4 flex flex-col items-center justify-center gap-3 hover:bg-rose-700 hover:shadow-xl transition-all shadow-md">
              <div className="w-10 h-10 bg-white/20 text-white rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <span className="text-[10px] font-black text-white uppercase tracking-widest text-center leading-tight">Gestão de Limite<br />de Compras</span>
            </button>
            <button onClick={() => setShowTable(true)}
              className="group flex-1 bg-[#F7C81A] border-none rounded-2xl p-4 flex flex-col items-center justify-center gap-3 hover:brightness-95 hover:shadow-xl transition-all shadow-md">
              <div className="w-10 h-10 bg-black/10 text-slate-900 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest text-center leading-tight">Origens de<br />Receita</span>
            </button>
          </div>
        </div>

        <PlatformBreakdown
          transactions={transactions.filter(t => t.type === TransactionType.REVENUE && getDateYear(t.date) === selectedYear)}
          userCategories={userCategories}
        />

        {/* Resultado auditoria */}
        {auditText && (
          <div className="mb-8 bg-indigo-900 text-white p-6 rounded-3xl shadow-xl border-l-8 border-indigo-400">
            <h3 className="text-indigo-200 text-xs font-black uppercase mb-2 tracking-widest">Relatório Executivo {selectedYear}</h3>
            <p className="text-sm leading-relaxed whitespace-pre-wrap font-medium">{auditText}</p>
            <button onClick={() => setAuditText('')} className="mt-4 text-[10px] font-black text-indigo-300 hover:text-white underline uppercase">Dispensar</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">

            {/* Formulário manual */}
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
              <button onClick={() => setShowManualForm(v => !v)}
                className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-indigo-100 rounded-xl flex items-center justify-center">
                    <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-black text-gray-900">Novo Lançamento Manual</p>
                    <p className="text-[10px] text-gray-400 uppercase tracking-wider">
                      {canAddTransaction ? 'Venda, compra ou despesa' : `Limite de ${freeLimit} lançamentos atingido`}
                    </p>
                  </div>
                </div>
                <svg className={`w-5 h-5 text-gray-400 transition-transform ${showManualForm ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showManualForm && (
                <div className="px-6 pb-6 border-t border-gray-100 pt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 block mb-1">Tipo</label>
                      <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value as any }))}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none">
                        <option value="REVENUE">Receita (Venda)</option>
                        <option value="EXPENSE">Despesa (Compra)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 block mb-1">Data</label>
                      <input type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 block mb-1">Descrição</label>
                      <input type="text" placeholder="Ex: Vendas de janeiro" value={form.description}
                        onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 block mb-1">Valor (R$)</label>
                      <input type="number" min="0.01" step="0.01" placeholder="0,00" value={form.amount}
                        onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
                    </div>
                  </div>
                  {form.type === 'REVENUE' && (
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 block mb-1">Origem da receita</label>
                      <select value={form.platform} onChange={e => setForm(p => ({ ...p, platform: e.target.value as PlatformType }))}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none">
                        {userCategories.map(pl => <option key={pl} value={pl}>{pl}</option>)}
                      </select>
                    </div>
                  )}
                  <button onClick={handleManualAdd}
                    disabled={!form.description.trim() || !form.amount || parseFloat(form.amount) <= 0 || !canAddTransaction}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-black py-3 rounded-xl text-xs uppercase tracking-widest transition-all">
                    {canAddTransaction ? 'Salvar Lançamento' : `Limite atingido — Faça upgrade`}
                  </button>
                </div>
              )}
            </div>

            {/* Upload de notas (Pro) */}
            <div className="bg-white border-2 border-dashed border-indigo-200 rounded-3xl p-10 flex flex-col items-center text-center relative overflow-hidden group hover:border-indigo-400 transition-all shadow-sm">
              {processingStatus && (
                <div className="absolute inset-0 bg-white/95 z-10 flex flex-col items-center justify-center p-6">
                  <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4"></div>
                  <p className="font-black text-indigo-600 uppercase tracking-widest text-sm">Escaneando {processingStatus.current}/{processingStatus.total}</p>
                </div>
              )}
              <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <button onClick={() => noteInputRef.current?.click()}
                className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg hover:bg-indigo-700 hover:-translate-y-1 transition-all">
                {isPro ? 'Escanear Documentos' : canScan ? `Escanear Documentos (${freeScanUsed}/${freeScanLimit})` : '🔒 Limite de scans atingido'}
              </button>
              <p className="text-[10px] text-gray-400 mt-3 uppercase font-bold tracking-widest">
                {isPro ? 'Foto de nota, PDF, extrato — a IA lê automaticamente' : canScan ? `${freeScanLimit - freeScanUsed} scan${freeScanLimit - freeScanUsed === 1 ? '' : 's'} restante${freeScanLimit - freeScanUsed === 1 ? '' : 's'} no plano grátis` : 'Faça upgrade para scans ilimitados'}
              </p>
              <input type="file" ref={noteInputRef} onChange={handleNotesUpload} className="hidden" accept="image/*,application/pdf" multiple />
            </div>

            <DASCalendar
              payments={dasPayments.filter(d => d.year === selectedYear)}
              onToggle={toggleDas}
            />

            <TransactionList
              transactions={transactions.filter(t => getDateYear(t.date) === selectedYear)}
              onRemove={removeTransaction}
            />
          </div>

          {/* Chat */}
          <div className="lg:col-span-5">
            <div className="sticky top-24">
              <Chat onAddTransaction={addTransaction} />
            </div>
          </div>
        </div>

        {/* Backup (Pro only) */}
        {isPro && (
          <div className="mt-12 overflow-hidden bg-white rounded-[2.5rem] border-4 border-indigo-600 shadow-2xl">
            <div className="bg-indigo-600 px-8 py-4 flex items-center gap-4">
              <div className="bg-white p-2 rounded-full shadow-md">
                <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
              </div>
              <h4 className="font-black text-white uppercase tracking-tighter text-sm">Backup dos Dados</h4>
            </div>
            <div className="p-8 flex gap-4">
              <button onClick={exportData}
                className="flex-1 bg-slate-100 text-slate-500 px-4 py-3 rounded-xl font-black uppercase text-[9px] tracking-widest hover:bg-slate-200 transition-all">
                ↓ Baixar Backup JSON
              </button>
              <button onClick={() => importInputRef.current?.click()}
                className="flex-1 bg-slate-100 text-slate-500 px-4 py-3 rounded-xl font-black uppercase text-[9px] tracking-widest hover:bg-slate-200 transition-all">
                ↑ Restaurar Backup
              </button>
              <input type="file" ref={importInputRef} onChange={handleImportFile} className="hidden" accept=".json" />
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
