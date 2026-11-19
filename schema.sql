-- ============================================================
-- MEI Blindado — Schema Supabase
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run
-- ============================================================

-- Tabela de perfis de usuário (estende o auth.users do Supabase)
create table public.profiles (
  id          uuid references auth.users(id) on delete cascade primary key,
  email       text,
  name        text,
  avatar_url  text,
  is_pro      boolean default false,        -- true quando pagamento confirmado
  stripe_payment_id text,                   -- ID do pagamento no Stripe
  pro_activated_at  timestamptz,            -- quando virou Pro
  created_at  timestamptz default now()
);

-- Categorias de receita do usuário (definidas no onboarding)
create table public.user_categories (
  id          uuid default gen_random_uuid() primary key,
  user_id     uuid references public.profiles(id) on delete cascade not null,
  name        text not null,
  position    int default 0,               -- ordem de exibição
  created_at  timestamptz default now()
);

-- Transações (receitas e despesas)
create table public.transactions (
  id          uuid default gen_random_uuid() primary key,
  user_id     uuid references public.profiles(id) on delete cascade not null,
  date        date not null,
  description text not null,
  amount      numeric(12,2) not null check (amount > 0),
  type        text not null check (type in ('REVENUE','EXPENSE')),
  platform    text,                        -- categoria/origem da receita
  cnpj        text,
  source      text default 'manual',       -- 'manual' | 'upload'
  created_at  timestamptz default now()
);

-- Pagamentos de DAS por mês/ano
create table public.das_payments (
  id          uuid default gen_random_uuid() primary key,
  user_id     uuid references public.profiles(id) on delete cascade not null,
  month       int not null check (month between 0 and 11),
  year        int not null,
  paid        boolean default false,
  updated_at  timestamptz default now(),
  unique(user_id, month, year)             -- um registro por mês/ano/usuário
);

-- ============================================================
-- Segurança: Row Level Security (RLS)
-- Cada usuário só vê e edita seus próprios dados
-- ============================================================

alter table public.profiles        enable row level security;
alter table public.user_categories enable row level security;
alter table public.transactions    enable row level security;
alter table public.das_payments    enable row level security;

-- Profiles: usuário lê e atualiza só o próprio
create policy "profiles: own data" on public.profiles
  for all using (auth.uid() = id);

-- Categorias: usuário gerencia só as suas
create policy "categories: own data" on public.user_categories
  for all using (auth.uid() = user_id);

-- Transações: usuário gerencia só as suas
create policy "transactions: own data" on public.transactions
  for all using (auth.uid() = user_id);

-- DAS: usuário gerencia só os seus
create policy "das: own data" on public.das_payments
  for all using (auth.uid() = user_id);

-- ============================================================
-- Função automática: cria perfil quando novo usuário se registra
-- ============================================================

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- Índices para performance
-- ============================================================

create index transactions_user_date
  on public.transactions(user_id, date);

create index das_user_year
  on public.das_payments(user_id, year);
