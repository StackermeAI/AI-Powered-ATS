# AI Powered ATS Frontend Design

## 1. Product Direction

AI Powered ATS is a recruiter operating workspace for managing jobs, candidates, applications, resume intelligence, AI scoring, interviews, notes, notifications, and hiring analytics. The frontend should feel like a calm, high-trust operations tool: dense enough for daily recruiter work, clear enough for fast decisions, and polished enough for hiring teams to trust the data.

The interface is not a marketing site. The main screen should be the usable recruiting workspace. Public job pages should be clear and candidate-friendly, but the protected dashboard is the product center.

## 2. Design Principles

1. Prioritize recruiter decisions.
   Every page should answer what needs attention, what changed, and what action is available next.

2. Keep AI explainable.
   Scores must be paired with summaries, strengths, gaps, matched skills, missing skills, and source context. Avoid showing a bare number without recruiter-readable reasoning.

3. Make workflow state obvious.
   Jobs, applications, resume parsing, upload progress, notifications, notes, and activity logs need visible loading, empty, error, pending, success, and locked states.

4. Reduce context switching.
   Candidate, application, job, activity, and comments should cross-link so recruiters can move through the hiring story without losing place.

5. Stay professional and quiet.
   Use restrained color, readable typography, compact controls, predictable spacing, and consistent hierarchy.

## 3. Primary Users

### Recruiter

Recruiters manage day-to-day pipeline movement. They need fast access to open roles, candidates, application status, AI summaries, notes, and team activity.

Key needs:

- See pipeline health at a glance.
- Move applications through stages.
- Compare AI signals with recruiter ratings.
- Review candidates by job or across all jobs.
- Capture notes and private team comments.
- Respond to new applications and stage changes.

### Recruiting Manager

Managers monitor funnel performance, recruiter velocity, and outcomes.

Key needs:

- See job and application volume.
- Understand interview, offer, hired, and rejected conversion.
- Review late-stage candidates and bottlenecks.
- Use analytics for planning and follow-up.

### Candidate

Candidates use the public career pages and application form.

Key needs:

- Browse published roles.
- Understand role details.
- Submit basic profile information.
- Upload a resume with clear validation and progress feedback.
- Receive confirmation after applying.

## 4. Information Architecture

### Public Routes

- `/`
  Entry point. Should route users toward login or public jobs depending on the product intent.

- `/jobs`
  Public list of published jobs with role cards, basic metadata, and apply links.

- `/jobs/[jobId]`
  Public job detail page with role description, department, location, employment type, and apply call to action.

- `/jobs/[jobId]/apply`
  Public application form with candidate details, resume upload, upload progress, validation, and confirmation.

- `/login`
  Protected workspace login.

- `/register`
  Organization and user registration.

### Protected Dashboard Routes

- `/dashboard`
  Executive recruiter overview with metrics, current focus, funnel summary, quality signals, and cache state.

- `/dashboard/jobs`
  Job workspace for searching, filtering, creating, publishing, editing, and reviewing roles.

- `/dashboard/jobs/new`
  Create role form.

- `/dashboard/jobs/[jobId]`
  Job detail page with pipeline summary, linked candidates, applications, metadata, and activity.

- `/dashboard/jobs/[jobId]/edit`
  Edit role form.

- `/dashboard/candidates`
  Candidate desk with search, filters, candidate cards, and profile entry points.

- `/dashboard/candidates/[candidateId]`
  Candidate profile with contact details, resume library, parsed resume data, linked applications, AI summary, notes, and activity.

- `/dashboard/applications`
  Application workspace with pipeline board, ranking view, filters, drag-and-drop stage movement, score cards, and candidate/job links.

- `/dashboard/applications/[applicationId]`
  Application detail page with candidate story, stage history, AI score breakdown, recruiter review, notes, and activity.

- `/dashboard/interviews`
  Interview coordination surface for upcoming interviews, schedule pressure, and loop follow-through.

- `/dashboard/analytics`
  Hiring analytics for funnel health, conversion, velocity, quality, and recruiter/team signals.

## 5. App Shell

### Protected Shell

The dashboard uses a persistent two-column layout:

- Left sidebar for product identity, user/org context, primary navigation, workspace status, and sign out.
- Main area for page header, notifications, role/org chips, and page content.

Desktop layout:

