# From chat to deployment: a development flow

A reusable workflow for taking a small web app from an idea to a deployed service by
chatting with an AI coding agent in a cloud session. It is not tied to any project
or stack. The hands-on steps are few: create the repository, deploy on your host,
and install anything that lives on your own devices.

## At a glance

| Stage | You say | You get |
| --- | --- | --- |
| 1. Idea | One or two sentences: what the app does, who uses it, any stack preference | A working first version, run and checked |
| 2. Repository | "Save this to a new repository" | Code committed and pushed |
| 3. Shared data | "Add a backend so people can use it from their own devices" | A server, storage and sync |
| 4. Deployment prep | "Prepare this for deployment on <your host>" | A container image definition and deployment notes |
| 5. Deployment | You deploy on the host | A live address |
| 6. Refinement | Short requests and screenshots from real devices | Small, separate improvements |
| 7. Companions | "Can this have a widget / shortcut / integration?" | Options first, then the chosen one built |

## 1. Idea to first version

Start with the goal, not a specification. Name the users, the core action, and any
technology you care about. Leave the rest to defaults.

- Expect the agent to choose sensible defaults, build, and tell you what it chose.
- Correct in the next message instead of trying to specify everything up front.
- Keep the first version self-contained (for example, data stored in the browser)
  so it can be run and judged immediately.

**What to check:** the agent should run the app itself, exercise the main actions,
and show you a screenshot before calling it working.

## 2. Save the work early

A cloud session's machine is temporary. Create a repository as soon as the first
version works, attach it to the session, and have the agent move the project in.

- Leave out installed packages, build output, and anything secret.
- From then on, commit and push each finished change straight away.
- Decide early whether the repository is public; it affects what may be committed.

## 3. Add shared data when you need it

Move from single-device storage to a server only when more than one person or
device needs the same data. Ask for the simplest thing that works:

- one server process that serves both the API and the web app
- a single-file database
- a push channel so open pages refresh when something changes

Have the agent state the decisions that come with this, because they shape
everything later: how many separate spaces or tenants there are, whether there are
accounts, and what runtime version is required.

**What to check:** two separate browsers against one server, and a server restart
to confirm the data survives.

## 4. Prepare for deployment

Tell the agent which host or platform you use. Typical output:

- a container image definition that builds the app and runs it as a non-root user
- a persistent volume for the database, with its path set in the image
- a health-check endpoint and clean shutdown on stop signals
- a compose file if the platform prefers one, with ports left to the platform's proxy
- a README section with the exact steps for your platform

**What to check:** the agent should build the image and run it with a volume in
the session: health, shutdown, and data surviving a container replacement. It
should say plainly that it has not deployed to your platform.

## 5. Deploy

This step is yours. On most self-hosted and managed platforms it is:

1. Create a new resource from the repository and branch.
2. Pick the build method the agent prepared (image definition or compose file).
3. Attach persistent storage if the compose file doesn't declare it.
4. Assign a domain and the app's port.
5. Deploy, then redeploy after later pushes unless auto-deploy is on.

Move from a temporary address to a real domain with HTTPS early. Mobile apps,
widgets and integrations often refuse plain HTTP.

## 6. Refine with real feedback

Once it is live, use it on real devices and send what you see.

- **Screenshots beat descriptions.** A phone screenshot with "this is too small" is
  enough to drive a redesign.
- **One request, one change.** Small requests produce small commits that are easy
  to review and revert.
- **Say what a field means.** If the agent's interpretation differs from yours
  ("it's just a description, not a target"), one sentence settles it.
- **Schema changes need a migration.** Ask whether existing data is preserved, and
  expect it to be tested against a database from the previous version.

## 7. Add companions

Widgets, shortcuts, bots and integrations come after the app is deployed, since
they call its API.

1. Ask what it would take first. Expect a short comparison of routes with effort
   and prerequisites, and a recommendation.
2. Pick the route that reaches your users with the least ceremony.
3. Iterate from real-device screenshots, as with the app.

Where the agent cannot run the target (a phone, a proprietary app), it should test
the logic against a stand-in, show layouts as mock-ups labelled as such, and treat
your screenshots as the only true visual check.

## When something fails on your side

- Have the agent check the live service from the session. If its network blocks
  your domain, it can ask you to allow that host.
- A timeout means no answer arrived; a wrong path or bad request fails fast with an
  error. That distinction rules out whole classes of cause.
- Compare with a plain browser on the same device and network before changing code.
- Prefer fixes that also improve the error message, so the next failure explains
  itself.

## Working habits that made this smooth

- **Short messages.** Let defaults carry the detail; redirect when needed.
- **Verify before reporting.** Every change is built, linted and exercised before
  it is described as done. Anything untested is named.
- **Commit and push as you go.** The temporary machine never holds the only copy.
- **Ask before publishing something sensitive.** Live addresses, names and keys
  stay out of a public repository unless you say otherwise; placeholders go in,
  and the real values are handed over separately.
- **State limits with the result.** No login, one instance, not live-updating:
  these belong in the same message as the feature, not discovered later.

## Checklist

- [ ] First version runs and has been exercised by the agent
- [ ] Repository created, project moved in, ignore rules in place
- [ ] Backend decisions written down (tenancy, accounts, runtime version)
- [ ] Image builds and runs with a persistent volume
- [ ] Deployed on a real domain with HTTPS
- [ ] Persistent storage confirmed across a redeploy
- [ ] Tested on real devices; feedback sent as screenshots
- [ ] No addresses, names or secrets committed to a public repository
- [ ] Known limits listed in the README
