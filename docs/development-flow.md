# How this app was built: from chat to deployment

This is a summary of the single working session, on 24 December 2026, in which the
30-Day Workout Progress Tracker went from an idea to a deployed app with an iPhone
widget. Everything was done by chatting with Claude Code in a cloud session; the
only hands-on steps were creating the GitHub repository, deploying in Coolify, and
pasting the widget script into Scriptable on the phone.

## At a glance

| Stage | What happened | Result |
| --- | --- | --- |
| 1. Idea | "A simple calendar-like app to monitor 30-day workout progress for N participants, probably in React, with shadcn." | React + TypeScript + Vite + Tailwind + shadcn/ui app |
| 2. Repository | A new public GitHub repository was created and attached to the session | Code committed and pushed to `main` |
| 3. Backend | "Add a backend so participants can log from their own devices" | Express + SQLite server with live sync |
| 4. Deployment prep | "Prepare the project so I can deploy it through Coolify", then "with Docker Compose" | `Dockerfile` and `docker-compose.yml` |
| 5. Deployment | Deployed in Coolify, first on a temporary address, then on a real domain with HTTPS | Live site |
| 6. Refinement | Phone layout, renaming, per-person goals | Three small feature commits |
| 7. iPhone widget | A Scriptable widget, redesigned over several rounds from real-device screenshots | `widget/workout-widget.js` |

The session produced 18 commits on `main`, on top of the repository's initial commit.

## 1. From idea to first version

The first request named only the goal and the stack. Claude scaffolded a Vite React
project, added Tailwind and shadcn/ui components, and built:

- a grid with one row per participant and one column per day for 30 days
- per-person totals and streaks, team completion and a leader card
- an editable title and start date, with future days locked

Data was kept in the browser's localStorage at this point. Claude ran the app in a
headless browser, added sample participants, ticked days and checked the result
before reporting it as working.

**Obstacle:** the cloud environment blocked `ui.shadcn.com`, so the shadcn CLI could
not run. The same component files were fetched from the shadcn GitHub repository
instead, and `components.json` was set up so the CLI works on a normal machine.

## 2. Saving the work to GitHub

The session started without a repository. A new public repository was created from
the Claude app and added to the session. Claude moved the project into its checkout,
left out `node_modules` and build output, replaced the placeholder README, and pushed
to `main`. From then on every change was committed and pushed as it was finished.

## 3. Adding the backend

To let each participant log from their own device, the browser storage was replaced
with a small server:

