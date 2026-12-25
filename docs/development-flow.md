# From idea to deployed app: Claude cloud, GitHub, Coolify

A generic flow for building an app by chatting with Claude in the cloud, saving it
to your own GitHub account, and deploying it on your own server with Coolify.

```
Idea ──► Claude cloud session ──► your GitHub repository ──► Coolify on your server
         (builds and tests)       (commits and pushes)       (builds and runs)
```

## What you need

- A Claude account with access to Claude Code in the cloud
- A personal GitHub account
- A server with Coolify installed, and a domain pointing at it

## 1. Develop the idea in a Claude cloud session

1. Open Claude Code in the cloud (claude.ai/code, or the Code tab in the Claude app).
2. Start a session. No repository is needed yet.
3. Describe the idea in a sentence or two: what the app does, who uses it, and any
   technology you prefer.
4. Iterate by chatting. Claude writes the code in a temporary cloud machine, runs
   it, tests it, and shows you screenshots or files.

The cloud machine is temporary. Nothing is kept once the session ends unless it has
been pushed to a repository, which is what the next two steps are for.

## 2. Connect your personal GitHub

1. Go to https://claude.ai/connect-github and sign in with your GitHub account.
2. Install the Claude GitHub App on your account and choose which repositories it
   may access.

This is a one-time setup. After it, Claude sessions can read from and push to the
repositories you allowed.

## 3. Create a repository; Claude commits and pushes

1. Ask Claude to put the project on GitHub, for example "make a repo for this".
2. Claude offers a new repository with a suggested name. You confirm it in the
   form that appears, choosing the name, owner, and public or private. The
   repository is created under your own GitHub sign-in.
3. Claude attaches the repository to the session, moves the project into it, and
   leaves out what should not be saved: installed packages, build output, keys and
   `.env` files.
4. Claude commits and pushes to the default branch.

From here on, ask Claude to commit and push after each finished change, so the
repository always holds the latest working version.

If the repository is public, keep secrets, private addresses and personal data out
of it.

## 4. Deploy through Coolify on your own server

First ask Claude to prepare the project for Coolify. It adds what Coolify needs to
build and run the app, typically a `Dockerfile` or a `docker-compose.yml`, and
writes the steps into the README.

Then, in Coolify:

1. Add a new resource from your GitHub repository and pick the branch.
2. Choose the build pack that matches what Claude prepared (Dockerfile or Docker
   Compose).
3. Set the domain and the port the app listens on.
4. If the app stores data, make sure it has persistent storage, so the data
   survives redeploys.
5. Deploy.

Use a real domain so Coolify can issue an HTTPS certificate.

## The loop after the first deploy

1. Use the live app and tell Claude what to change. Screenshots work well.
2. Claude makes the change, tests it, commits and pushes.
3. Redeploy in Coolify, or turn on automatic deploys so each push goes live.

## Good habits

- Push early and often; the cloud session is not a place to keep work.
- Ask Claude what it tested and what it could not test.
- Have Claude check the live site when something misbehaves. If its network blocks
  your domain, it can ask you to allow that host.
- Keep one change per request, so each commit is easy to review or undo.
