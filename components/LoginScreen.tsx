import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

interface Props {
  onLogin: () => Promise<void>;
  authError?: string | null;
}

const LoginScreen: React.FC<Props> = ({ onLogin, authError }) => {
  const [mode, setMode] = useState<'options' | 'email'>('options');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const handleGoogle = async () => {
    setLoading(true);
    await onLogin();
    setLoading(false);
  };

  const handleEmail = async () => {
    if (!email || !password) {
      setError('Preencha email e senha.');
      return;
    }

    if (password.length < 6) {
      setError('Senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setLoading(true);
    setError('');
    setMsg('');

    if (isSignUp) {
      const { error: signUpError } = await supabase.auth.signUp({ email, password });
      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }

      setMsg('Conta criada! Verifique seu email para confirmar.');
      setLoading(false);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError('Email ou senha incorretos.');
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen relative overflow-hidden flex items-center justify-center p-4"
      style={{
        backgroundColor: '#081520',
        backgroundImage:
          "linear-gradient(135deg, rgba(6,18,32,0.90) 0%, rgba(8,21,32,0.74) 42%, rgba(9,35,52,0.66) 100%), url('/login-hero.jpg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(125,211,252,0.22),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.18),transparent_26%)]" />
      <div className="absolute inset-0 bg-black/10" />

      <div className="relative w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-white/14 backdrop-blur-md border border-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-2xl">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
              />
            </svg>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.25em] text-white/80 backdrop-blur-md mb-4">
            Gestao Fiscal MEI
          </span>
          <h1 className="text-3xl font-black text-white tracking-tight">MEI Blindado</h1>
          <p className="text-white/72 text-sm mt-2 max-w-xs mx-auto">
            Seu CNPJ protegido contra desenquadramento, com login simples e dados salvos na nuvem.
          </p>
        </div>

        <div className="bg-white/96 backdrop-blur-xl rounded-[2rem] p-6 shadow-2xl border border-white/70">
          {mode === 'options' && (
            <>
              {authError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs text-center">
                  {authError}
                </div>
              )}

              <h2 className="text-lg font-black text-slate-900 mb-1">Entrar no app</h2>
              <p className="text-sm text-slate-500 mb-5 leading-relaxed">
                Seus dados ficam salvos na nuvem e acessiveis em qualquer dispositivo.
              </p>

              <button
                onClick={handleGoogle}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 bg-white border-2 border-gray-200 hover:border-indigo-300 hover:bg-indigo-50 text-slate-700 font-bold py-3.5 rounded-2xl transition-all disabled:opacity-50 mb-3"
              >
                <svg width="20" height="20" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                {loading ? 'Entrando...' : 'Continuar com Google'}
              </button>

              <div className="flex items-center gap-3 mb-3">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-xs text-gray-400 font-medium">ou</span>
                <div className="flex-1 h-px bg-gray-200" />
              </div>

              <button
                onClick={() => setMode('email')}
                className="w-full flex items-center justify-center gap-3 bg-slate-50 border-2 border-gray-200 hover:border-indigo-300 text-slate-700 font-bold py-3.5 rounded-2xl transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                Continuar com Email
              </button>

              <div className="mt-5 pt-4 border-t border-gray-100 space-y-1.5">
                {[
                  'Dados salvos na nuvem com seguranca',
                  'Acesse de qualquer dispositivo',
                  'Gratis para comecar - sem cartao',
                ].map((item) => (
                  <p key={item} className="text-xs text-slate-500">
                    • {item}
                  </p>
                ))}
              </div>
            </>
          )}

          {mode === 'email' && (
            <>
              <div className="flex items-center gap-2 mb-4">
                <button
                  onClick={() => {
                    setMode('options');
                    setError('');
                    setMsg('');
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <h2 className="text-lg font-black text-slate-900">
                  {isSignUp ? 'Criar conta' : 'Entrar com email'}
                </h2>
              </div>

              <div className="space-y-3 mb-4">
                <input
                  type="email"
                  placeholder="Seu email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <input
                  type="password"
                  placeholder="Senha (min. 6 caracteres)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleEmail()}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              {error && <p className="text-red-500 text-xs mb-3 text-center">{error}</p>}
              {msg && <p className="text-green-600 text-xs mb-3 text-center">{msg}</p>}

              <button
                onClick={handleEmail}
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black py-3.5 rounded-2xl text-sm uppercase tracking-widest transition-all mb-3"
              >
                {loading ? 'Aguarde...' : isSignUp ? 'Criar conta' : 'Entrar'}
              </button>

              <button
                onClick={() => {
                  setIsSignUp((prev) => !prev);
                  setError('');
                  setMsg('');
                }}
                className="w-full text-indigo-600 text-sm hover:underline"
              >
                {isSignUp ? 'Ja tenho conta - entrar' : 'Nao tenho conta - criar agora'}
              </button>
            </>
          )}
        </div>

        <p className="text-center text-white/70 text-xs mt-4">
          Ao entrar, voce concorda com os termos de uso.{' '}
          <a href="/privacy-policy.html" target="_blank" rel="noreferrer" className="underline hover:text-white">
            Politica de Privacidade
          </a>
          {' '}e{' '}
          <a href="/account-deletion.html" target="_blank" rel="noreferrer" className="underline hover:text-white">
            Exclusao de Conta
          </a>
          .
        </p>
      </div>
    </div>
  );
};

export default LoginScreen;
