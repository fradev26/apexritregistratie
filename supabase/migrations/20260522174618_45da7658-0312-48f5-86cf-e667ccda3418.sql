
-- 1. companies.contact_name
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS contact_name text;

-- 2. backfill contact_name uit company_registrations
UPDATE public.companies c
SET contact_name = cr.contact_name
FROM public.company_registrations cr
WHERE c.kbo_number = cr.kbo_number
  AND c.contact_name IS NULL
  AND cr.contact_name IS NOT NULL;

-- 3. company_billing_details: overlappende velden nullable
ALTER TABLE public.company_billing_details ALTER COLUMN company_name DROP NOT NULL;
ALTER TABLE public.company_billing_details ALTER COLUMN billing_email DROP NOT NULL;
ALTER TABLE public.company_billing_details ALTER COLUMN contact_name DROP NOT NULL;

-- 4. clear overrides die identiek zijn aan companies (echte source of truth)
UPDATE public.company_billing_details b
SET company_name = NULL
FROM public.companies c
WHERE b.company_id = c.id AND b.company_name IS NOT NULL AND lower(trim(b.company_name)) = lower(trim(c.name));

UPDATE public.company_billing_details b
SET vat_number = NULL
FROM public.companies c
WHERE b.company_id = c.id AND b.vat_number IS NOT NULL AND c.btw_number IS NOT NULL
  AND upper(regexp_replace(b.vat_number, '[\s.\-]', '', 'g')) = upper(regexp_replace(c.btw_number, '[\s.\-]', '', 'g'));

UPDATE public.company_billing_details b
SET billing_email = NULL
FROM public.companies c
WHERE b.company_id = c.id AND b.billing_email IS NOT NULL AND lower(trim(b.billing_email)) = lower(trim(c.contact_email));

UPDATE public.company_billing_details b
SET contact_name = NULL
FROM public.companies c
WHERE b.company_id = c.id AND b.contact_name IS NOT NULL AND c.contact_name IS NOT NULL
  AND lower(trim(b.contact_name)) = lower(trim(c.contact_name));

-- 5. merged view (security invoker zodat RLS van companies + billing_details geldt)
CREATE OR REPLACE VIEW public.v_company_billing
WITH (security_invoker = true) AS
SELECT
  c.id AS company_id,
  COALESCE(b.company_name, c.name)                AS company_name,
  COALESCE(b.vat_number, c.btw_number)            AS vat_number,
  COALESCE(b.billing_email, c.contact_email)      AS billing_email,
  COALESCE(b.contact_name, c.contact_name)        AS contact_name,
  b.address_line1,
  b.address_line2,
  b.postal_code,
  b.city,
  COALESCE(b.country, 'BE')                       AS country,
  b.peppol_id,
  b.stripe_customer_id,
  b.synced_to_stripe_at,
  -- override flags voor UI
  (b.company_name  IS NOT NULL) AS has_company_override,
  (b.vat_number    IS NOT NULL) AS has_vat_override,
  (b.billing_email IS NOT NULL) AS has_email_override,
  (b.contact_name  IS NOT NULL) AS has_contact_override,
  (b.address_line1 IS NOT NULL AND b.city IS NOT NULL AND b.postal_code IS NOT NULL) AS has_address,
  b.created_at,
  b.updated_at
FROM public.companies c
LEFT JOIN public.company_billing_details b ON b.company_id = c.id;

-- 6. activate_manual_subscription: lees uit view
CREATE OR REPLACE FUNCTION public.activate_manual_subscription(
  _company_id uuid, _plan_id uuid, _vehicle_count integer,
  _billing_cycle text, _terms_version text DEFAULT 'v1'::text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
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
  if not (
    (get_user_company_id(v_user) = _company_id and has_role(v_user, 'company_manager'::app_role))
    or has_role(v_user, 'platform_admin'::app_role)
  ) then raise exception 'forbidden'; end if;
  if _billing_cycle not in ('monthly','yearly') then raise exception 'invalid_billing_cycle'; end if;

  select * into v_company from public.companies where id = _company_id for update;
  if not found then raise exception 'company_not_found'; end if;

  select * into v_plan from public.pricing_plans where id = _plan_id and is_active = true;
  if not found then raise exception 'plan_inactive'; end if;

  -- gebruik merged view (companies + overrides)
  select * into v_billing from public.v_company_billing where company_id = _company_id;
  if not found or v_billing.address_line1 is null or v_billing.city is null or v_billing.postal_code is null then
    raise exception 'billing_details_required';
  end if;

  update public.subscriptions
    set status = 'cancelled', cancelled_at = now(), cancelled_reason = 'plan_change'
    where company_id = _company_id and status = 'active';

  insert into public.subscriptions (
    company_id, plan_id, vehicle_count, billing_cycle, status,
    terms_accepted_at, terms_version, started_at
  ) values (
    _company_id, _plan_id, _vehicle_count, _billing_cycle, 'active',
    now(), _terms_version, now()
  ) returning id into v_subscription_id;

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
$function$;
