# LifeOS Website Design Direction

## Purpose

Give LifeOS a distinct, premium visual identity and a public homepage that explains the product before a visitor signs in. The visual idea is a person's life represented as one connected system: goals give direction, milestones show progress, tasks turn plans into action, and the assistant helps organize work while leaving consequential changes for the user to approve.

The project already has a Next.js App Router frontend, Geist fonts, Tailwind CSS, an authenticated application shell, and working task, goal, calendar, appointment, roadmap, and assistant routes. At present `/` redirects straight to `/dashboard`. The redesign should turn `/` into the public landing page while keeping those authenticated destinations and their existing backend behavior intact.

## Product and design principles

- Make the site feel like a thoughtful personal operating system, not a generic SaaS dashboard or an AI-generated collection of cards.
- Use a restrained dark palette, precise typography, generous space, and one coherent cinematic visual story.
- Keep product data screens readable and quick to use. Save the most elaborate 3D effects for the public homepage; use the shared tokens and simpler surfaces inside dense application pages.
- Make navigation and sign-in paths obvious. Every visible button must lead somewhere real.
- Describe only features the product actually supports. Chat can prepare task proposals and requires approval before a task is changed. Do not imply unattended task automation, third-party integrations, streak tracking, or other functionality until it exists.
- Preserve accessibility, responsive behavior, and reduced-motion preferences throughout.

## Public homepage and authentication entry

### Route behavior

- `/` becomes the public LifeOS homepage instead of redirecting to `/dashboard`.
- `Sign In` links to the existing `/login` page. `Get Started` or `Start Free` links to `/register`.
- When a visitor is already signed in, the primary call to action becomes `Open Dashboard` and links to `/dashboard`. The homepage can remain viewable.
- Keep existing sign-in and registration behavior. Successful authentication continues to use the current app flow.
- The marketing navigation uses real page anchors for `Overview`, `Features`, `How It Works`, and `AI Capabilities`. A compact product menu may link to existing protected routes, but unauthenticated visitors must be directed through login rather than shown a broken or empty page.

### Visual identity

| Token | Value / use |
|---|---|
| Space black | `#050608` page background |
| Deep background | `#0B0D12` secondary surface |
| Electric blue | `#246BFD` primary accent and active states |
| Bright blue | `#1E8BFF` primary CTA |
| Cyan | `#00D5FF` / `#4FD1FF` particle highlights |
| Violet | `#6B4DFF` to `#8A5CFF`, used sparingly for depth |
| Main text | `#FFFFFF` |
| Secondary text | cool white/gray, with contrast checked on every surface |
| Glass surface | `rgba(255,255,255,0.06)` with a subtle `rgba(255,255,255,0.12)` border and restrained blur |

Use the existing Geist family for clean product typography. Geist Mono can distinguish the wordmark, labels, or small technical details. Headlines are editorial and large (`clamp(48px, 7vw, 110px)` on desktop), with tight line height and short, readable copy. Use glow only to establish focus, depth, and hierarchy; avoid painting every card and button with neon.

### Cinematic hero sequence

Build a single pinned, scroll-driven hero with a fixed 3D canvas behind real HTML text and controls. Scrolling advances the visual story; a short intro may auto-play, but user input immediately takes control. Scene text changes with the visual and never overlaps its successor.

| Scene | Visual | Message and product meaning |
|---|---|---|
| 1. Potential | An orb assembles from scattered blue particles in a near-black, star-like space | Main statement: **“Your Life. One Operating System.”** Introduce LifeOS as the connected place for personal planning. |
| 2. Growth | The particles gather into a branching tree above subtle expanding floor rings | **“Grow Your Life, On Purpose.”** Goals, milestones, and roadmaps give longer plans direction. |
| 3. Execution | The tree becomes a restrained task constellation and winding path; small glass chips orbit the scene | **“Everything You Use, Connected.”** Show native LifeOS areas such as Tasks, Goals, Milestones, Calendar, Roadmap, and AI. Use third-party logos only after real integrations are built. |
| 4. Intelligence | A glowing wireframe cube and neural-like node structure form from particles | **“Intelligence With Purpose.”** Present Smart Tasks, Goal Tracking, Milestone Roadmap, and AI Assistant. State that chat suggests task actions for review and approval. |
| 5. Unified system | The forms converge into the orb, which becomes a calm final call to action | **“Start Operating Your Life Differently.”** Link to registration; signed-in users get an Open Dashboard action. |

The particle tree, task constellation, and cube can be procedural. Add animated connecting lines, a faint reflective floor, and concentric blue ripple rings beneath the centerpiece. The four feature cards enter near the intelligence scene and remain few in number. Labels and supporting copy stay as HTML for accessibility and search indexing.

The primary headline from the first prompt remains the homepage anchor. Other scene headlines from the second prompt become story beats rather than competing hero titles. This keeps the two visual briefs in one coherent narrative.

### Navigation and homepage sections

- Fixed, transparent, blurred navigation: LifeOS wordmark; Overview, Features, How It Works, AI Capabilities; Sign In; Get Started.
- Center the product visual with room for text on the lower-left or left side. Keep supporting text and floating pills sparse.
- After the cinematic sequence, use a short dark-glass `How It Works` section: Capture → Plan → Review and Act.
- The AI showcase may use a clearly illustrative sample conversation, such as planning a week around a goal. Label sample output and do not present a fake write as a completed task.
- Finish with the orb motif, final CTA, and a small footer with real links.
- Show a thin scene/progress indicator and a subtle scroll cue. Do not add a custom cursor on touch devices.

