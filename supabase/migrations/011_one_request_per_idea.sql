-- An investor can contact an idea's team once. After that, they continue in the reply thread (010).
-- Same insert policy as 003, plus: no earlier request from this user about this idea.
--
-- A policy rather than a unique index, because a unique index can't be created while the table
-- already holds repeated requests from before this rule, and removing those would delete their
-- replies (010 cascades). Earlier repeats stay; no new ones can be added.

-- Whether the signed-in user already sent a request about this idea. A policy on contact_requests
-- can't read contact_requests itself (Postgres reports infinite recursion), so the check lives here.
-- It only ever answers for the caller's own requests.
create function public.has_contacted(idea_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.contact_requests r
    where r.idea_id = has_contacted.idea_id
      and r.requester_id = (select auth.uid())
  );
$$;

revoke execute on function public.has_contacted(uuid) from public;
grant execute on function public.has_contacted(uuid) to authenticated;

drop policy "Signed-in users can contact other people's ideas" on public.contact_requests;

create policy "Signed-in users can contact other people's ideas once"
  on public.contact_requests for insert
  to authenticated
  with check (
    requester_id = (select auth.uid())
    and requester_email = (select auth.jwt()) ->> 'email'
    and exists (
      select 1 from public.ideas
      where ideas.id = idea_id and ideas.author_id <> (select auth.uid())
    )
    and not public.has_contacted(idea_id)
  );
