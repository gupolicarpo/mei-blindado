import React, { useState } from 'react';
import { MEIProfile } from '../types';
import { PROFILE_CATEGORIES, PROFILE_LABELS } from '../constants';

const STORAGE_KEY = 'mei_blindado_onboarding_done';

interface Props {
  onComplete: (categories: string[]) => void;
}

const PROFILES: MEIProfile[] = ['marketplace', 'services', 'retail', 'custom', 'professional'];

const Onboarding: React.FC<Props> = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<MEIProfile | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');

  const handleSelectProfile = (p: MEIProfile) => {
    setProfile(p);
    setCategories(PROFILE_CATEGORIES[p].filter(c => c !== 'Outros'));
  };

  const toggleCategory = (cat: string) => {
    setCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const addCustomCategory = () => {
    const val = customInput.trim();
    if (val && !categories.includes(val)) setCategories(prev => [...prev, val]);
    setCustomInput('');
  };

  const removeCategory = (cat: string) => setCategories(prev => prev.filter(c => c !== cat));

  const handleComplete = () => {
    const final = [...categories];
    if (!final.includes('Outros')) final.push('Outros');
    localStorage.setItem(STORAGE_KEY, 'true');
    onComplete(final);
  };

  // ── Step 0: Boas-vindas ───────────────────────────────────────────────
  if (step === 0) return (
    <div className="fixed inset-0 z-[200] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
        <div className="h-1 bg-gray-100"><div className="h-full bg-indigo-600 transition-all" style={{ width: '33%' }} /></div>
        <div className="p-8 text-center">
          <div className="text-5xl mb-4">🛡️</div>
          <h2 className="text-xl font-black text-slate-900 mb-3 leading-tight">Bem-vindo ao MEI Blindado</h2>
          <p className="text-sm text-slate-500 leading-relaxed mb-6">
            Este app tem um único objetivo: manter seu CNPJ dentro do limite do MEI e fora da malha fina da Receita Federal.
          </p>
          <div className="space-y-3 text-left mb-6">
            <div className="flex items-start gap-3 p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
              <span className="text-lg">📊</span>
              <div>
                <p className="text-sm font-black text-indigo-900">Limite de R$ 81.000/ano</p>
                <p className="text-xs text-indigo-600 leading-snug">Ultrapassar significa sair do MEI automaticamente.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-4 bg-rose-50 rounded-2xl border border-rose-100">
              <span className="text-lg">📦</span>
              <div>
                <p className="text-sm font-black text-rose-900">Regra dos 80%</p>
                <p className="text-xs text-rose-600 leading-snug">Suas compras não podem passar de 80% das suas vendas.</p>
              </div>
            </div>
          </div>
          <button onClick={() => setStep(1)} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 rounded-2xl uppercase text-xs tracking-widest transition-all">
            Entendido — configurar meu app →
          </button>
        </div>
      </div>
    </div>
  );

  // ── Step 1: Escolha do perfil ─────────────────────────────────────────
  if (step === 1) return (
    <div className="fixed inset-0 z-[200] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
        <div className="h-1 bg-gray-100"><div className="h-full bg-indigo-600 transition-all" style={{ width: '66%' }} /></div>
        <div className="p-8">
          <div className="text-4xl mb-3 text-center">🏷️</div>
          <h2 className="text-xl font-black text-slate-900 text-center mb-2">Como você ganha dinheiro?</h2>
          <p className="text-sm text-slate-400 text-center mb-5">Isso define suas origens de receita. Você pode editar depois.</p>
          <div className="space-y-2 mb-6">
            {PROFILES.map(p => (
              <button
                key={p}
                onClick={() => handleSelectProfile(p)}
                className={`w-full text-left p-4 rounded-2xl border-2 transition-all ${
                  profile === p
                    ? 'bg-indigo-50 border-indigo-400 text-indigo-900'
                    : 'bg-gray-50 border-transparent hover:border-gray-200 text-slate-700'
                }`}
              >
                <span className="text-sm font-bold">{PROFILE_LABELS[p]}</span>
              </button>
            ))}
          </div>
          <button
            onClick={() => profile && setStep(2)}
            disabled={!profile}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-black py-4 rounded-2xl uppercase text-xs tracking-widest transition-all"
          >
            Continuar →
          </button>
        </div>
      </div>
    </div>
  );

  // ── Step 2: Confirmar/editar categorias ───────────────────────────────
  const suggestedAll = profile ? PROFILE_CATEGORIES[profile] : [];

  return (
    <div className="fixed inset-0 z-[200] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
        <div className="h-1 bg-indigo-600" />
        <div className="p-8">
          <div className="text-4xl mb-3 text-center">✏️</div>
          <h2 className="text-xl font-black text-slate-900 text-center mb-1">Suas origens de receita</h2>
          <p className="text-sm text-slate-400 text-center mb-5">Selecione, remova ou adicione. "Outros" é sempre incluído.</p>

          {/* Sugestões do perfil */}
          <div className="flex flex-wrap gap-2 mb-4">
            {suggestedAll.filter(c => c !== 'Outros').map(cat => (
              <button
                key={cat}
                onClick={() => toggleCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  categories.includes(cat)
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-gray-100 border-gray-200 text-gray-500 hover:border-indigo-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Tags selecionadas */}
          {categories.length > 0 && (
            <div className="bg-gray-50 rounded-2xl p-3 mb-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">Selecionadas</p>
              <div className="flex flex-wrap gap-2">
                {categories.map(cat => (
                  <span key={cat} className="flex items-center gap-1 bg-indigo-100 text-indigo-700 text-xs font-bold px-3 py-1 rounded-xl">
                    {cat}
                    <button onClick={() => removeCategory(cat)} className="text-indigo-400 hover:text-indigo-700 ml-1 text-sm leading-none">×</button>
                  </span>
                ))}
                <span className="flex items-center gap-1 bg-gray-200 text-gray-500 text-xs font-bold px-3 py-1 rounded-xl">Outros</span>
              </div>
            </div>
          )}

          {/* Campo personalizado */}
          <div className="flex gap-2 mb-5">
            <input
              type="text"
              placeholder="Adicionar categoria personalizada..."
              value={customInput}
              onChange={e => setCustomInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addCustomCategory()}
              className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <button onClick={addCustomCategory} disabled={!customInput.trim()} className="bg-indigo-600 disabled:opacity-40 text-white px-4 py-2 rounded-xl text-sm font-bold">+</button>
          </div>

          <button
            onClick={handleComplete}
            disabled={categories.length === 0}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-black py-4 rounded-2xl uppercase text-xs tracking-widest transition-all"
          >
            Começar a usar o MEI Blindado 🚀
          </button>
          <button onClick={() => setStep(1)} className="w-full text-gray-400 text-xs mt-3 hover:text-gray-600 transition-colors">← Voltar</button>
        </div>
      </div>
    </div>
  );
};

export const shouldShowOnboarding = (): boolean =>
  !localStorage.getItem(STORAGE_KEY);

export default Onboarding;
