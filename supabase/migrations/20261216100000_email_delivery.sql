-- Sending the email outbox. Two runs that overlap (the send after a
-- response and the scheduled job, or two scheduled jobs) each claim
-- different rows, and only the run holding a claim can record its result.

alter table public.email_outbox add column claim_id uuid;

-- Minutes to wait after each failed attempt. The last attempt that fails
-- marks the email failed, so there are length + 1 attempts in all (about 22
-- hours), inside the 24 hours Resend remembers an idempotency key.
create function private.email_retry_minutes()
returns integer[]
language sql immutable
set search_path = ''
as $$ select array[1, 5, 15, 60, 180, 360, 720] $$;

-- Claims up to p_limit due emails for one run and returns them. A claim is a
-- lease: if the run dies mid-send, the row is due again once the lease ends,
-- and the same idempotency key stops Resend sending it twice.
create function public.claim_emails(
  p_limit integer default 10,
  p_lease_seconds integer default 300
)
returns setof public.email_outbox
language plpgsql security definer
set search_path = ''
as $$
declare
  v_claim uuid := gen_random_uuid();
  v_max integer := cardinality(private.email_retry_minutes()) + 1;
begin
  -- A run that died on its last attempt leaves a row nobody will finish.
  update public.email_outbox
  set status = 'failed', claim_id = null,
    last_error = coalesce(last_error, 'stopped')
  where status = 'sending' and next_attempt_at <= now() and attempts >= v_max;

  return query
  with due as (
    select id from public.email_outbox
    where status in ('queued', 'sending') and next_attempt_at <= now()
    order by next_attempt_at
    limit greatest(1, least(p_limit, 50))
    for update skip locked
  )
  update public.email_outbox e
  set status = 'sending',
    attempts = e.attempts + 1,
    claim_id = v_claim,
    next_attempt_at = now() + make_interval(secs => greatest(p_lease_seconds, 30))
  from due
  where e.id = due.id
  returning e.*;
end;
$$;

-- Records one attempt's result. p_error null means sent. A permanent error
-- (Resend refused the message itself) is not retried. Returns false when the
-- claim was lost to a later run, which then owns the row.
create function public.finish_email(
  p_id uuid,
  p_claim uuid,
  p_error text default null,
  p_permanent boolean default false
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_delays integer[] := private.email_retry_minutes();
begin
  update public.email_outbox e
  set
    status = case
      when p_error is null then 'sent'
      when p_permanent or e.attempts > cardinality(v_delays) then 'failed'
      else 'queued'
    end::public.email_status,
    sent_at = case when p_error is null then now() end,
    last_error = left(p_error, 500),
    claim_id = null,
    next_attempt_at = case
      when p_error is null or p_permanent
        or e.attempts > cardinality(v_delays) then e.next_attempt_at
      else now() + make_interval(mins => v_delays[e.attempts])
    end
  where e.id = p_id and e.claim_id = p_claim and e.status = 'sending';
  return found;
end;
$$;

-- Queues a fresh copy of one of an order's emails, sent or not. Customer
-- emails go to the order's current address; clinic emails to the current
-- order address, read when sending.
create function public.resend_order_email(p_email_id uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := private.require_staff();
  v_email public.email_outbox;
  v_order public.orders;
  v_clinic boolean;
  v_id uuid;
begin
  select * into v_email from public.email_outbox where id = p_email_id;
  if v_email.id is null or v_email.order_id is null then
    raise exception using message = 'not_found';
  end if;
  select * into v_order from public.orders where id = v_email.order_id;

  if exists (
    select 1 from public.email_outbox
    where order_id = v_email.order_id and template = v_email.template
      and status in ('queued', 'sending')
  ) then
    raise exception using message = 'already_queued';
  end if;

  v_clinic := v_email.template in ('order-received-clinic', 'payment-proof-clinic');
  if not v_clinic and v_order.customer_email is null then
    raise exception using message = 'no_recipient';
  end if;

  insert into public.email_outbox
    (dedupe_key, template, order_id, recipient, locale, payload)
  values (
    v_email.template || ':resend:' || gen_random_uuid(),
    v_email.template,
    v_order.id,
    case when v_clinic then null else v_order.customer_email end,
    v_email.locale,
    v_email.payload || jsonb_build_object('resentBy', v_actor)
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function
  public.claim_emails, public.finish_email, public.resend_order_email
from public, anon, authenticated;
grant execute on function public.claim_emails, public.finish_email
  to service_role;
grant execute on function public.resend_order_email to authenticated;

-- Staff see an order's emails on its page. Clinic alerts about payment
-- accounts have no order and stay server only.
grant select (
  id, template, order_id, recipient, locale, status, attempts,
  next_attempt_at, last_error, sent_at, created_at
) on public.email_outbox to authenticated;
create policy "Staff read order emails" on public.email_outbox
  for select to authenticated
  using (order_id is not null and (select public.is_staff()));