- **Express** serves both the API and the built web app on one port.
- **SQLite** (Node's built-in `node:sqlite`) stores one shared challenge in a file.
- **Server-sent events** tell every open page to refetch when anything changes, so
  devices stay in sync within about a second.
- The client applies changes instantly and rolls back if the server rejects them.

Decisions made here, all still true:

- One deployment holds one shared challenge.
- There are no accounts; anyone with the link can edit.
- Node 22.13 or newer is required.

Testing used two separate browsers against one server, plus a server restart to
confirm the data persisted.

## 4. Preparing for Coolify

Two rounds:

1. **Dockerfile.** A multi-stage image that builds the web app, then runs the server
   as a non-root user with the database on a `/data` volume. A `/api/health`
   endpoint and clean shutdown on `SIGTERM` were added, and frontend-only packages
   were moved to `devDependencies` so the runtime image installs only Express.
2. **Docker Compose.** `docker-compose.yml` builds the image and declares the data
   volume without publishing host ports, which is what Coolify's proxy expects.
   `docker-compose.local.yml` adds a published port for running locally.

Claude built the image and ran it with a volume inside the session to check health,
shutdown and persistence across container replacement. It was not deployed to
Coolify from the session.

## 5. Deploying

Deployment was done by hand in Coolify:

1. New resource from the GitHub repository, branch `main`.
2. Build pack: Docker Compose, with `docker-compose.yml`.
3. A domain assigned to the `app` service on port 3000.
4. Deploy.

The app first ran on a temporary plain-HTTP address and was later moved to a real
domain with HTTPS. Each later push to `main` needed a redeploy in Coolify to go live.

## 6. Refining the web app

Driven by a screenshot from a real phone and follow-up requests:

- **Phone layout.** Below the tablet breakpoint the 30-column table is replaced by
  one card per participant, with a one-tap "Today" button, an expandable month-style
  calendar, and a "This is me" option that pins your card on top.
- **Renaming participants.** A rename dialog on both layouts, backed by a new
  `PATCH /api/participants/:id` route.
- **Goals.** A free-text goal per participant, purely descriptive and not tied to
  the 30 days. Existing databases are migrated automatically.

## 7. The iPhone widget

A true iOS widget needs a native app, so the chosen route was the free Scriptable
app, which runs a JavaScript file as a Home Screen widget. The script lives at
`widget/workout-widget.js` and reads the same `/api/challenge` route as the web app.

The widget went through these iterations:

1. **Read-only summary**: total, streak, dot grid, leaderboard.
2. **Logging from the widget**: a tap opens Scriptable, logs today, and returns.
3. **Connection trouble**: the first run on the phone timed out. The server was
   confirmed healthy from the session, so the script's timeout was raised from 10 to
   30 seconds with one automatic retry and a clearer error message. It then worked.
4. **Bigger and simpler**: after a real screenshot showed it was too small, text,
   dots and the main button were enlarged.
5. **A daily question**: "Did you do your workout today?" with Yes and No buttons
   above a row of totals.
6. **Other participants**: who has logged today and how each is doing overall, in a
   two-column layout.
7. **Bigger groups**: with more than four people it shows how many have logged
   today, the leader, and the people ranked just above and below you.
8. **iOS styling**: 16-point margins, iOS system colours with dark mode, SF Symbols,
   and text sizes from the iOS type scale.

Claude could not run Scriptable, so the script was tested against a stand-in for
Scriptable's functions with a live test server, and layouts were shown as browser
mock-ups. Real-device screenshots sent back during the session were the only true
visual check.

## How the collaboration worked

- **Short requests, concrete results.** Most messages were one sentence. Claude
  chose sensible defaults, stated them, and built; corrections came in the next
  message.
- **Verify before reporting.** Each change was built, linted and exercised in a
  headless browser, a real Docker container or the simulated widget environment
  before it was described as working. What could not be tested was said plainly.
- **Screenshots as feedback.** Phone screenshots of the live site and the widget
  drove the mobile layout and most widget redesigns.
- **Commit and push as you go.** Every finished change went to `main` straight away,
  so the cloud session's temporary container never held the only copy.
- **Ask before publishing something sensitive.** The live site's address was kept
  out of the public repository; the script there carries a placeholder, and the
  copy with the real address was handed over separately.

## Known limits

- No login: anyone with the link can add, rename, remove and tick.
- One challenge per deployment, and one running instance, since the data is a
  single SQLite file.
- The widget is not live. iOS refreshes it on its own schedule, and every tap
  passes through the Scriptable app.
- A "No" answer in the widget is remembered on that phone only; the tracker just
  sees the day as unticked.
- The widget's final styling has not been confirmed on a real phone.

## Commit history

| Commit | Change |
| --- | --- |
| `7045be6` | Add 30-day workout progress tracker app |
| `9b8973f` | Add a server so participants can log from their own devices |
| `8b5c673` | Add Dockerfile for deploying with Coolify |
| `3cbc12b` | Add Docker Compose files for Coolify and local runs |
| `e6fba5a` | Add a phone layout with one-tap logging |
| `4d83fc9` | Allow renaming participants |
| `ec2950f` | Add a goal for each participant |
| `3d9a748` | Add a Scriptable Home Screen widget for iPhone |
| `daa7758` | Let the Scriptable widget log today's workout |
| `45625a1` | Make the widget more tolerant of slow connections |
| `00f21a6` | Redesign the widget around a large Log today button |
| `29e3c91` | Enlarge the widget's text, dots and button |
| `995d34f` | Turn the widget into a daily yes/no question with totals |
| `5b598f1` | Show the other participants in the widget |
| `93f465b` | Show each other participant's status today and overall progress |
| `121a45a` | Adapt the widget's others list to bigger groups |
| `3377c14` | Fit the large widget's content within its height |
| `455896a` | Restyle the widget to follow iOS conventions |
