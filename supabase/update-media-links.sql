begin;
do $$
declare
    target regclass;
    old_url constant text := 'https://gokuraku.heorhii-deutsch.workers.dev/';
    new_url constant text := 'https://gokuraku.gokurakuteam.workers.dev/';
    changed int;
begin
    foreach target in array array[to_regclass('reader_publishing.import_996'), to_regclass('reader_publishing.catalogue')] loop
        if target is null then continue; end if;
        execute format('update %s set payload = replace(payload::text, $1, $2)::jsonb where strpos(payload::text, $1) > 0', target)
            using old_url, new_url;
        get diagnostics changed = row_count;
        raise notice '% rows updated in %', changed, target;
    end loop;
end $$;
commit;
