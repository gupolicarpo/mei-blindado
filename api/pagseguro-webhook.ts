// api/pagseguro-webhook.ts — Vercel Edge Function
// Recebe notificação do PagSeguro quando pagamento é confirmado
// e marca o usuário como Pro no Supabase

export const config = { runtime: 'edge' };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response('Método não permitido', { status: 405 });
  }

  const supabaseUrl     = process.env.SUPABASE_URL!;
  const supabaseService = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const pagSeguroToken  = process.env.PAGSEGURO_TOKEN!;

  // PagSeguro envia notificationCode no body
  let body: string;
  try {
    body = await req.text();
  } catch {
    return new Response('Body inválido', { status: 400 });
  }

  const params = new URLSearchParams(body);
  const notificationCode = params.get('notificationCode');
  const notificationType = params.get('notificationType');

  if (!notificationCode || notificationType !== 'transaction') {
    return new Response('Ignorado', { status: 200 });
  }

  // Consulta detalhes da transação no PagSeguro
  const pagSeguroRes = await fetch(
    `https://ws.pagseguro.uol.com.br/v3/transactions/notifications/${notificationCode}?email=${process.env.PAGSEGURO_EMAIL}&token=${pagSeguroToken}`,
    { headers: { 'Accept': 'application/json' } }
  );

  if (!pagSeguroRes.ok) {
    console.error('Erro ao consultar PagSeguro:', await pagSeguroRes.text());
    return new Response('Erro PagSeguro', { status: 500 });
  }

  const data = await pagSeguroRes.json();
  const transaction = data.transaction;

  // Status 3 = pago, 4 = disponível — ambos confirmam pagamento
  if (![3, 4].includes(transaction?.status)) {
    return new Response('Pagamento não confirmado ainda', { status: 200 });
  }

  // Email do comprador
  const buyerEmail = transaction?.sender?.email;
  if (!buyerEmail) {
    return new Response('Email não encontrado', { status: 400 });
  }

  // Ativa Pro no Supabase
  const supaRes = await fetch(
    `${supabaseUrl}/rest/v1/profiles?email=eq.${encodeURIComponent(buyerEmail)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type':  'application/json',
        'apikey':        supabaseService,
        'Authorization': `Bearer ${supabaseService}`,
        'Prefer':        'return=minimal',
      },
      body: JSON.stringify({
        is_pro:            true,
        pro_activated_at:  new Date().toISOString(),
      }),
    }
  );

  if (!supaRes.ok) {
    console.error('Erro ao atualizar Supabase:', await supaRes.text());
    return new Response('Erro Supabase', { status: 500 });
  }

  console.log(`✅ Pro ativado para ${buyerEmail}`);
  return new Response('OK', { status: 200 });
}