- Sidebar width: 300px.
- Page padding: 20px.
- Main content gap: 20px to 22px.
- Sidebar is sticky with full viewport height.

Tablet and mobile:

- Sidebar becomes a top stacked block.
- Navigation becomes a responsive grid.
- Content becomes single column.

### Navigation

Primary nav items:

- Overview
- Jobs
- Candidates
- Applications
- Interviews
- Reports

Each nav item should include:

- Icon or compact mark.
- Title.
- Short description.
- Active state for the current route.

Future improvement:

- Replace letter icons with a consistent icon set such as lucide-react.
- Add keyboard-visible focus states to all nav links.

### Header

Each protected page should display:

- Page title.
- One-sentence description.
- Notifications trigger with unread count.
- Role chip.
- Organization chip.

Notification panel should include:

- Unread count.
- Mark all read action.
- Loading state.
- Empty state.
- Error state.
- Notification cards with type, title, body, actor, time, and destination link.

## 6. Visual System

### Current Design Tokens

The current frontend uses warm neutral surfaces, deep green navigation, orange accents, and soft glass-like panels.

Core tokens:

```css
:root {
  --bg: #f3efe7;
  --surface: rgba(255, 250, 243, 0.9);
  --surface-strong: rgba(255, 252, 247, 0.96);
  --surface-soft: rgba(255, 255, 255, 0.62);
  --surface-dark: #163127;
  --text: #14261d;
  --text-muted: #5b675f;
  --text-soft: #738078;
  --line: rgba(20, 38, 29, 0.12);
  --line-strong: rgba(20, 38, 29, 0.18);
  --accent: #d66b2d;
  --accent-strong: #bd5520;
  --accent-soft: rgba(214, 107, 45, 0.14);
  --success-soft: rgba(58, 125, 92, 0.14);
}
```

Recommended refinement:

- Keep the deep green and warm orange as brand anchors.
- Reduce heavy decorative gradients on high-density dashboard pages.
- Use more neutral white/off-white panels for data-heavy views.
- Reserve large warm gradient moments for auth and public jobs.
- Add semantic tokens for danger, warning, info, success, and focus.

### Color Roles

- Background: warm off-white for full app canvas.
- Primary surface: near-white cards and panels.
- Sidebar: deep green.
- Primary action: orange.
- Secondary action: white or transparent surface with border.
- Success: green soft background with dark green text.
- Warning: amber/orange soft background.
- Danger: muted red/brown soft background.
- Text primary: very dark green.
- Text secondary: gray-green.

### Typography

Current fonts:

- Display: Space Grotesk.
- Body: IBM Plex Sans.

Recommended hierarchy:

- Page title: 32px to 44px, display font, compact line height.
- Section heading: 22px to 28px, display font.
- Card title: 16px to 20px, semibold.
- Body: 15px to 16px.
- Metadata: 13px to 14px.
- Badge text: 11px to 12px, uppercase where useful.

Avoid negative letter spacing on small text. Use tight display type only for major headings.

### Spacing

Current spacing tokens:

- `--space-1`: 10px.
- `--space-2`: 14px.
- `--space-3`: 18px.
- `--space-4`: 24px.

Recommended layout rhythm:

- Page gaps: 18px to 24px.
- Card padding: 20px to 28px depending on density.
- Form field gap: 8px label to input, 16px between fields.
- Toolbar gap: 12px to 18px.
- Table/list item padding: 14px to 20px.

### Shape and Elevation

Current app uses large rounded cards, often 22px to 30px.

Recommended refinement:

- App shell/sidebar: 24px to 30px radius is acceptable.
- Repeated cards: 12px to 16px radius.
- Inputs/buttons: 10px to 14px radius.
- Pills: 999px radius.
- Modals/panels: 18px to 24px radius.

Use shadows sparingly. Recruiter dashboards should prefer border, background, and hierarchy over heavy elevation.

## 7. Component System

### Buttons

Button variants:

- Primary: main action, orange fill.
- Secondary: bordered neutral.
- Tertiary: text or subtle surface.
- Danger: destructive action, muted red.
- Icon: compact square button with tooltip where icon meaning is not obvious.

Required states:

- Default.
- Hover.
- Active.
- Focus visible.
- Disabled.
- Loading.

Usage:

