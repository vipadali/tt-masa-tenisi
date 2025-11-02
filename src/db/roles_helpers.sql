-- Admin arama yardımcıları (SuperAdmin'a açık)
create or replace function public.find_user_by_email(p_q text, p_limit int default 20)
returns table(id uuid, email text, created_at timestamptz)
language sql
security definer
set search_path = public
as $$
  select u.id, u.email, u.created_at
  from auth.users u
  where (select public.is_superadmin(auth.uid())) -- sadece SA
    and (p_q is null or u.email ilike '%'||p_q||'%')
  order by u.created_at desc
  limit greatest(1, least(100, coalesce(p_limit,20)));
$$;

comment on function public.find_user_by_email is 'SuperAdmin: email ile kullanıcı arama';
