-- Reads the order desk needs beyond the tables staff can already see.

-- Names for the order history. Staff may read only their own profile, so this
-- returns just the name, and only to active staff and owners.
create function public.staff_names(p_ids uuid[])
returns table (id uuid, full_name text)
language sql stable security definer
set search_path = ''
as $$
  select p.id, p.full_name
  from public.profiles p
  where p.id = any(p_ids) and (select public.is_staff());
$$;

-- Counts for the status tabs. Runs as the caller, so row level security
-- decides what is counted: nothing for anyone but staff.
create function public.order_status_counts()
returns table (status public.order_status, count bigint)
language sql stable security invoker
set search_path = ''
as $$
  select o.status, count(*) from public.orders o group by o.status;
$$;

grant execute on function public.staff_names, public.order_status_counts
  to authenticated;
