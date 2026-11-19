// hooks/useFiscalState.ts
// Versao com Supabase - dados na nuvem, freemium com limite total de lancamentos

import { useState, useEffect, useMemo } from 'react';
import { supabase, DbTransaction, DbDasPayment } from '../lib/supabase';
import { Transaction, TransactionType, FiscalStats, DASPayment } from '../types';
import { MEI_ANNUAL_LIMIT, FISCAL_ALERT_RATIO, FISCAL_WARNING_RATIO } from '../constants';
import { getDateYear, normalizeDateInput } from '../utils/date';

// Limites do plano gratuito
export const FREE_TRANSACTION_LIMIT = 5; // lancamentos manuais
export const FREE_SCAN_LIMIT = 5; // scans de nota fiscal por IA

export const useFiscalState = (userId: string | null, isPro: boolean) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [dasPayments, setDasPayments] = useState<DASPayment[]>([]);
  const [userCategories, setUserCategories] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [scanCount, setScanCount] = useState(0);

  const logData = (message: string, extra?: unknown) => {
    if (extra === undefined) {
      console.log(`[DATA] ${message}`);
      return;
    }

    try {
      console.log(`[DATA] ${message} ${JSON.stringify(extra)}`);
    } catch {
      console.log(`[DATA] ${message}`, extra);
    }
  };

  useEffect(() => {
    logData('useFiscalState effect', { userId, isPro });

    if (!userId) {
      setTransactions([]);
      setDasPayments([]);
      setUserCategories([]);
      setLoading(false);
      logData('useFiscalState reset no user');
      return;
    }

    void loadAll(userId);
  }, [userId]);

  const loadAll = async (uid: string) => {
    logData('loadAll start', { uid });
    setLoading(true);
    await Promise.all([loadTransactions(uid), loadDas(uid), loadCategories(uid), loadScanCount(uid)]);
    setLoading(false);
    logData('loadAll finish', { uid });
  };

  const loadTransactions = async (uid: string) => {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', uid)
      .order('date', { ascending: false });

    if (error) {
      logData('loadTransactions error', { uid, message: error.message, code: error.code ?? null });
      return;
    }

    logData('loadTransactions success', { uid, count: data?.length ?? 0 });
    if (data) setTransactions(data.map(dbToTransaction));
  };

  const loadDas = async (uid: string) => {
    const { data, error } = await supabase.from('das_payments').select('*').eq('user_id', uid);

    if (error) {
      logData('loadDas error', { uid, message: error.message, code: error.code ?? null });
      return;
    }

    logData('loadDas success', { uid, count: data?.length ?? 0 });
    if (data) setDasPayments(data.map((d) => ({ month: d.month, year: d.year, paid: d.paid })));
  };

  const loadCategories = async (uid: string) => {
    const { data, error } = await supabase
      .from('user_categories')
      .select('*')
      .eq('user_id', uid)
      .order('position');

    if (error) {
      logData('loadCategories error', { uid, message: error.message, code: error.code ?? null });
      return;
    }

    logData('loadCategories success', { uid, count: data?.length ?? 0 });
    if (data && data.length > 0) setUserCategories(data.map((c: any) => c.name));
  };

  const loadScanCount = async (uid: string) => {
    const { count, error } = await supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', uid)
      .eq('source', 'upload');

    if (error) {
      logData('loadScanCount error', { uid, message: error.message, code: error.code ?? null });
      return;
    }

    logData('loadScanCount success', { uid, count: count ?? 0 });
    setScanCount(count ?? 0);
  };

  const dbToTransaction = (d: DbTransaction): Transaction => ({
    id: d.id,
    date: normalizeDateInput(d.date) ?? d.date,
    description: d.description,
    amount: Number(d.amount),
    type: d.type as TransactionType,
    platform: d.platform ?? undefined,
    cnpj: d.cnpj ?? undefined,
    source: d.source,
  });

  const stats: FiscalStats = useMemo(() => {
    const yearTx = transactions.filter(
      (t) => getDateYear(t.date) === selectedYear
    );
    const totalRevenue = yearTx
      .filter((t) => t.type === TransactionType.REVENUE)
      .reduce((a, t) => a + t.amount, 0);
    const totalExpenses = yearTx
      .filter((t) => t.type === TransactionType.EXPENSE)
      .reduce((a, t) => a + t.amount, 0);
    const revenuePercentage = (totalRevenue / MEI_ANNUAL_LIMIT) * 100;
    const expenseRevenueRatio = totalRevenue > 0 ? totalExpenses / totalRevenue : 0;
    const dasPaidCount = dasPayments.filter((d) => d.paid && d.year === selectedYear).length;
    let status: 'GREEN' | 'YELLOW' | 'RED' = 'GREEN';

    if (expenseRevenueRatio >= FISCAL_ALERT_RATIO || revenuePercentage >= 90) status = 'RED';
    else if (expenseRevenueRatio >= FISCAL_WARNING_RATIO || revenuePercentage >= 80) status = 'YELLOW';

    return {
      totalRevenue,
      totalExpenses,
      revenueLimit: MEI_ANNUAL_LIMIT,
      revenuePercentage,
      expenseRevenueRatio,
      status,
      dasPaidCount,
    };
  }, [transactions, dasPayments, selectedYear]);

  const totalTransactionCount = transactions.length;
  const canAddTransaction = isPro || totalTransactionCount < FREE_TRANSACTION_LIMIT;
  const freeUsagePercent = Math.min((totalTransactionCount / FREE_TRANSACTION_LIMIT) * 100, 100);
  const canScan = isPro || scanCount < FREE_SCAN_LIMIT;
  const freeScanUsed = scanCount;
  const freeScanLimit = FREE_SCAN_LIMIT;

  const addTransaction = async (t: Omit<Transaction, 'id'>) => {
    if (!userId || !canAddTransaction) return false;

    const normalizedDate = normalizeDateInput(t.date);
    if (!normalizedDate) {
      logData('addTransaction invalid date', { userId, date: t.date, description: t.description });
      return false;
    }

    const { data, error } = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        date: normalizedDate,
        description: t.description,
        amount: t.amount,
        type: t.type,
        platform: t.platform ?? null,
        cnpj: t.cnpj ?? null,
        source: t.source ?? 'manual',
      })
      .select()
      .single();

    if (error || !data) {
      logData('addTransaction error', {
        userId,
        date: normalizedDate,
        description: t.description,
        message: error?.message ?? 'No data returned',
        code: error?.code ?? null,
      });
      return false;
    }

    setTransactions((prev) => [dbToTransaction(data), ...prev]);
    if (t.source === 'upload') setScanCount((prev) => prev + 1);
    return true;
  };

  const removeTransaction = async (id: string) => {
    if (!userId) return;
    await supabase.from('transactions').delete().eq('id', id).eq('user_id', userId);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleDas = async (month: number) => {
    if (!userId) return;
    const existing = dasPayments.find((d) => d.month === month && d.year === selectedYear);
    const newPaid = !(existing?.paid ?? false);
    await supabase.from('das_payments').upsert(
      { user_id: userId, month, year: selectedYear, paid: newPaid },
      { onConflict: 'user_id,month,year' }
    );
    setDasPayments((prev) => {
      const exists = prev.find((d) => d.month === month && d.year === selectedYear);
      if (!exists) return [...prev, { month, year: selectedYear, paid: newPaid }];
      return prev.map((d) =>
        d.month === month && d.year === selectedYear ? { ...d, paid: newPaid } : d
      );
    });
  };

  const saveUserCategories = async (cats: string[]) => {
    if (!userId) return;
    const normalized = [...cats.map((c) => c.trim()).filter(Boolean)];
    if (!normalized.includes('Outros')) normalized.push('Outros');
    await supabase.from('user_categories').delete().eq('user_id', userId);
    await supabase.from('user_categories').insert(
      normalized.map((name, position) => ({ user_id: userId, name, position }))
    );
    setUserCategories(normalized);
  };

  const exportData = () => {
    if (!isPro) return;
    const data = { transactions, dasPayments, userCategories, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), {
      href: url,
      download: `backup-mei-${Date.now()}.json`,
    });
    a.click();
  };

  const importData = async (jsonString: string) => {
    if (!userId || !isPro) return;
    try {
      const data = JSON.parse(jsonString);
      if (data.transactions) {
        await supabase.from('transactions').delete().eq('user_id', userId);
        await supabase.from('transactions').insert(
          data.transactions.map((t: Transaction) => ({
            user_id: userId,
            date: t.date,
            description: t.description,
            amount: t.amount,
            type: t.type,
            platform: t.platform ?? null,
            cnpj: t.cnpj ?? null,
            source: t.source ?? 'manual',
          }))
        );
        await loadTransactions(userId);
      }
      if (data.dasPayments) {
        await supabase.from('das_payments').delete().eq('user_id', userId);
        await supabase.from('das_payments').insert(
          data.dasPayments.map((d: DASPayment) => ({ user_id: userId, ...d }))
        );
        await loadDas(userId);
      }
      if (data.userCategories) await saveUserCategories(data.userCategories);
    } catch {
      alert('Arquivo de backup invalido.');
    }
  };

  const migrateFromLocalStorage = async () => {
    if (!userId || localStorage.getItem('mei_blindado_migrated')) return;
    const savedTrans = localStorage.getItem('mei_blindado_trans');
    const savedDas = localStorage.getItem('mei_blindado_das');
    const savedCats = localStorage.getItem('mei_blindado_categories');
    if (savedTrans) {
      const txs: Transaction[] = JSON.parse(savedTrans);
      if (txs.length > 0)
        await supabase.from('transactions').insert(
          txs.map((t) => ({
            user_id: userId,
            date: t.date,
            description: t.description,
            amount: t.amount,
            type: t.type,
            platform: t.platform ?? null,
            cnpj: t.cnpj ?? null,
            source: t.source ?? 'manual',
          }))
        );
    }
    if (savedDas) {
      const das: DASPayment[] = JSON.parse(savedDas);
      if (das.length > 0)
        await supabase.from('das_payments').upsert(
          das.map((d) => ({ user_id: userId, ...d })),
          { onConflict: 'user_id,month,year' }
        );
    }
    if (savedCats) {
      const cats: string[] = JSON.parse(savedCats);
      if (cats.length > 0) await saveUserCategories(cats);
    }
    localStorage.setItem('mei_blindado_migrated', 'true');
    await loadAll(userId);
  };

  const availableYears = useMemo(() => {
    const years = new Set<number>([
      new Date().getFullYear(),
      new Date().getFullYear() - 1,
      ...transactions
        .map((t) => getDateYear(t.date))
        .filter((year): year is number => year !== null),
    ]);
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions]);

  return {
    transactions,
    stats,
    dasPayments,
    userCategories,
    selectedYear,
    setSelectedYear,
    loading,
    availableYears,
    totalTransactionCount,
    canAddTransaction,
    freeUsagePercent,
    freeLimit: FREE_TRANSACTION_LIMIT,
    canScan,
    freeScanUsed,
    freeScanLimit,
    addTransaction,
    removeTransaction,
    toggleDas,
    saveUserCategories,
    exportData,
    importData,
    migrateFromLocalStorage,
  };
};
