import { createClient } from '@supabase/supabase-js';

export const config = { runtime: 'edge' };

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
    },
  });

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Metodo nao permitido.' }, 405);
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return json({ error: 'Supabase nao configurado no servidor.' }, 500);
  }

  const authorization = req.headers.get('authorization') ?? '';
  const accessToken = authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : '';

  if (!accessToken) {
    return json({ error: 'Sessao ausente.' }, 401);
  }

  const admin = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const {
    data: { user },
    error: getUserError,
  } = await admin.auth.getUser(accessToken);

  if (getUserError || !user) {
    return json({ error: 'Nao foi possivel validar a sessao atual.' }, 401);
  }

  const userId = user.id;

  const deleteOperations = [
    admin.from('transactions').delete().eq('user_id', userId),
    admin.from('das_payments').delete().eq('user_id', userId),
    admin.from('user_categories').delete().eq('user_id', userId),
    admin.from('profiles').delete().eq('id', userId),
  ];

  const deleteResults = await Promise.all(deleteOperations);
  const failedDelete = deleteResults.find((result) => result.error);

  if (failedDelete?.error) {
    return json(
      {
        error: 'Nao foi possivel remover todos os dados vinculados a conta.',
        detail: failedDelete.error.message,
      },
      500,
    );
  }

  const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);

  if (deleteUserError) {
    return json(
      {
        error: 'Os dados foram limpos, mas a conta de acesso nao foi removida.',
        detail: deleteUserError.message,
      },
      500,
    );
  }

  return json({
    success: true,
    deletedUserId: userId,
  });
}
