-- Optional batch lookup for catalogue ratings. Apply after community.sql.
begin;
create or replace function public.reader_catalog_ratings()
returns jsonb language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_object_agg(id, jsonb_build_object('rating', rating, 'ratings', ratings)), '{}'::jsonb)
    from (
        select substring(target from 5) as id, round(avg(score),2) as rating, count(*) as ratings
        from reader_social.marks
        where target ~ '^r:t:[0-9]+$'
        group by target
    ) scores;
$$;
revoke all on function public.reader_catalog_ratings() from public;
grant execute on function public.reader_catalog_ratings() to anon, authenticated;
notify pgrst, 'reload schema';
commit;
