-- ─────────────────────────────────────────────────────────────────────────────
-- El Bosc · 012 · Professores convidades
--   Un correu de private.teacher_invites entra directament com a professora el
--   primer cop que inicia sessió (no cal fer cap UPDATE a mà després).
--   La taula és a l'esquema privat: l'app no la pot llegir ni escriure.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists private.teacher_invites (
  email      text primary key check (email = lower(email)),
  name       text not null default '',
  created_at timestamptz not null default now()
);
revoke all on private.teacher_invites from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare inv record;
begin
  select * into inv from private.teacher_invites where email = lower(new.email);
  insert into profiles (id, email, name, role)
  values (
    new.id,
    lower(new.email),
    coalesce((select name from members where email = lower(new.email)), inv.name, ''),
    case when inv.email is not null then 'teacher' else 'student' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- La Cèlia (propietària d'El Bosc)
insert into private.teacher_invites (email, name)
values ('yogacelia@elboscsalut.cat', 'Cèlia')
on conflict (email) do update set name = excluded.name;