## Shared design system for the authenticated product

Extract shared color, typography, spacing, surface, border, focus, and button tokens into CSS variables in one place (currently `src/app/globals.css`). Use those tokens on the homepage first, then apply them consistently to the app shell, auth pages, and product views.

### Application shell

- Restyle the existing sidebar, signed-in header, active navigation, unread badge, mobile navigation, and logout control in the dark visual language.
- Preserve all current destinations: Dashboard, Tasks, Goals, Calendar, Appointments, Notifications, AI Assistant, Categories, and Settings.
- Keep the sidebar and mobile navigation legible and easy to scan. Use a clear active state and visible keyboard focus.
- Retain the skip-to-content link, user identity, responsive layout, authentication guard, and unread-notification behavior.

### Product pages and components

- Use charcoal surfaces, subdued separators, white headings, cool-gray supporting text, and blue for primary actions and selected states.
- Apply glass styling to navigation, lightweight summaries, and overlays. Use solid, higher-contrast surfaces for forms, dense lists, task details, calendar grids, and assistant messages where readability matters.
- Keep status and priority differences clear with text and icon/shape cues as well as color.
- Preserve all existing task, recurrence, goal, milestone, calendar, appointment, roadmap, notification, category, settings, and assistant workflows. This is a visual redesign; route and data behavior remain the same.
- Preserve approval language and proposal buttons in assistant chat. A visual `AI Autopilot` label must not suggest that chat changes domain data without user approval.

## Motion and 3D behavior

- Use smooth, intentional easing. Text reveals by line or word with a small upward movement and blur-to-sharp transition; scene text exits before the next headline enters.
- Morph particles between shapes with a brief swirl/dispersal/re-form transition of approximately 1.4 seconds. Use slow rotation, gentle shimmer, subtle parallax, and restrained cursor response.
- Let feature cards rise in with a short stagger; let chips drift slowly at distinct depths. Avoid bouncing, random motion, or multiple competing effects.
- Target 40k–100k GPU particles on capable desktop hardware and 15k–30k on mobile, then scale down further when device performance requires it. Cap pixel ratio at 2.
- Pause rendering when the tab is hidden or the scene is outside the viewport. Lazy-load the WebGL experience; show a static gradient/poster while it loads and if WebGL is unavailable.
- Under `prefers-reduced-motion`, skip autoplay and morphing, show static scene artwork, and use simple fades. Motion must not be required to understand the content or access links.

## Implementation direction

Keep the current Next.js App Router, React, and Tailwind setup. For the scene, prefer React Three Fiber/Three.js for GPU particle rendering and GSAP with ScrollTrigger for the pinned scroll sequence. Add only the packages needed for that implementation; do not also install Motion, Lenis, shader, or post-processing packages unless the built scene demonstrates a need. Start with Three.js points and a restrained shader; add bloom or chromatic effects only if they improve the result without harming readability or performance.

Keep scene content and copy in a small configuration module so scene order, headlines, descriptions, and particle colors can be changed without editing the rendering engine. Keep the canvas in a dynamically loaded client component and the page copy, navigation, CTA, and footer in semantic React/HTML components.

Likely implementation areas:

- `src/app/page.tsx`: public homepage route.
- `src/app/globals.css`: shared LifeOS design tokens and global base styles.
- New homepage components under `src/components/marketing/`: navigation, story text, scene canvas, feature cards, CTA, footer.
- `src/components/app-shell.tsx` and existing page components: gradual shared-token adoption after the public homepage is established.
- Existing `/login` and `/register` routes: matching visual treatment while preserving their current behavior.

Do not delete, rename, or replace protected routes, backend integrations, authentication, or domain components to achieve the visual redesign.

## Accessibility, responsiveness, and quality bar

- Desktop: cinematic wide composition with generous negative space and full visual sequence.
- Tablet: fewer particles, closer text/visual grouping, and simplified chips/cards.
- Mobile: reduce particles, remove custom cursor/parallax, keep headlines readable, and stack feature cards or use a small horizontal scroller with accessible controls.
- Keep all navigation, actions, cards, and scene progress controls keyboard reachable with visible focus. Maintain AA text contrast. Use real buttons and links with descriptive names.
- Provide static content when WebGL is unsupported or reduced motion is preferred. Ensure the page still communicates the product with JavaScript or WebGL effects unavailable.
- Check route links, signed-in versus signed-out CTA behavior, responsive layouts, keyboard flow, reduced-motion behavior, and production rendering. Aim for Lighthouse performance 80+ on desktop without treating the score as more important than content accessibility.

## Completion criteria

1. `/` presents the public LifeOS experience and no longer automatically redirects every visitor to the dashboard.
2. Sign In and Get Started lead to the existing login and registration flows; signed-in visitors can open the dashboard.
3. The cinematic scene sequence communicates goals, milestones, tasks, roadmaps, and the assistant as parts of one system.
4. All displayed features and integration labels reflect real LifeOS capabilities; illustrative AI examples are identified as examples.
5. Existing authenticated routes and domain behavior remain intact, and shared tokens are reusable across the product.
6. The experience has working static/reduced-motion fallbacks, keyboard access, responsive layouts, and no decorative effect that blocks the product.

## Updating the scene

Store scenes as ordered entries containing an ID, particle-shape key, eyebrow, heading, supporting copy, and optional cards/chips. To change the story, reorder or edit these entries. Keep the particle palette in the shared tokens/configuration so blue, cyan, and violet balance can be tuned centrally. Marketing copy can evolve independently from task and goal data behavior.
