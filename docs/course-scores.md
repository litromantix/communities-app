# Course spaces and named exam scores

## Setup

Run `supabase/migrations/0015_course_scores.sql` once in Supabase SQL Editor after
`0014_web_push.sql`. Do not rerun an already applied migration. Deploy the matching
application changes. No new environment variables or external services are needed.
The database migration must be applied before using the new course pages.

## Student flow

1. Sign in and choose **Courses**. Search by course code or open **My courses**.
2. Create a missing space using its course code/title, semester, calendar year,
   and optional section. `cs101` and `CS 101` normalize to the same code. The
   creator automatically joins; matching course/semester/section duplicates are
   rejected. Blank section means **All sections**, a separate space from Section 1.
3. Join the appropriate space. Joining alone does not publish a score.
4. Any current member can add an exam, such as **Midterm 1**, with its maximum
   possible score. Check existing exams first. Exam names and maxima are immutable
   to prevent existing scores being reinterpreted; agree on the correct scale.
5. Choose an exam, enter your own score, and explicitly confirm sharing with your
   profile name. The scoreboard shows classmates' named scores, a submission count,
   and an average of the scores actually shared, not the official class average.
6. Update or remove your score at any time while enrolled. Leaving a space removes
   all your scores there and access to its exams/scoreboards. Rejoining does not
   restore removed scores. Course and exam definitions remain for classmates.

## Visibility and boundaries

- Course metadata is discoverable only by signed-in users at the same university.
- Scores and exams require course-space membership, independent of communities.
- Anyone at that university can join. The app does not verify actual course
  enrollment, exam results, teaching staff approval, or an official course catalog.
- Named sharing is voluntary. The UI explains who can see a score before sharing,
  and a confirmation is required. Do not submit someone else's grade or pressure
  them to share. Already seen/copied information cannot be recalled by deleting it.
- Each exam/student has one score. Only that student can write or withdraw it.
  Course creators and platform admins have no special score-editing permission.
- Scores may be zero and support up to two decimal places. Exam maxima must be
  positive, no more than 10,000 points, with at most two decimals. A score cannot
  exceed its exam's fixed maximum.
- Direct client writes to scores, exams, and course definitions are revoked.
  Authorized SQL functions derive identity from Auth and check current membership.
  Score reads use RLS. Foreign keys remove scores when a membership is deleted.
- Lists show up to 60 matching course spaces, 100 exams per course, and 50 named
  score rows per page with a stable student-ID cursor. Course-code search and the
  My courses filter narrow the directory. There is no grade ranking or transcript.
- This release does not add grade push notifications, final letter grades, GPA,
  exam uploads, general course chat, or community-admin powers over course scores.

## Verification

Run `npm test`, `npm run lint`, and `npm run build`. Course database tests apply
all migrations in isolated PostgreSQL, exercising same-university membership,
anonymous/nonmember denial, named-score reads, consent, own-score editing,
invalid scales, semester/section separation, duplicate prevention, and cleanup.
Server-action tests check validation, forged identity input, safe failures,
confirmation, and zero-score handling. Browser tests check course-route login
protection on desktop and mobile.

After applying the migration, test with two real accounts:

1. Create a course space and exam (maximum 100). Share 75.5 with confirmation.
2. Before the other student joins, verify exams and scores are hidden. Join and
   check the first student's name and 75.5 appear; their email is not displayed.
3. Share 84.5 from the second account. Check two submissions and average 80.
4. Edit the first score, try an out-of-range score, and verify ordinary members
   cannot edit classmates' scores. Test a score of zero and withdrawing it.
5. Leave from one account. Check its scores disappear and exam access is removed.
   Rejoin and verify the previous score does not reappear.
6. Check the forms and scoreboard on a phone. Automated checks do not create
   real production course data or replace this signed-in browser verification.
