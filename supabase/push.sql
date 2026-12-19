-- Escritório Digital: notificações push (intimações, prazos e compromissos).
-- Roda sozinho pelo workflow "Configurar Supabase". Pode rodar de novo sem problema.

-- Aparelhos que aceitaram receber avisos. Cada pessoa vê, cria, altera e remove só os próprios.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  workspace_id uuid not null references public.workspaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  device text not null default '',
  intimacoes boolean not null default true,
  prazos boolean not null default true,
  compromissos boolean not null default true,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index if not exists push_subscriptions_ws on public.push_subscriptions (workspace_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists "dono vê o aparelho" on public.push_subscriptions;
create policy "dono vê o aparelho" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists "dono cadastra o aparelho" on public.push_subscriptions;
create policy "dono cadastra o aparelho" on public.push_subscriptions for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(workspace_id));
drop policy if exists "dono altera o aparelho" on public.push_subscriptions;
create policy "dono altera o aparelho" on public.push_subscriptions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member(workspace_id));
drop policy if exists "dono remove o aparelho" on public.push_subscriptions;
create policy "dono remove o aparelho" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- Chaves VAPID do servidor (criadas pela função "push" no primeiro uso).
-- Sem nenhuma regra de acesso: só as funções do servidor (service role) leem.
create table if not exists public.push_keys (
  id text primary key,
  public_key text not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;

-- Avisos já enviados (para não repetir o mesmo lembrete). Só o servidor usa.
create table if not exists public.push_sent (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table public.push_sent enable row level security;
revoke all on public.push_sent from anon, authenticated;
