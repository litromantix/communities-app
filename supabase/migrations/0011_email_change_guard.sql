-- Run once after 0010. Signup validation alone does not protect later changes
-- made through Supabase Auth's email-update API.
create function public.enforce_university_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare current_university uuid; next_university uuid;
begin
  select university_id into current_university from public.profiles where id=new.id;
  next_university := public.university_for_email(new.email);
  if current_university is null or next_university is null
    or next_university <> current_university then
    raise exception 'Email must remain within the account university domains' using errcode='22023';
  end if;
  return new;
end $$;
revoke all on function public.enforce_university_email_change() from public,anon,authenticated;

create trigger auth_users_enforce_email_change
  before update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.enforce_university_email_change();
