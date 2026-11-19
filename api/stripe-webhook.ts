// api/stripe-webhook.ts — Vercel Edge Function
// Recebe notificação do Stripe quando pagamento é confirmado
// e marca o usuário como Pro no Supabase

export const config = { runtime: 'edge' };

// Stripe envia os eventos para este endpoint
// Configure em: stripe.com → Developers → Webhooks → Add endpoint
// URL: https://seu-app.vercel.app/api/stripe-webhook
// Evento: checkout.session.completed

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response('Método não permitido', { status: 405 });
  }

  const stripeSecret    = process.env.STRIPE_WEBHOOK_SECRET!;
  const supabaseUrl     = process.env.SUPABASE_URL!;
  const supabaseService = process.env.SUPABASE_SERVICE_ROLE_KEY!; // chave service_role (admin)

  const body      = await req.text();
  const signature = req.headers.get('stripe-signature') ?? '';

  // Verifica assinatura do Stripe para garantir que a chamada é legítima
  // Usamos a verificação manual pois estamos em Edge Runtime (sem Node.js)
  let event: any;
  try {
    // Importação dinâmica do Stripe para Edge
    const { default: Stripe } = await import('stripe') as any;
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });
    event = await stripe.webhooks.constructEventAsync(body, signature, stripeSecret);
  } catch (err: any) {
    console.error('Webhook signature inválida:', err.message);
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }

  // Só processa pagamentos confirmados
  if (event.type !== 'checkout.session.completed') {
    return new Response('Evento ignorado', { status: 200 });
  }

  const session = event.data.object;

  // O email do comprador vem no checkout
  const customerEmail = session.customer_details?.email ?? session.customer_email;
  const paymentId     = session.payment_intent ?? session.id;

  if (!customerEmail) {
    console.error('Email não encontrado no evento Stripe');
    return new Response('Email não encontrado', { status: 400 });
  }

  // Marca o usuário como Pro no Supabase usando a chave service_role (admin)
  const res = await fetch(`${supabaseUrl}/rest/v1/profiles?email=eq.${encodeURIComponent(customerEmail)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type':  'application/json',
      'apikey':        supabaseService,
      'Authorization': `Bearer ${supabaseService}`,
      'Prefer':        'return=minimal',
    },
    body: JSON.stringify({
      is_pro:            true,
      stripe_payment_id: paymentId,
      pro_activated_at:  new Date().toISOString(),
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error('Erro ao atualizar Supabase:', text);
    return new Response('Erro ao atualizar usuário', { status: 500 });
  }

  console.log(`✅ Usuário ${customerEmail} ativado como Pro`);
  return new Response('OK', { status: 200 });
}