- One primary action per section when possible.
- Secondary actions for navigation, cancel, preview, download, and back links.
- Use native buttons for in-page actions and links for navigation.

### Forms

Form components:

- Text input.
- Email input.
- Select.
- Textarea.
- File upload.
- Search input.
- Date range select.
- Stage select.

Form behavior:

- Labels are always visible.
- Validation messages appear near the relevant field or form action area.
- Required fields should be clear through copy or validation.
- Long textareas should support resizing where helpful.
- Submission buttons show pending state.

### Cards

Card types:

- Metric card.
- Section card.
- Timeline card.
- Job card.
- Candidate card.
- Application card.
- AI insight card.
- Notification card.
- Resume library item.
- Empty state card.

Rules:

- Use cards for repeated items and framed task panels.
- Avoid nesting full cards inside full cards.
- Use subtle inner panels for score grids and insight groups.
- Keep card actions in predictable footer areas.

### Badges and Pills

Badge types:

- Section badge.
- Metric trend.
- Job status.
- Application status.
- Activity type.
- Note visibility.
- Score recommendation.

Status colors:

- Draft: warm orange.
- Published: green.
- Closed: neutral.
- Applied: neutral.
- Screening: orange.
- Interview: green.
- Offer: green.
- Hired: strong green.
- Rejected: red/brown.

### Data State Card

Use for:

- Loading failure.
- Empty page.
- Missing resource.
- Retryable API state.
- Protected-page access issue.

Each state should include:

- Clear title.
- Short explanation.
- One primary recovery action when possible.

### Skeletons

Skeletons should be used for:

- Dashboard page load.
- Lists with pending data.
- Detail pages where layout is known.

Rules:

- Match the approximate shape of final content.
- Avoid replacing everything with one generic shimmer block.
- Do not show skeletons after a hard error if retry action is needed.

## 8. Page Designs

### Auth Pages

Purpose:

- Authenticate recruiters and register organizations.

Layout:

- Split screen on desktop.
- Brand/positioning panel on the left.
- Login/register card on the right.
- Single-column stacked layout on mobile.

Content:

- Product name.
- Short trust-building copy.
- Form card with email/password fields.
- Link between login and register.
- Error state and submit pending state.

Design notes:

- Auth can use the strongest brand treatment.
- Keep form simple and fast.
- Avoid long product explanations.

### Dashboard Overview

Purpose:

- Give recruiters and managers a quick operating view.

Sections:

- Hero summary with live metrics status and high-signal bullets.
- Metric grid for jobs, candidates, applications, decisions.
- Current Focus list.
- Recruiter Radar timeline.

Required states:

- Loading skeleton.
- Full error with retry.
- Partial error with last successful snapshot.
- Empty metrics state.

Design notes:

- Metrics need short supporting explanations.
- Use clear labels such as "Published jobs", "Interview rate", and "Average time to screen".

### Jobs Workspace

Purpose:

- Create, find, publish, edit, and review roles.

Sections:

- Page hero with role management actions.
- Metric cards for total jobs, published jobs, draft jobs, closed jobs.
- Toolbar with search and filters.
- Job list cards.

Job card should show:

- Title.
- Department.
- Location.
- Employment type.
- Status.
- Created/updated context.
- Application count or pipeline signal when available.
- Actions: view, edit, publish/close where supported.

### Job Create/Edit

Purpose:

- Create and refine role descriptions.

Fields:

- Job title.
- Department.
- Location.
- Employment type.
- Description.

Behavior:

- Validate title and description.
- Show helper text about strong job descriptions.
- Submit pending state.
- Cancel link.

Future improvement:

- Add AI-assisted job description parsing preview.
- Add structured fields for responsibilities, requirements, benefits, and salary range.

### Job Detail

Purpose:

- Show role context and related hiring progress.

Sections:

- Hero with title, status, and actions.
- Overview metrics.
- Description.
- Pipeline summary.
- Linked candidates/applications.
- Notes and activity where relevant.

Design notes:

- Make public job link easy to find for published roles.
- Show closed/draft/published state prominently.

### Candidates Workspace

Purpose:

- Search and review candidate profiles.

Sections:

- Hero with candidate desk summary.
- Metrics for total candidates, resume coverage, recent updates, active applications.
- Toolbar with search and filters.
- Candidate cards.

Candidate card should show:

