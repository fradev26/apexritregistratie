
-- ============ subscriptions ============
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  plan_id uuid not null references public.pricing_plans(id),
  vehicle_count integer not null default 1 check (vehicle_count > 0),
  billing_cycle text not null check (billing_cycle in ('monthly','yearly')),
  status text not null default 'active' check (status in ('active','paused','cancelled')),
  terms_accepted_at timestamptz not null default now(),
  terms_version text,
  started_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_subscriptions_company on public.subscriptions(company_id);
create unique index uniq_active_subscription_per_company
  on public.subscriptions(company_id) where status = 'active';

alter table public.subscriptions enable row level security;

create policy "Managers view own subscription"
on public.subscriptions for select
using (company_id = get_user_company_id(auth.uid()) or has_role(auth.uid(), 'platform_admin'::app_role));

create policy "Drivers view own company subscription"
on public.subscriptions for select to authenticated
using (company_id = get_driver_company_id(auth.uid()));

create policy "Admins manage all subscriptions"
on public.subscriptions for all
using (has_role(auth.uid(), 'platform_admin'::app_role))
with check (has_role(auth.uid(), 'platform_admin'::app_role));

create trigger update_subscriptions_updated_at
before update on public.subscriptions
for each row execute function public.update_updated_at_column();

-- ============ manual_invoices ============
create type public.invoice_status as enum ('to_send','sent','paid','cancelled');

create sequence public.manual_invoice_seq start 1;

create or replace function public.generate_invoice_number()
returns text language plpgsql security definer set search_path = public as $$
declare
  seq bigint;
begin
  seq := nextval('public.manual_invoice_seq');
  return 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(seq::text, 5, '0');
end;
$$;

