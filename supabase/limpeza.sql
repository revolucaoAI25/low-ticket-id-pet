-- Rode uma vez no Supabase (SQL Editor → New query → cole e clique em Run).
-- Lista os arquivos das fotos e dos kits numa consulta só, para a aba Armazenamento do painel e a limpeza diária.
-- Só o servidor do site (service role) pode chamar.
create or replace function public.arquivos_storage()
returns table (bucket text, path text, size bigint, created timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select o.bucket_id::text, o.name, coalesce((o.metadata ->> 'size')::bigint, 0), o.created_at
  from storage.objects o
  where o.bucket_id in ('pet-photos', 'kits')
  order by o.bucket_id, o.name;
$$;

revoke all on function public.arquivos_storage() from public, anon, authenticated;
grant execute on function public.arquivos_storage() to service_role;