- Name.
- Headline.
- Email and phone where available.
- Resume presence.
- Linked application count.
- Last updated.
- Actions: view profile, email, review applications.

### Candidate Detail

Purpose:

- Provide a complete candidate record.

Sections:

- Hero with candidate name, headline, email action, and navigation actions.
- Metric cards for applications, resume versions, hybrid score, recruiter rating.
- Full profile card.
- Profile activity timeline.
- Resume section with current file, summary, parsed skills, experience, and resume library.
- AI summary with strengths, gaps, matched skills, and missing skills.
- Application history.
- Activity log.
- Notes panel.

Design notes:

- Keep resume and AI data separate but adjacent.
- Always show when AI data is unavailable or pending.
- Make recruiter notes visually distinct from AI summaries.

### Applications Workspace

Purpose:

- Run application stage movement and candidate ranking.

Views:

- Pipeline board.
- Candidate ranking view.

Filters:

- Search.
- Date range.
- Stage.
- Job.
- Display mode.
- Sort or ranking mode.

Pipeline board:

- Columns for application stages.
- Cards can be dragged between valid stages.
- Each card includes candidate, job, email, source, status, recruiter rating, AI score, hybrid score, summary, recommendation, last update, stage select, move action, and details link.
- Terminal states are locked.

Ranking view:

- Top candidate feature.
- Ranked candidate cards.
- Score breakdown.
- Strengths and gaps.
- Links to candidate and application details.

Design notes:

- Drag-and-drop must not be the only way to move stages. The existing stage picker is important for accessibility.
- Show invalid/locked transitions clearly.

### Application Detail

Purpose:

- Explain one application in full.

Sections:

- Candidate and job context.
- Current stage and stage update control.
- Score breakdown.
- AI recommendation summary.
- Strengths and gaps.
- Matched and missing skills.
- Recruiter rating and evaluation notes.
- Interview kit if generated.
- Status history.
- Activity log.
- Notes panel.

Design notes:

- This is the trust page for AI. Always show why a recommendation exists.
- Manual recruiter evaluation should be editable and visible near AI scoring.

### Interviews

Purpose:

- Coordinate upcoming interviews and follow-up.

Recommended sections:

- Upcoming interviews in next 7 days.
- Interviews needing feedback.
- Candidate loops by status.
- Late-stage application reminders.

Card should show:

- Candidate.
- Job.
- Interview stage.
- Date/time.
- Interviewers.
- Feedback status.
- Actions: view application, open candidate, mark follow-up.

### Analytics

Purpose:

- Summarize recruiting performance and funnel health.

Recommended sections:

- Funnel conversion.
- Time to screen.
- Time in stage.
- Offer acceptance.
- Source quality.
- AI score distribution.
- Recruiter rating distribution.
- Job-level performance table.

Design notes:

- Use charts only when they clarify comparison.
- Keep raw numbers and definitions near charts.
- Provide empty states when data volume is too low.

### Public Jobs List

Purpose:

- Let candidates browse published roles.

Sections:

- Public hero with company/recruiting context.
- Stats such as open roles, teams, locations.
- Job list.

Job card should show:

- Role title.
- Department.
- Location.
- Employment type.
- Short description or summary.
- Actions: view details, apply.

### Public Job Detail

Purpose:

- Help candidates decide whether to apply.

Sections:

- Role title and metadata.
- Full description.
- Role snapshot.
- Apply action.

Design notes:

- Candidate-facing pages should be less dense than recruiter pages.
- Keep application action visible on mobile.

### Public Apply

Purpose:

- Submit candidate profile and optional resume.

Fields:

- Full name.
- Email.
- Phone.
- Professional headline.
- Resume upload.

States:

- Job loading.
- Job unavailable.
- Resume rules loading or unavailable.
- File validation error.
- Upload progress.
- Submitted successfully.
- Submitted but resume upload failed.
- Submission error.

Design notes:

- Resume upload feedback must be specific: accepted formats, file size, progress, secure upload status, and final result.

## 9. Interaction Design

### Search and Filtering

Search should be immediate on client-side collections when data is already loaded. Filtering controls should preserve context where possible, especially job filters on the applications page.

Recommended behavior:

- Search input first in toolbar.
- Date range and status filters next.
- Job and display controls after primary filters.
- Clear filter action when a scoped job view is active.

### Stage Movement