create table public.manual_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique,
  company_id uuid not null references public.companies(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  plan_name text not null,
  vehicle_count integer not null,
  billing_cycle text not null,
  period_start date not null,
  period_end date not null,
  amount_excl_vat numeric(10,2) not null,
  vat_rate numeric(5,2) not null default 21.00,
  amount_incl_vat numeric(10,2) not null,
  billing_snapshot jsonb not null,
  status public.invoice_status not null default 'to_send',
  sent_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_manual_invoices_status on public.manual_invoices(status);
create index idx_manual_invoices_company on public.manual_invoices(company_id);
create unique index uniq_invoice_subscription_period
  on public.manual_invoices(subscription_id, period_start)
  where subscription_id is not null;

alter table public.manual_invoices enable row level security;

create policy "Admins manage all manual invoices"
on public.manual_invoices for all
using (has_role(auth.uid(), 'platform_admin'::app_role))
with check (has_role(auth.uid(), 'platform_admin'::app_role));

create policy "Managers view own invoices"
on public.manual_invoices for select
using (company_id = get_user_company_id(auth.uid()));

create trigger update_manual_invoices_updated_at
before update on public.manual_invoices
for each row execute function public.update_updated_at_column();

-- ============ RPC: activate_manual_subscription ============
create or replace function public.activate_manual_subscription(
  _company_id uuid,
  _plan_id uuid,
  _vehicle_count integer,
  _billing_cycle text,
  _terms_version text default 'v1'
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_plan record;
  v_billing record;
  v_company record;
  v_subscription_id uuid;
  v_invoice_id uuid;
  v_amount_excl numeric(10,2);
  v_amount_incl numeric(10,2);
  v_period_end date;
  v_snapshot jsonb;
begin
  if v_user is null then raise exception 'auth_required'; end if;

  -- Authorisatie: manager van eigen company of admin
  if not (
    (get_user_company_id(v_user) = _company_id and has_role(v_user, 'company_manager'::app_role))
    or has_role(v_user, 'platform_admin'::app_role)
  ) then
    raise exception 'forbidden';
  end if;

  if _billing_cycle not in ('monthly','yearly') then
    raise exception 'invalid_billing_cycle';
  end if;

  select * into v_company from public.companies where id = _company_id for update;
  if not found then raise exception 'company_not_found'; end if;

  select * into v_plan from public.pricing_plans where id = _plan_id and is_active = true;
  if not found then raise exception 'plan_inactive'; end if;

  select * into v_billing from public.company_billing_details where company_id = _company_id;
  if not found then raise exception 'billing_details_required'; end if;

  -- Cancel bestaande actieve sub
  update public.subscriptions
    set status = 'cancelled', cancelled_at = now(), cancelled_reason = 'plan_change'
    where company_id = _company_id and status = 'active';

  -- Nieuwe sub
  insert into public.subscriptions (
    company_id, plan_id, vehicle_count, billing_cycle, status,
    terms_accepted_at, terms_version, started_at
  ) values (
    _company_id, _plan_id, _vehicle_count, _billing_cycle, 'active',
    now(), _terms_version, now()
  ) returning id into v_subscription_id;

  -- Bereken bedrag
  if _billing_cycle = 'yearly' then
    v_amount_excl := round(v_plan.price_per_vehicle * _vehicle_count * 12 * 0.90, 2);
    v_period_end := (current_date + interval '1 year' - interval '1 day')::date;
  else
    v_amount_excl := round(v_plan.price_per_vehicle * _vehicle_count, 2);
    v_period_end := (current_date + interval '1 month' - interval '1 day')::date;
  end if;
  v_amount_incl := round(v_amount_excl * 1.21, 2);

  v_snapshot := jsonb_build_object(
    'company_name', v_billing.company_name,
    'vat_number', v_billing.vat_number,
    'address_line1', v_billing.address_line1,
    'address_line2', v_billing.address_line2,
    'postal_code', v_billing.postal_code,
    'city', v_billing.city,
    'country', v_billing.country,
    'billing_email', v_billing.billing_email,
    'contact_name', v_billing.contact_name,
    'peppol_id', v_billing.peppol_id
  );

  -- Skip invoice voor internal accounts
  if not coalesce(v_company.is_internal, false) then
    insert into public.manual_invoices (
      company_id, subscription_id, plan_name, vehicle_count, billing_cycle,
      period_start, period_end, amount_excl_vat, vat_rate, amount_incl_vat,
      billing_snapshot, status
    ) values (
      _company_id, v_subscription_id, v_plan.name, _vehicle_count, _billing_cycle,
      current_date, v_period_end, v_amount_excl, 21.00, v_amount_incl,
      v_snapshot, 'to_send'
    ) returning id into v_invoice_id;
  end if;

  -- Update company billing-cache (compat)
  update public.companies set
    status = 'active',
    selected_plan_id = _plan_id,
    estimated_vehicles = _vehicle_count,
    plan_selected_at = now(),
    billing_plan_name = v_plan.name,
    billing_vehicle_count = _vehicle_count,
    billing_price_per_unit = v_plan.price_per_vehicle,
    billing_mrr = case when _billing_cycle = 'yearly'
                       then round(v_plan.price_per_vehicle * _vehicle_count * 0.90, 2)
                       else round(v_plan.price_per_vehicle * _vehicle_count, 2) end,
    billing_cycle = _billing_cycle,
    billing_activated_at = coalesce(billing_activated_at, now()),
    subscription_source = 'manual',
    updated_at = now()
  where id = _company_id;

  return jsonb_build_object(
    'ok', true,
    'subscription_id', v_subscription_id,
    'invoice_id', v_invoice_id,
    'amount_incl_vat', v_amount_incl
  );
end;
$$;

-- ============ RPC: admin_update_invoice_status ============
create or replace function public.admin_update_invoice_status(
  _invoice_id uuid,
  _status public.invoice_status,
  _note text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_invoice record;
  v_number text;
begin
  if not has_role(v_user, 'platform_admin'::app_role) then
    raise exception 'forbidden';
  end if;

  select * into v_invoice from public.manual_invoices where id = _invoice_id for update;
  if not found then raise exception 'invoice_not_found'; end if;

  v_number := v_invoice.invoice_number;
  if _status = 'sent' and v_number is null then
    v_number := public.generate_invoice_number();
  end if;

  update public.manual_invoices set
    status = _status,
    invoice_number = v_number,
    sent_at = case when _status = 'sent' then coalesce(sent_at, now()) else sent_at end,
    paid_at = case when _status = 'paid' then coalesce(paid_at, now()) else paid_at end,
    cancelled_at = case when _status = 'cancelled' then coalesce(cancelled_at, now()) else cancelled_at end,
    admin_note = coalesce(_note, admin_note),
    updated_at = now()
  where id = _invoice_id;

  return jsonb_build_object('ok', true, 'invoice_number', v_number);
end;
$$;

-- ============ Backfill: actieve Stripe-subs → subscriptions-rij ============
insert into public.subscriptions (company_id, plan_id, vehicle_count, billing_cycle, status, terms_accepted_at, started_at)
select
  c.id,
  c.selected_plan_id,
  coalesce(c.billing_vehicle_count, c.estimated_vehicles, 1),
  coalesce(c.billing_cycle, 'monthly'),
  'active',
  coalesce(c.billing_activated_at, c.created_at),
  coalesce(c.billing_activated_at, c.created_at)
from public.companies c
where c.selected_plan_id is not null
  and c.status = 'active'
  and (c.stripe_subscription_id is not null
       or (c.subscription_source = 'manual' and c.manual_status = 'active'))
  and not exists (select 1 from public.subscriptions s where s.company_id = c.id and s.status = 'active');

-- Update subscription_source naar 'manual' voor alle migrated rows
update public.companies
  set subscription_source = 'manual', updated_at = now()
  where status = 'active' and subscription_source != 'manual';
