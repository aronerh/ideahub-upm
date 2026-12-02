-- Tests for 011_one_request_per_idea.sql: an investor contacts each idea's team once.
-- Each test runs in its own transaction and rolls back.
-- Ana (UPM) publishes two ideas; Bob and Carla are investors.

-- A second request about the same idea is refused.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@alumnos.upm.es'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@gmail.com');
insert into public.ideas (id, author_id, title, pitch, problem, solution, team_members)
values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
  'Idea', 'Pitch', 'Problem', 'Solution', 'Ana');
select tests.sign_in_as('00000000-0000-0000-0000-00000000000b', 'bob@gmail.com');
insert into public.contact_requests (idea_id, message)
values ('10000000-0000-0000-0000-000000000001', 'First message.');
select tests.expect_error($sql$
  insert into public.contact_requests (idea_id, message)
  values ('10000000-0000-0000-0000-000000000001', 'Second message.')
$sql$, '42501');
rollback;

-- The same investor can still contact another idea's team.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@alumnos.upm.es'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@gmail.com');
insert into public.ideas (id, author_id, title, pitch, problem, solution, team_members) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   'Idea one', 'Pitch', 'Problem', 'Solution', 'Ana'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   'Idea two', 'Pitch', 'Problem', 'Solution', 'Ana');
select tests.sign_in_as('00000000-0000-0000-0000-00000000000b', 'bob@gmail.com');
insert into public.contact_requests (idea_id, message)
values ('10000000-0000-0000-0000-000000000001', 'About idea one.');
insert into public.contact_requests (idea_id, message)
values ('10000000-0000-0000-0000-000000000002', 'About idea two.');
rollback;

-- Another investor can contact a team someone else already contacted.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@alumnos.upm.es'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@gmail.com'),
  ('00000000-0000-0000-0000-00000000000c', 'carla@gmail.com');
insert into public.ideas (id, author_id, title, pitch, problem, solution, team_members)
values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
  'Idea', 'Pitch', 'Problem', 'Solution', 'Ana');
select tests.sign_in_as('00000000-0000-0000-0000-00000000000b', 'bob@gmail.com');
insert into public.contact_requests (idea_id, message)
values ('10000000-0000-0000-0000-000000000001', 'From Bob.');
select tests.sign_in_as('00000000-0000-0000-0000-00000000000c', 'carla@gmail.com');
insert into public.contact_requests (idea_id, message)
values ('10000000-0000-0000-0000-000000000001', 'From Carla.');
rollback;