Supported movement methods:

- Drag application card to a valid stage column.
- Select a stage from the card dropdown and click Move.
- On detail page, update current stage from a dedicated control.

Rules:

- Terminal states are locked.
- Invalid transitions are disabled.
- Busy cards show pending state.
- Errors should restore the previous state and show a clear message.

### Notes

Notes should support:

- Public/team-visible comments.
- Internal/private comments.
- Replies.
- Created by and timestamp.
- Visibility badge.

Notes should appear on:

- Candidate detail.
- Application detail.
- Job detail if relevant.

### Activity Logs

Activity should show:

- Action type.
- Actor.
- Target.
- Timestamp.
- Summary.
- Related entity link where available.

Activity is useful for trust and auditability, especially around stage changes, notes, uploads, scoring, and status updates.

### Notifications

Notifications should be brief and actionable.

Notification examples:

- New application received.
- Resume parsed.
- AI score generated.
- Application moved stage.
- Note added.
- Interview kit generated.

## 10. AI UX

### Score Presentation

AI scores should be shown with:

- Main score.
- Semantic score.
- Hybrid score.
- Recommendation label.
- Strengths.
- Gaps.
- Matched skills.
- Missing skills.
- Recruiter-facing summary.

Avoid:

- Presenting AI as final hiring authority.
- Hiding missing data.
- Using unexplained rankings.

Recommended copy:

- "AI score"
- "Semantic match"
- "Hybrid score"
- "Recommendation"
- "Strengths"
- "Gaps"
- "Matched skills"
- "Missing skills"

### Pending AI States

Use explicit copy:

- "AI summary is still being generated."
- "Resume parsing is pending."
- "Scoring will appear once resume and job data are available."
- "No major risk callouts are stored yet."

### Human Review

Recruiter ratings and notes should sit near AI results so users can compare machine-generated signals with human judgment.

## 11. Responsive Design

### Breakpoints

Current breakpoints:

- `1100px`: dashboard, grids, and split layouts collapse to one column.
- `720px`: compact mobile layout with stacked actions and full-width buttons.

Recommended behavior:

- Desktop: two-column app shell, multi-column grids.
- Tablet: sidebar becomes top panel, grids become one or two columns.
- Mobile: all content stacks, actions become full-width, pipeline board scrolls horizontally.

### Mobile Requirements

- No text overlap.
- Buttons are at least 44px tall.
- Form fields are full-width.
- Pipeline columns use horizontal scroll with clear column width.
- Notification panel fits within viewport.
- Hero headings use mobile-friendly line height.
- Long names, emails, and job titles wrap safely.

## 12. Accessibility Requirements

Required:

- Semantic page landmarks: `main`, `nav`, `header`, `section`, `article`.
- Labels for all form fields.
- `aria-label` for navigation and pipeline board.
- `aria-expanded` for notification panel trigger.
- Keyboard focus visible on all interactive elements.
- Sufficient color contrast for text and badges.
- Disabled controls have clear visual state.
- Drag-and-drop alternatives through selects/buttons.
- Error messages are readable and close to the affected action.

Recommended improvements:

- Add `aria-live` regions for notifications, upload progress, and form submission results.
- Add keyboard support guidance for pipeline movement.
- Add tooltips or accessible labels for future icon-only controls.
- Ensure focus returns to meaningful locations after modal/panel actions.

## 13. Content Style

Tone:

- Clear.
- Calm.
- Operational.
- Specific.
- Human.

Use:

- "Applications Pipeline"
- "Candidate Desk"
- "Jobs Workspace"
- "Recruiter Dashboard"
- "Hiring Analytics"
- "AI review"
- "Recruiter evaluation"

Avoid:

- Vague labels such as "Stuff", "Data", or "Overview 2".
- Overstating AI certainty.
- Long explanatory copy inside high-density dashboard cards.

Empty states should say:

- What is missing.
- Why it might be missing.
- What the user can do next.

## 14. Frontend Architecture

### Framework

The frontend is built with:

- Next.js app router.
- React client components for interactive data views.
- Global CSS in `apps/web/app/globals.css`.
- Shared hooks in `apps/web/hooks`.
- API helpers in `apps/web/lib`.
- Components grouped by domain under `apps/web/components`.

### Current Structure

