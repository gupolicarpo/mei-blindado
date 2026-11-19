import { createClient, type Session, type User } from '@supabase/supabase-js';

const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL ?? '';
const supabaseKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY ?? '';
const root = document.getElementById('app');

if (!root) {
  throw new Error('Container da pagina de exclusao nao encontrado.');
}

const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
          flowType: 'pkce',
          storage: window.localStorage,
        },
      })
    : null;

type State = {
  loading: boolean;
  saving: boolean;
  deleting: boolean;
  session: Session | null;
  user: User | null;
  error: string;
  success: string;
};

const state: State = {
  loading: true,
  saving: false,
  deleting: false,
  session: null,
  user: null,
  error: '',
  success: '',
};

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const apiEndpoint = '/api/delete-account';

const render = () => {
  const email = state.user?.email ? escapeHtml(state.user.email) : '';
  const hasSession = Boolean(state.session?.access_token && state.user);

  root.innerHTML = `
    <div class="shell">
      <section class="hero">
        <div>
          <div class="hero-badge">MEI Blindado</div>
          <h1>Exclusao de conta e dados</h1>
          <p>
            Esta pagina permite que voce remova a sua conta do MEI Blindado sem depender da instalacao do app.
            Se preferir, o mesmo processo tambem pode ser iniciado dentro do aplicativo.
          </p>
          <ul>
            <li>
              <strong>O que sera removido</strong>
              <span>Perfil, transacoes, categorias personalizadas, calendario fiscal e o acesso da conta ao app.</span>
            </li>
            <li>
              <strong>O que pode permanecer</strong>
              <span>Registros de pagamento e obrigacoes legais podem ser mantidos apenas quando exigidos por lei ou pelo processador de pagamento.</span>
            </li>
            <li>
              <strong>Como funciona</strong>
              <span>Entre com a mesma conta que usa no app e confirme a exclusao permanente. Essa acao nao pode ser desfeita.</span>
            </li>
          </ul>
        </div>
        <p>
          URL publica para o Google Play Console: <strong>/account-deletion.html</strong>
        </p>
      </section>

      <section class="panel">
        <h2>Gerenciar exclusao</h2>
        <p>
          Entre na sua conta para excluir permanentemente o acesso e os dados associados ao MEI Blindado.
        </p>

        ${state.error ? `<div class="status status-error">${escapeHtml(state.error)}</div>` : ''}
        ${state.success ? `<div class="status status-success">${escapeHtml(state.success)}</div>` : ''}

        ${
          !supabase
            ? `
              <div class="card">
                <h3>Configuracao ausente</h3>
                <p>As variaveis do Supabase nao estao disponiveis neste build.</p>
              </div>
            `
            : hasSession
              ? `
                <div class="session">
                  <div class="card">
                    <h3>Conta autenticada</h3>
                    <p class="session-email">${email}</p>
                    <p style="margin-top: 12px;">
                      Ao confirmar, a conta sera removida do app e os dados principais do MEI Blindado serao apagados.
                    </p>
                  </div>

                  <button id="delete-account" class="button button-danger" ${state.deleting ? 'disabled' : ''}>
                    ${state.deleting ? 'Excluindo conta...' : 'Excluir conta permanentemente'}
                  </button>

                  <button id="sign-out" class="button button-secondary" ${state.deleting ? 'disabled' : ''}>
                    Sair desta pagina
                  </button>
                </div>
              `
              : `
                <div class="card">
                  <h3>Entrar para excluir</h3>
                  <p>Use a mesma conta que voce usa no app para confirmar a exclusao.</p>
                </div>

                <div class="stack">
                  <button id="google-login" class="button button-primary" ${state.saving ? 'disabled' : ''}>
                    ${state.saving ? 'Abrindo Google...' : 'Continuar com Google'}
                  </button>

                  <div class="divider">ou</div>

                  <div class="field">
                    <label for="email">Email</label>
                    <input id="email" type="email" placeholder="seu@email.com" />
                  </div>

                  <div class="field">
                    <label for="password">Senha</label>
                    <input id="password" type="password" placeholder="Sua senha" />
                  </div>

                  <button id="email-login" class="button button-secondary" ${state.saving ? 'disabled' : ''}>
                    ${state.saving ? 'Entrando...' : 'Entrar com email'}
                  </button>
                </div>
              `
        }

        <p class="footer-note">
          Se voce estiver com a conta logada no app, tambem pode abrir o avatar no topo e tocar em <strong>Excluir conta</strong>.
        </p>
      </section>
    </div>
  `;

  bindEvents();
};

const bindEvents = () => {
  if (!supabase) return;

  const googleButton = document.getElementById('google-login');
  const emailButton = document.getElementById('email-login');
  const signOutButton = document.getElementById('sign-out');
  const deleteButton = document.getElementById('delete-account');

  googleButton?.addEventListener('click', async () => {
    state.error = '';
    state.success = '';
    state.saving = true;
    render();

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${window.location.pathname}`,
      },
    });

    if (error) {
      state.error = `Nao foi possivel iniciar o login com Google: ${error.message}`;
      state.saving = false;
      render();
    }
  });

  emailButton?.addEventListener('click', async () => {
    const emailInput = document.getElementById('email') as HTMLInputElement | null;
    const passwordInput = document.getElementById('password') as HTMLInputElement | null;
    const email = emailInput?.value.trim() ?? '';
    const password = passwordInput?.value ?? '';

    if (!email || !password) {
      state.error = 'Preencha email e senha para continuar.';
      render();
      return;
    }

    state.error = '';
    state.success = '';
    state.saving = true;
    render();

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      state.error = `Nao foi possivel entrar: ${error.message}`;
    }

    state.saving = false;
    render();
  });

  signOutButton?.addEventListener('click', async () => {
    state.error = '';
    state.success = '';
    await supabase.auth.signOut({ scope: 'local' });
  });

  deleteButton?.addEventListener('click', async () => {
    if (!state.session?.access_token || !state.user) {
      state.error = 'Sua sessao expirou. Entre novamente para excluir a conta.';
      render();
      return;
    }

    const confirmed = window.confirm(
      'Tem certeza? Essa acao exclui permanentemente sua conta e os dados principais do MEI Blindado.',
    );

    if (!confirmed) return;

    state.error = '';
    state.success = '';
    state.deleting = true;
    render();

    try {
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${state.session.access_token}`,
        },
        body: JSON.stringify({}),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || 'Nao foi possivel excluir a conta.');
      }

      state.success =
        'Sua conta foi excluida com sucesso. Se voce usava o app no celular, ele sera desconectado no proximo acesso.';
      state.session = null;
      state.user = null;
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    } catch (error) {
      state.error = error instanceof Error ? error.message : 'Nao foi possivel excluir a conta.';
    } finally {
      state.deleting = false;
      render();
    }
  });
};

const init = async () => {
  if (!supabase) {
    state.loading = false;
    render();
    return;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  state.session = session;
  state.user = session?.user ?? null;
  state.loading = false;

  supabase.auth.onAuthStateChange((_event, sessionValue) => {
    state.session = sessionValue;
    state.user = sessionValue?.user ?? null;
    state.loading = false;
    state.saving = false;
    render();
  });

  render();
};

void init();
