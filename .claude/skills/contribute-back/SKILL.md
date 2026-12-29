---
name: contribute-back
description: Bring a reusable improvement from an app made with this template back to the public template as a pull request, without private details. Use when someone wants to contribute to the template, share a fix or component with it, or asks what in their app is worth sharing.
---

# Contribute back to the template

The person is usually in their own app, which may be private. The template is public: <https://github.com/lucas-lawrence/appscript-webapp-template>. The two share no Git history.

**Nothing may leave this computer until the person has seen the full change and said yes.** Pushing a branch makes it public, even before there is a pull request, and it can't be reliably taken back.

- Never add the template as a remote of the app, and never push from the app to the template. That could publish the app's whole history.
- Only read the app. Make every change in the template copy.

## 1. Get a copy of the template

Look for one next to the app's folder, by checking `git remote -v` in the folders there. If there is none, tell the person where you will put it, then:

```bash
gh repo view lucas-lawrence/appscript-webapp-template --json viewerPermission
# WRITE, MAINTAIN or ADMIN: clone it
gh repo clone lucas-lawrence/appscript-webapp-template ../appscript-webapp-template
# Anything else: fork it on GitHub and clone the fork
cd .. && gh repo fork lucas-lawrence/appscript-webapp-template --clone
```

In the copy:

1. If it has uncommitted changes, stop and ask. Don't stash or remove them.
2. Start a new branch from the latest `main`. The local `main` may be out of date, so fetch first. In a fork, use `upstream` instead of `origin`.

   ```bash
   git fetch origin
   git switch -c describe-the-change --no-track origin/main
   ```
3. Check `git config user.name` and `git config user.email`. Both become public with the commit. If the email isn't a GitHub noreply address, find theirs:

   ```bash
   gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'
   ```

If the person is already in the template itself, make a branch there and go to step 3.

## 2. Choose what to bring

If they named something, find all of its parts: code, styles, icons, style guide example and guide.

If they didn't, compare the two:

```bash
git diff --no-index --stat ../appscript-webapp-template/src src
```

Do the same for `scripts/` and `docs/guides/`. A difference can also mean that the template has changed since the app was made, so check `git log` in the template before you call something an improvement. Suggest up to five things, best first, and let the person choose.

Ask of each one: **would a stranger building a different app want this?**

| Bring | Leave in the app |
|---|---|
| Fixes in `src/core/` | The app's own models and pages |
| Shared fields, tables and styles | Company themes, logos and names |
| Script options and clearer guides | Its roles, menu, routes and settings |

Bring one improvement per pull request. For a large one, suggest opening an issue first.

Before you write anything, ask these in one message, and only the ones that apply:

- Which of the suggestions to bring, if they didn't name one.
- Whether the name and email from step 1 are fine to make public. Suggest the noreply address. Once they agree, set it for this copy only, with `git config` and no `--global`.
- If the app was made for an employer or a client, whether they are allowed to share this code.

Wait for the answers before you commit.

## 3. Write it in the template

Don't copy whole files over the template's. That would undo newer changes there and bring private details along. Make the smallest change that works, following the `AGENTS.md` in the template copy. The app's own copy may be older.

- Replace the app's names, wording and examples with general ones, such as `kim@example.com`.
- Read comments too. They often mention people, customers or internal tools.
- If it only works with the app's own models or settings, make it general or say that it isn't ready to share.
- Add a shared component to the style guide page and the matching guide.

## 4. Check it

1. In the template copy, run the checks listed in its `AGENTS.md`.
2. List the app's private words: app and company names, email domains, people's names, internal links, and the IDs in `.clasp.json`. Search the whole change for them, including file names, new files and images. Never write this list into the template.
3. Read the complete diff once more yourself. A search only finds the words you thought of.

These checks don't run the app. For a change people can see or use, ask the person to try the branch in a separate test Sheet and script. "Create the Google Sheet and its script" and "Connect the repository to the script" in the template's `README.md` explain how. Never copy the app's `.clasp.json`, because `clasp push` would then replace the app's code. If they would rather not test it, say so in the pull request.

## 5. Show it and wait

Commit on the branch, but don't push. Then show the person:

- what is included, in plain words, and what you left out
- the full diff, or the command to read it if it is over about 100 lines
- the commit's author name and email
- the pull request's title and text
- what was tested and what wasn't

End by asking whether to push this branch to the public template and open the pull request. Wait for a clear yes. If you change anything afterwards, show it and ask again.

## 6. Open the pull request

Push the branch from the template copy, then open the pull request against `main` of `lucas-lawrence/appscript-webapp-template`. Fill in `.github/pull_request_template.md`, and tick only what was really done.

Give the person the link, and tell them if a check fails. Don't merge it unless they ask.