```text
apps/web/
  app/
    (auth)/
    dashboard/
    jobs/
    globals.css
    layout.tsx
    page.tsx
  components/
    activity/
    applications/
    candidates/
    dashboard/
    jobs/
    notes/
    shared/
  hooks/
  lib/
```

### Component Guidelines

- Keep domain-specific page components in their domain folder.
- Keep reusable primitives in `components/shared`.
- Keep API formatting and data helpers in `lib`.
- Keep data fetching and mutation state in hooks.
- Prefer typed props and existing domain types.
- Avoid duplicating formatters across components.

### CSS Guidelines

Current CSS is global and class-based. Continue using existing naming until a design system migration is planned.

Recommended cleanup path:

1. Extract tokens into a clearly marked token section.
2. Group CSS by shell, shared components, domain pages, and responsive rules.
3. Normalize card, button, field, badge, and grid patterns.
4. Reduce one-off classes when a shared class can describe the same behavior.
5. Add focus-visible states globally.

## 15. Loading, Error, and Empty States

### Loading

Use skeletons for full-page known layouts. Use inline loading cards for smaller panels.

Examples:

- Dashboard metrics loading.
- Candidate profile loading.
- Applications list loading.
- Public apply context loading.

### Error

Error states should include:

- Short title.
- Specific message.
- Retry action when possible.
- Navigation action when the resource is unavailable.

Examples:

- "Dashboard metrics are unavailable."
- "Candidate not found."
- "Application unavailable."
- "Notifications unavailable."

### Empty

Empty states should be useful.

Examples:

- No applications match filters.
- No candidates yet.
- No resume attached.
- No notifications yet.
- AI summaries will appear after scoring.

## 16. Security and Privacy UX

Recruiting data is sensitive. The frontend should make privacy boundaries visible.

Required:

- Protected dashboard pages must require authentication.
- Internal notes should be clearly marked.
- Public application pages should not expose recruiter-only data.
- Resume preview/download links should be displayed only when allowed.
- Signed upload status should communicate secure upload without exposing implementation details.

Recommended:

- Add confirmation before destructive actions.
- Show audit trail for stage movement and notes.
- Avoid exposing raw internal IDs unless needed for troubleshooting.

## 17. Performance Requirements

Frontend should feel immediate for daily recruiter workflows.

Recommended:

- Keep filtering client-side for loaded lists.
- Avoid expensive sorting on every render without memoization.
- Use memoized derived collections for applications, rankings, and candidate summaries.
- Keep large detail pages broken into sections.
- Avoid unnecessary refetches after small mutations when optimistic updates are safe.
- Use skeletons for first load and inline pending states for mutations.

## 18. Implementation Roadmap

### Phase 1: Stabilize Current UI

- Add focus-visible styles for links, buttons, inputs, selects, and textareas.
- Normalize button heights, border radii, and disabled states.
- Replace letter nav icons with a consistent icon library.
- Add responsive safety for long emails, names, job titles, and status labels.
- Review all empty and error states for actionability.

### Phase 2: Strengthen Recruiter Workflows

- Improve applications pipeline keyboard accessibility.
- Add clearer stage transition feedback.
- Add richer job detail and candidate detail cross-links.
- Add visible AI pending states across all scoring surfaces.
- Add notes/activity to job detail if not already present.

### Phase 3: Analytics and Reporting

- Add funnel visualization.
- Add time-in-stage metrics.
- Add source quality breakdown.
- Add AI score and recruiter rating distribution.
- Add job-level performance comparison.

### Phase 4: Design System Extraction

- Create shared button, field, badge, card, toolbar, and data-state components.
- Move repeated class patterns into reusable components.
- Create a token reference and component examples.
- Add visual regression checks for dashboard, applications, candidate detail, and public apply.

## 19. Acceptance Criteria

The frontend design is complete when:

- Recruiters can navigate every protected section from the shell.
- Public candidates can browse jobs and submit applications.
- Every async page has loading, empty, and error states.
- Application stage movement works by drag-and-drop and select/button.
- AI results are explainable with summaries and supporting signals.
- Notes and activity provide audit context.
- Mobile layouts do not overlap or hide critical controls.
- Forms validate and communicate submission state.
- The visual system feels consistent across auth, public, and dashboard surfaces.
- Accessibility basics are present for forms, navigation, focus, and non-pointer interactions.

