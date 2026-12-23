begin;
create schema if not exists reader_publishing;
revoke all on schema reader_publishing from public, anon, authenticated;

create table if not exists reader_publishing.admins (
    user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists reader_publishing.titles (
    id int generated always as identity (start with 1000000) primary key,
    title text not null check(length(title) between 1 and 180),
    description text not null check(length(description) <= 12000),
    kind text not null check(kind in ('Манґа','Манхва','Маньхва','Роман','Комікс')),
    status text not null check(status in ('Виходить','Завершено','Закинуто')),
    genres text[] not null check(cardinality(genres) <= 32),
    cover text not null check(cover ~ '^pages/[a-f0-9]{64}\.webp$'),
    published timestamptz not null default now(),
    author uuid references auth.users(id) on delete set null
);
create unique index if not exists distinct_publication on reader_publishing.titles(lower(title));
create table if not exists reader_publishing.chapters (
    id int generated always as identity (start with 1000000) primary key,
    manga int not null check(manga > 0),
    volume int not null check(volume between 0 and 9999),
    number numeric not null check(number between 0 and 999999),
    title text not null check(length(title) <= 180),
    pages text[] not null check(cardinality(pages) <= 500),
    story text not null check(length(story) <= 500000),
    published timestamptz not null default now(),
    author uuid references auth.users(id) on delete set null,
    unique(manga,volume,number),
    check((cardinality(pages) > 0) <> (length(story) > 0))
);
alter table reader_publishing.titles add column if not exists details jsonb not null default '{}';
alter table reader_publishing.chapters add column if not exists details jsonb not null default '{}';
alter table reader_publishing.chapters drop constraint if exists chapters_check;
alter table reader_publishing.chapters drop constraint if exists chapter_content;
alter table reader_publishing.chapters add constraint chapter_content check (
    (cardinality(pages)>0)::int + (story<>'')::int + (details ? 'externalUrl')::int = 1
);
create table if not exists reader_publishing.catalogue (
    manga int not null, chapter_id int not null, payload jsonb not null,
    primary key(manga,chapter_id)
);
alter table reader_publishing.catalogue enable row level security;
alter table reader_publishing.admins enable row level security;
alter table reader_publishing.titles enable row level security;
alter table reader_publishing.chapters enable row level security;
revoke all on all tables in schema reader_publishing from public, anon, authenticated;

create or replace function public.reader_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists(select from reader_publishing.admins a join auth.identities i on i.user_id=a.user_id
        where a.user_id=auth.uid() and i.provider='github');
$$;

create or replace function public.reader_publish(item jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
    release_at timestamptz := (item->>'releaseAt')::timestamptz;
    result int;
    target int := (item->>'id')::int;
    v_patch jsonb;
    meta jsonb := '{}';
    link text := nullif(item->>'externalUrl','');
    replacing boolean;

    narrative text := btrim(coalesce(item->>'story',''));
    label text := btrim(item->>'title');
    parent int;
    files text[];
    tags text[];
begin
    if not public.reader_is_admin() then raise insufficient_privilege; end if;
    if release_at is not null and (not isfinite(release_at) or release_at <= now()) then
        raise exception 'Виберіть майбутній час публікації';
    end if;
    -- Infinite publication time keeps drafts out of every time-based public query.
    if item->>'draft' = 'true' then
        if release_at is not null or item->>'mode' not in ('chapter','edit-chapter') or target < 1000000 then
            raise exception 'invalid draft';
        end if;
        release_at := 'infinity';
    end if;
    -- The static reader interpolates these labels into markup and attributes.
    if label ~ '[<>"[:cntrl:]]' then raise exception 'invalid label'; end if;
    if (target is null) <> (item->>'mode' in ('title','chapter')) or target < 1 then raise exception 'invalid target'; end if;
    if item ? 'teams' then
        if exists(select from jsonb_array_elements(item->'teams') t where
            coalesce(t->>'name','') = '' or t->>'name' ~ '[<>"[:cntrl:]]'
            or coalesce(t->>'url','') !~ '^https?://[^<>"[:space:]]+$') then raise exception 'invalid team'; end if;
        meta := jsonb_build_object('teams',item->'teams');
    end if;
    if item->>'mode' in ('title','edit-title') then
        if item ? 'edition' then
            if jsonb_typeof(item#>'{edition,links}') is distinct from 'array'
                or exists(select from jsonb_array_elements_text(item#>'{edition,links}') url
                    where url is null or url !~ '^https?://[^<>"[:space:]]+$')
                or nullif(item#>>'{edition,source}','') !~ '^https?://[^<>"[:space:]]+$'
                or (item#>>'{edition,mu}')::numeric not between 0 and 10
                then raise exception 'invalid edition'; end if;
            meta := meta || jsonb_build_object('edition',item->'edition');
        end if;
        if item ? 'volumeCovers' and item ? 'extraCovers' then
            if exists(select from jsonb_object_keys(item->'volumeCovers') k where k !~ '^[0-9]{1,4}$')
                or exists(select from (select value as url from jsonb_each_text(item->'volumeCovers')
                    union all select jsonb_array_elements_text(item->'extraCovers')) urls
                    where url is null or url !~ '^https?://[^<>"[:space:]]+$') then raise exception 'invalid covers'; end if;
            meta := meta || jsonb_build_object('volumeCovers',item->'volumeCovers','extraCovers',item->'extraCovers');
        end if;
        if target is not null and item->>'propagate'='true' and item ? 'teams' then
            update reader_publishing.chapters set details=details || jsonb_build_object('teams',item->'teams') where manga=target;
            update reader_publishing.catalogue set payload=payload || jsonb_build_object('teams',item->'teams')
                where manga=target and chapter_id>0;
        end if;
        tags := array(select btrim(value) from jsonb_array_elements_text(item->'genres') where btrim(value)<>'');
        if exists(select from unnest(tags) t where t ~ '[<>"[:cntrl:]]' or length(t)>64) then raise exception 'invalid genre'; end if;
        if target is not null then
            if target < 1000000 then
                if length(coalesce(label,'')) not between 1 and 180 or cardinality(tags)>32
                    or length(item->>'description')>12000
                    or coalesce(item->>'kind','') not in ('Манґа','Манхва','Маньхва','Роман','Комікс')
                    or coalesce(item->>'status','') not in ('Виходить','Завершено','Закинуто')
                    or (item->>'cover') !~ '^pages/[a-f0-9]{64}\.webp$' then raise exception 'invalid title'; end if;
                v_patch := jsonb_strip_nulls(jsonb_build_object('title',label,'genres',tags,'description',item->>'description',
                    'type',item->>'kind','status',item->>'status','cover',item->>'cover'));
                update reader_publishing.catalogue set payload=payload || meta || v_patch
                    where manga=target and chapter_id=0;
                if not found then raise exception 'missing record'; end if;
            else
                update reader_publishing.titles set details=details || meta,title=label,description=item->>'description',kind=item->>'kind',
                    status=item->>'status',genres=tags,cover=coalesce(item->>'cover',cover) where id=target;
                if not found then raise exception 'missing title'; end if;
            end if;
            return target;
        end if;
        insert into reader_publishing.titles(title,description,kind,status,genres,cover,author,details)
        values(label,coalesce(item->>'description',''),item->>'kind',item->>'status',tags,item->>'cover',auth.uid(),meta)
        returning id into result;
    elsif item->>'mode' in ('chapter','edit-chapter') then
        parent := (item->>'manga')::int;
        if parent >= 1000000 and not exists(select from reader_publishing.titles where id=parent) then
            raise exception 'missing title';
        end if;
        if link is not null then
            if link !~ '^https?://[^<>"[:space:]]+$' or narrative<>'' or jsonb_array_length(item->'pages')>0 then
                raise exception 'invalid external link';
            end if;
            meta := meta || jsonb_build_object('externalUrl',link);
        end if;
        files := array(select jsonb_array_elements_text(item->'pages'));
        replacing := cardinality(files)>0 or narrative<>'' or link is not null;
        if exists(select from unnest(files) f where f is null or f !~ '^((pages|scheduled)/[a-f0-9]{64}\.webp|manga/[0-9]+/[0-9]+/[0-9]+\.(webp|jpg|png))$') then
            raise exception 'invalid page';
        end if;
        if target is not null then
            if target < 1000000 then
                if parent not between 1 and 999999 or length(label)>180 or cardinality(files)>500
                    or length(narrative)>500000 or (length(narrative)>0 and cardinality(files)>0)
                    or coalesce((item->>'volume')::int,-1) not between 0 and 9999
                    or coalesce((item->>'number')::numeric,-1) not between 0 and 999999 then raise exception 'invalid chapter'; end if;
                v_patch := jsonb_build_object('title',coalesce(label,''),'volume',(item->>'volume')::int,'chapter',(item->>'number')::numeric);
                if replacing then
                    v_patch := v_patch || jsonb_build_object('pages',files,'story',narrative);
                end if;
                update reader_publishing.catalogue set payload=(case when v_patch ? 'pages'
                    then payload-'content'-'externalUrl' else payload end) || meta || v_patch
                    where manga=parent and chapter_id=target;
                if not found then raise exception 'missing record'; end if;
            else
                update reader_publishing.chapters set details=(case when replacing then details-'externalUrl' else details end) || meta, title=label,volume=(item->>'volume')::int,number=(item->>'number')::numeric,
                    published=case when item ? 'releaseAt' or release_at is not null then coalesce(release_at,now()) else published end,
                    pages=case when not replacing then pages else files end,
                    story=case when not replacing then story else narrative end
                    where id=target and manga=parent and ((not (item ? 'releaseAt') and release_at is null) or published>now());
                if not found then raise exception 'missing chapter'; end if;
            end if;
            return target;
        end if;
        insert into reader_publishing.chapters(manga,volume,number,title,pages,story,author,details,published)
        values(parent,(item->>'volume')::int,(item->>'number')::numeric,coalesce(label,''),files,
            narrative,auth.uid(),meta,coalesce(release_at,now())) returning id into result;
    else raise exception 'invalid mode';
    end if;
    return result;
end;
$$;

-- The catalogue excludes page arrays, text chapters and author identifiers.
create or replace function public.reader_publications(title_id int default null) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'catalogue', coalesce((select jsonb_agg(
            (case when title_id is null then t.payload-'description' else t.payload end)
            || jsonb_build_object('chapters',coalesce((
                select jsonb_agg(case when title_id is null then c.payload-'pages'-'story'-'content' else c.payload end
                    order by (c.payload->>'volume')::int,(c.payload->>'chapter')::numeric,c.chapter_id)
                from reader_publishing.catalogue c where c.manga=t.manga and c.chapter_id>0
            ),'[]'::jsonb)) order by t.manga)
            from reader_publishing.catalogue t where t.chapter_id=0 and (title_id is null or t.manga=title_id)),'[]'),
        'titles', coalesce((select jsonb_agg((to_jsonb(t)-'author'-'details') || t.details) from reader_publishing.titles t
            where title_id is null or id=title_id),'[]'),
        'chapters', coalesce((select jsonb_agg(jsonb_build_object(
            'id',id,'manga',manga,'volume',volume,'chapter',number,'title',title,
            'date',to_char(published at time zone 'UTC','YYYY-MM-DD'),'published',published)
            || details || case when title_id is null then '{}'::jsonb else jsonb_build_object('pages',pages,'story',story) end)
            from reader_publishing.chapters where published<=now() and (title_id is null or manga=title_id)),'[]')
    );
$$;
revoke all on function public.reader_is_admin(), public.reader_publish(jsonb), public.reader_publications(int)
    from public, anon, authenticated;
grant execute on function public.reader_is_admin(), public.reader_publish(jsonb) to authenticated;
grant execute on function public.reader_publications(int) to anon, authenticated;
-- Older endpoints ignore gallery and team fields. Require the updated schema for this editor.
create or replace function public.reader_publish_v2(item jsonb) returns int
language sql security invoker set search_path = '' as $$
    select public.reader_publish(item);
$$;
revoke all on function public.reader_publish_v2(jsonb) from public, anon;
grant execute on function public.reader_publish_v2(jsonb) to authenticated;
-- A distinct endpoint prevents old installations from silently dropping edition data.
create or replace function public.reader_publish_v3(item jsonb) returns int
language sql security invoker set search_path = '' as $$
    select public.reader_publish(item);
$$;
revoke all on function public.reader_publish_v3(jsonb) from public, anon;
grant execute on function public.reader_publish_v3(jsonb) to authenticated;
create or replace function public.reader_scheduled(title_id int) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(details || jsonb_build_object('id',id,'chapter',number,
        'volume',volume,'title',title,'pages',pages,'story',story,'draft',not isfinite(published),'releaseAt',case when isfinite(published) then published end)), '[]')
    from reader_publishing.chapters
    where manga=title_id and published>now() and public.reader_is_admin();
$$;
create or replace function public.reader_page_released(page_key text) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists(select from reader_publishing.chapters
        where published<=now() and pages @> array[page_key]);
$$;
create index if not exists chapter_pages_idx on reader_publishing.chapters using gin(pages);
create or replace function public.reader_publish_v4(item jsonb) returns int
language sql security invoker set search_path = '' as $$
    select public.reader_publish(item);
$$;
revoke all on function public.reader_scheduled(int), public.reader_publish_v4(jsonb) from public, anon;
grant execute on function public.reader_scheduled(int), public.reader_publish_v4(jsonb) to authenticated;
grant execute on function public.reader_page_released(text) to anon, authenticated;
-- A distinct endpoint prevents old installations from silently publishing a draft.
create or replace function public.reader_publish_v5(item jsonb) returns int
language sql security invoker set search_path = '' as $$
    select public.reader_publish(item);
$$;
-- Guests may record a published chapter but cannot query visitor records.
create table if not exists reader_publishing.guest_reads (
    visitor uuid not null, manga int not null, chapter int not null,
    opened timestamptz not null default now(),
    primary key(visitor,manga,chapter)
);
alter table reader_publishing.guest_reads enable row level security;
revoke all on reader_publishing.guest_reads from public, anon, authenticated;

create or replace function public.reader_guest_open(device uuid, book_id int, part_id int)
returns void language sql security definer set search_path = '' as $$
    insert into reader_publishing.guest_reads(visitor,manga,chapter)
    select device,book_id,part_id
    where device is not null and part_id>0 and (
        exists(select from reader_publishing.catalogue where manga=book_id and chapter_id=part_id)
        or exists(select from reader_publishing.chapters where manga=book_id and id=part_id and published<=now())
    )
    on conflict(visitor,manga,chapter) do update set opened=now()
    where reader_publishing.guest_reads.opened < now()-interval '5 minutes';
$$;
revoke all on function public.reader_guest_open(uuid,int,int) from public, authenticated;
grant execute on function public.reader_guest_open(uuid,int,int) to anon;

-- Cloud snapshots store localStorage values as strings. Ignore damaged imports.
create or replace function reader_publishing.openings(raw text)
returns table(manga text, chapter text, stamp timestamp)
language plpgsql stable set search_path = '' as $$
declare entries jsonb; entry jsonb;
begin
    begin
        entries := raw::jsonb;
    exception when data_exception then return;
    end;
    if jsonb_typeof(entries) is distinct from 'array' then return; end if;
    for entry in select value from jsonb_array_elements(entries) limit 500 loop
        if entry->>'opened' = 'true' and entry->>'timestamp' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z$' then
            begin
                stamp := (entry->>'timestamp')::timestamptz at time zone 'Europe/Kyiv';
            exception when data_exception then continue;
            end;
            manga := entry->>'mangaId';
            chapter := entry->>'chapterId';
            if stamp <= now() at time zone 'Europe/Kyiv' then return next; end if;
        end if;
    end loop;
end;
$$;
revoke all on function reader_publishing.openings(text) from public;

create or replace function public.reader_editor_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Europe/Kyiv')::date;
begin
    if not public.reader_is_admin() then raise insufficient_privilege; end if;
    return (
        with events as (
            select topic, 'comment' as kind from reader_social.posts where body is not null
            union all
            select case when m.target like 'p:%' then p.topic
                        else regexp_replace(m.target, '^(e:[^:]+:|r:)', '') end,
                   case when m.target like 'r:%' then 'rating'
                        when m.target like 'e:%' then 'reaction' else 'like' end
            from reader_social.marks m left join reader_social.posts p
                on m.target='p:' || p.id and p.body is not null
        ), totals as (
            select split_part(topic,':',2) as manga,
                count(*) filter(where kind='comment') as comments,
                count(*) filter(where kind='reaction') as reactions,
                count(*) filter(where kind='like') as likes,
                count(*) filter(where kind='rating') as ratings
            from events where topic like 't:%' group by 1
        ), catalogue as (
            select manga, chapter_id, (payload->>'volume')::int as vol, (payload->>'chapter')::numeric as num
            from reader_publishing.catalogue where chapter_id>0
            union all
            select manga,id,volume,number from reader_publishing.chapters where published<=now()
        ), ordered as (
            select manga::text, chapter_id::text as chapter,
                row_number() over(partition by manga order by vol,num,chapter_id) as pos from catalogue
        ), openings as (
            select 'u:'||s.user_id as user_id,o.*
            from public.reader_state s
            cross join lateral reader_publishing.openings(s.payload->>'mangaHistory') o
            union all
            select 'g:'||visitor,manga::text,chapter::text,opened at time zone 'Europe/Kyiv'
            from reader_publishing.guest_reads
        ), history as (
            select user_id,manga,chapter,max(stamp) as stamp,
                bool_or(c.pos=1) over(partition by user_id,manga) as started
            from openings join ordered c using(manga,chapter)
            group by user_id,manga,chapter,c.pos
        ), reads as (
            select manga,chapter,count(*) as readers,count(*) filter(where started) as retained,
                count(*) filter(where stamp::date >= today-6) as week,
                count(*) filter(where stamp::date between today-13 and today-7) as previous
            from history group by manga,chapter
        ), hours as (
            select stamp::date as day,extract(hour from stamp) as hour,count(*) as n
            from history where stamp::date >= today-29 group by 1,2
        ), feedback as (
            select split_part(topic,':',2) as manga, split_part(topic,':',4) as chapter,
                count(*) filter(where kind='comment') as comments,
                count(*) filter(where kind='reaction') as reactions
            from events where topic like 't:%:c:%' group by 1,2
        )
        select jsonb_build_object(
            'today',today,'audience',(select count(distinct user_id) from history),
            'guests',(select count(distinct user_id) from history where user_id like 'g:%'),
            'reads',coalesce((select jsonb_agg(r) from reads r),'[]'),
            'hours',coalesce((select jsonb_agg(h) from hours h),'[]'),
            'feedback',coalesce((select jsonb_agg(f) from feedback f),'[]'),
            'titles',coalesce((select jsonb_agg(t order by comments+reactions+likes+ratings desc,manga) from totals t),'[]'),
            'users',coalesce((select jsonb_agg(jsonb_build_object(
                'login',coalesce(i.identity_data->>'user_name',i.identity_data->>'preferred_username'),
                'joined',u.created_at,'admin',a.user_id is not null) order by u.created_at desc)
                from auth.users u left join lateral (
                    select identity_data from auth.identities where user_id=u.id and provider='github' limit 1
                ) i on true left join reader_publishing.admins a on a.user_id=u.id),'[]')
        )
    );
end;
$$;
revoke all on function public.reader_editor_stats(), public.reader_publish_v5(jsonb) from public, anon;
grant execute on function public.reader_editor_stats(), public.reader_publish_v5(jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
