-- Run as the project owner in Supabase SQL Editor.
begin;
create schema if not exists reader_social;
revoke all on schema reader_social from public, anon, authenticated;

create table if not exists reader_social.posts (
    id uuid primary key default gen_random_uuid(),
    topic text not null,
    author uuid references auth.users(id) on delete set null,
    body text check (length(body) between 1 and 3000),
    reply_to uuid references reader_social.posts(id) on delete set null,
    created_at timestamptz not null default now(),
    edited boolean not null default false
);
create index if not exists posts_by_topic on reader_social.posts(topic, created_at desc);
create index if not exists posts_by_author on reader_social.posts(author, created_at desc);
create unique index if not exists unique_suggestion on reader_social.posts(lower(body))
    where topic = 'poll' and body is not null;
create table if not exists reader_social.marks (
    target text not null,
    voter uuid not null references auth.users(id) on delete cascade,
    score smallint not null check (score between 1 and 5),
    primary key(target, voter)
);
alter table reader_social.posts enable row level security;
alter table reader_social.marks enable row level security;
revoke all on all tables in schema reader_social from public, anon, authenticated;

-- Only these narrow RPCs can see the underlying rows. Never expose auth UUIDs.
create or replace function public.reader_feed(topic_key text, page_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
    uid uuid := auth.uid();
    result jsonb;
begin
    if topic_key is null or topic_key !~ '^(poll|t:[0-9]{1,16}(:c:[0-9]{1,16})?)$' then
        raise exception 'invalid topic';
    end if;
    with items as (
        select p.id, p.body, p.created_at, p.edited, p.author = uid as mine,
            coalesce(i.identity_data->>'user_name', i.identity_data->>'preferred_username', 'Читач') as username,
            i.identity_data->>'avatar_url' as avatar,
            left(parent.body, 140) as quote,
            votes.total, votes.chosen
        from reader_social.posts p
        left join reader_social.posts parent on parent.id = p.reply_to
        left join auth.identities i on i.user_id = p.author and i.provider = 'github'
        cross join lateral (
            select count(*) as total, coalesce(bool_or(voter = uid),false) as chosen
            from reader_social.marks where target = 'p:' || p.id
        ) votes
        where p.topic = topic_key and p.body is not null
        order by case when topic_key = 'poll' then votes.total end desc, p.created_at desc, p.id
        limit 25 offset greatest(0,page_offset)
    )
    select jsonb_build_object(
        'items', coalesce((select jsonb_agg(items order by case when topic_key = 'poll' then total end desc, created_at desc,id) from items),'[]'),
        'count', (select count(*) from reader_social.posts where topic = topic_key and body is not null),
        'reactions', (select coalesce(jsonb_object_agg(kind, jsonb_build_object('total', total, 'chosen', chosen)), '{}')
            from (
                select split_part(target, ':', 2) as kind, count(*) as total,
                    coalesce(bool_or(voter = uid), false) as chosen
                from reader_social.marks
                where target in ('e:fire:' || topic_key, 'e:laugh:' || topic_key,
                                 'e:cry:' || topic_key, 'e:wow:' || topic_key)
                group by target
            ) reactions),
        'likes', count(*) filter(where target = topic_key),
        'liked', count(*) filter(where target = topic_key and voter = uid) > 0,
        'rating', round(avg(score) filter(where target = 'r:' || topic_key),2),
        'ratings', count(*) filter(where target = 'r:' || topic_key),
        'score', max(score) filter(where target = 'r:' || topic_key and voter = uid)
    ) into result from reader_social.marks where target in (topic_key,'r:' || topic_key);
    return result;
end;
$$;

create or replace function public.reader_action(topic_key text, operation text,
    post_id uuid default null, content text default null, points int default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
    uid uuid := auth.uid();
    destination text;
    value text := btrim(content, E' \t\r\n');
begin
    if uid is null or not exists(select from auth.identities where user_id = uid and provider = 'github') then
        raise exception 'GitHub login required';
    end if;
    if topic_key is null or topic_key !~ '^(poll|t:[0-9]{1,16}(:c:[0-9]{1,16})?)$' then
        raise exception 'invalid topic';
    end if;
    if post_id is not null then
        perform 1 from reader_social.posts where id = post_id and topic = topic_key and body is not null for update;
        if not found then raise exception 'post missing'; end if;
    end if;
    if operation in ('post','edit') then
        if value is null or length(value) not between 1 and (case when topic_key='poll' then 180 else 3000 end) then
            raise exception 'invalid content';
        end if;
        if topic_key = 'poll' and (post_id is not null or operation='edit') then raise exception 'invalid suggestion'; end if;
        if operation = 'post' then
            perform pg_advisory_xact_lock(hashtext(uid::text));
            if (select count(*) from reader_social.posts where author=uid and created_at > now()-interval '1 minute') >= 8 then
                raise exception 'slow down';
            end if;
            insert into reader_social.posts(topic,author,body,reply_to) values(topic_key,uid,value,post_id);
        else
            update reader_social.posts set body=value, edited=true where id=post_id and author=uid;
            if not found then raise exception 'not owner'; end if;
        end if;
    elsif operation = 'delete' then
        update reader_social.posts set body=null where id=post_id and author=uid;
        if not found then raise exception 'not owner'; end if;
        delete from reader_social.marks where target='p:' || post_id;
    else
        if operation = 'rate' and topic_key ~ '^t:[0-9]+$' and post_id is null and points between 0 and 5 then
            destination := 'r:' || topic_key;
        elsif operation = 'react' and topic_key ~ ':c:[0-9]+$' and post_id is null
            and points in (0,1) and value in ('fire','laugh','cry','wow') then
            destination := 'e:' || value || ':' || topic_key;
        elsif operation = 'like' and points in (0,1) and (topic_key <> 'poll' or post_id is not null) then
            destination := coalesce('p:' || post_id, topic_key);
        else raise exception 'invalid action';
        end if;
        if points = 0 then
            delete from reader_social.marks where target=destination and voter=uid;
        else
            insert into reader_social.marks(target,voter,score) values(destination,uid,points)
            on conflict(target,voter) do update set score=excluded.score;
        end if;
    end if;
end;
$$;
revoke all on function public.reader_feed(text,int), public.reader_action(text,text,uuid,text,int) from public, anon, authenticated;
grant execute on function public.reader_feed(text,int) to anon, authenticated;
grant execute on function public.reader_action(text,text,uuid,text,int) to authenticated;
notify pgrst, 'reload schema';
commit;
