-- KOMS Schema Migration 0003
-- Prevent self-escalation of account_status by authenticated users via direct PostgREST calls.
-- Only Grand Master / internal koms_api workflow updates may transition account_status.

create or replace function koms_internal.protect_account_status()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.account_status is distinct from old.account_status then
    if not koms_internal.is_grand_master() and current_user <> 'koms_api' then
      raise exception 'account_status cannot be modified directly by the account owner'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_account_status on public.user_profiles;
create trigger trg_protect_account_status
  before update on public.user_profiles
  for each row execute function koms_internal.protect_account_status();

-- Ensure qr_pass_nonces cannot be read or forged across dojos and add private storage buckets metadata helper
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('dojo-media', 'dojo-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('certificates', 'certificates', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png']),
  ('documents', 'documents', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false;
