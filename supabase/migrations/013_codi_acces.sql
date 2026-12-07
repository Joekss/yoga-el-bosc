-- ─────────────────────────────────────────────────────────────────────────────
-- El Bosc · 013 · Codi d'accés per WhatsApp
--   La funció "acces" (supabase/functions/acces) dona un codi de 6 xifres per entrar
--   des del mòbil. Abans de donar-lo, pregunta aquí si el correu està autoritzat.
--   Només la pot cridar el servidor (service_role), mai l'app.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.access_code_allowed(e text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where email = lower(e) and status in ('invited', 'active'))
      or exists (select 1 from private.teacher_invites where email = lower(e))
      or exists (select 1 from profiles where email = lower(e) and role = 'teacher');
$$;
revoke execute on function public.access_code_allowed(text) from public, anon, authenticated;
grant execute on function public.access_code_allowed(text) to service_role;
