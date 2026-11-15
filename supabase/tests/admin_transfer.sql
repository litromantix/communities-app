-- Optional integration regression test. Run as postgres in a TEST Supabase
-- project after migrations 0001-0008. Fixtures and mutations are rolled back.
-- This does not test concurrent transactions; those require separate sessions.
begin;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); outsider uuid := gen_random_uuid();
  c uuid := gen_random_uuid(); uid uuid;
begin
  perform set_config('test.transfer.actor', a::text, true);
  perform set_config('test.transfer.recipient', b::text, true);
  perform set_config('test.transfer.outsider', outsider::text, true);
  perform set_config('test.transfer.community', c::text, true);
  foreach uid in array array[a,b,outsider] loop
    insert into auth.users(id, email, raw_user_meta_data)
      values(uid, 'handover-' || uid::text || '@ug.bilkent.edu.tr', '{"full_name":"Handover test"}'::jsonb);
  end loop;
  insert into public.communities(id, university_id, name, description, category, status, created_by)
    select c, p.university_id, 'Handover test ' || c::text, 'Temporary handover test community', 'other', 'approved', a
    from public.profiles p where p.id = a;
  insert into public.community_members(community_id,user_id,role) values(c,a,'admin'),(c,b,'member');
end;
$$;

set local role anon;
do $$ begin
  begin
    perform public.transfer_community_admin(current_setting('test.transfer.community')::uuid, current_setting('test.transfer.recipient')::uuid);
    raise exception 'FAIL: anonymous invocation allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.transfer.recipient'), true);
do $$ begin
  begin
    perform public.transfer_community_admin(current_setting('test.transfer.community')::uuid, current_setting('test.transfer.outsider')::uuid);
    raise exception 'FAIL: member could transfer admin role';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.community_members set role = 'admin' where user_id = auth.uid();
    raise exception 'FAIL: direct role updates allowed';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.transfer.actor'), true);
do $$ begin
  begin
    perform public.transfer_community_admin(current_setting('test.transfer.community')::uuid, auth.uid());
    raise exception 'FAIL: self-transfer allowed';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.transfer_community_admin(current_setting('test.transfer.community')::uuid, current_setting('test.transfer.outsider')::uuid);
    raise exception 'FAIL: non-member target allowed';
  exception when invalid_parameter_value then null;
  end;
end $$;
select public.transfer_community_admin(current_setting('test.transfer.community')::uuid, current_setting('test.transfer.recipient')::uuid);
do $$ begin
  if (select role from public.community_members where community_id=current_setting('test.transfer.community')::uuid and user_id=auth.uid()) <> 'member'
    or (select count(*) from public.community_members where community_id=current_setting('test.transfer.community')::uuid and role='admin') <> 1
    or (select member_count from public.communities where id=current_setting('test.transfer.community')::uuid) <> 2
    or (select created_by from public.communities where id=current_setting('test.transfer.community')::uuid) <> auth.uid() then
    raise exception 'FAIL: handover changed membership count, creator, or left invalid roles';
  end if;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.transfer.recipient'), true);
do $$ declare affected int; begin
  delete from public.community_members where community_id=current_setting('test.transfer.community')::uuid and user_id=auth.uid();
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: current admin could leave'; end if;
  delete from public.community_members where community_id=current_setting('test.transfer.community')::uuid and user_id=current_setting('test.transfer.actor')::uuid;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: admin could remove another member'; end if;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.transfer.actor'), true);
do $$ declare affected int; begin
  delete from public.community_members where community_id=current_setting('test.transfer.community')::uuid and user_id=auth.uid();
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'FAIL: former admin cannot leave'; end if;
  if (select member_count from public.communities where id=current_setting('test.transfer.community')::uuid) <> 1 then
    raise exception 'FAIL: member count not synchronized';
  end if;
end $$;
reset role;
rollback;
