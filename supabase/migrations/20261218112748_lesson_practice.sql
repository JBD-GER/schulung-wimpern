-- A successful practice belongs to the same course version as the video.
-- Leave all existing passes, legacy markers and certificates untouched.
begin;

alter table public.lesson_progress
  add column practice_completed_at timestamptz;
comment on column public.lesson_progress.practice_completed_at is
  'First server-validated exercise completion in this course version. Answers are not retained.';

-- record_video_progress reuses the same row when a new course version starts.
create function public.reset_practice_on_video_change()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  new.practice_completed_at := null;
  return new;
end;
$$;
create trigger reset_practice_on_video_change
  before update of course_version, video_completed on public.lesson_progress
  for each row when (
    old.course_version is distinct from new.course_version or not new.video_completed
  ) execute function public.reset_practice_on_video_change();

-- Called by the server only after validating the submitted answers. Serialize
-- against quiz submissions and refunds with their existing course/user lock.
create function public.record_lesson_practice(
  learner_id uuid,
  target_lesson_id uuid,
  target_slug text
)
returns boolean language plpgsql security invoker set search_path = ''
as $$
declare
  target_course_id uuid;
  current_version text;
  receipt timestamptz;
begin
  select course.id, course.version into target_course_id, current_version
  from public.lessons lesson
  join public.courses course on course.id = lesson.course_id
  where lesson.id = target_lesson_id and lesson.slug = target_slug
    and lesson.status = 'published'
  for share of course, lesson;
  if not found then return false; end if;

  perform pg_advisory_xact_lock(
    hashtextextended(learner_id::text || ':' || target_course_id::text, 0)
  );
  perform 1 from public.enrollments enrollment
    where enrollment.user_id = learner_id
      and enrollment.course_id = target_course_id
      and enrollment.status = 'active'
      and enrollment.completed_course_version is null
    for update;
  if not found
     or not public.lesson_is_unlocked(learner_id, target_lesson_id)
     or exists (select 1 from public.user_roles where user_id = learner_id and role = 'admin')
     or exists (
       select 1 from public.course_completion_snapshots
       where user_id = learner_id and course_id = target_course_id
     ) then
    raise exception 'Practice is read-only' using errcode = '42501';
  end if;

  select progress.practice_completed_at into receipt
  from public.lesson_progress progress
  where progress.user_id = learner_id and progress.lesson_id = target_lesson_id
    and progress.course_version = current_version and progress.video_completed
  for update;
  if not found then return false; end if;
  if receipt is null then
    update public.lesson_progress set practice_completed_at = now()
    where user_id = learner_id and lesson_id = target_lesson_id;
  end if;
  return true;
end;
$$;

-- Recheck inside submit_quiz_attempt's transaction, including attempts that
-- were already open when the feature shipped. Saved submissions are replayable.
create function public.require_lesson_practice()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.lesson_progress progress
    where progress.user_id = new.user_id and progress.lesson_id = new.lesson_id
      and progress.course_version = new.course_version and progress.video_completed
      and (progress.practice_completed_at is not null or progress.quiz_passed or progress.legacy_completed)
  ) then
    raise exception 'Practice required' using errcode = 'PRA01';
  end if;
  return new;
end;
$$;
create trigger require_lesson_practice
  before insert or update of submitted_at on public.quiz_attempts
  for each row execute function public.require_lesson_practice();

revoke all on function public.record_lesson_practice(uuid, uuid, text),
  public.require_lesson_practice(), public.reset_practice_on_video_change()
  from public, anon, authenticated;
grant execute on function public.record_lesson_practice(uuid, uuid, text) to service_role;
commit;
