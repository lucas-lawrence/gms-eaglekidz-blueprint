# Apps Script Web App Template

A starting point for building small web apps, for personal projects or teams, on Google Apps Script, with a Google Sheet as the database and a Rails-style MVC structure.

![The style guide page in the floating-pill theme](docs/themes/floating-pill-light.png)

**What you get**

- Google sign-in, with users and roles stored in the Sheet
- Models with validation, and one command to create a model with its pages
- Forms, a calendar, and tables with search, filters and sorting
- Themes with light and dark mode that also work on phones

## Contents

- [How it works](#how-it-works)
- [Prerequisites](#prerequisites)
- [Create a new app from this template](#create-a-new-app-from-this-template)
- [Daily workflow](#daily-workflow)
- [Guides](#guides)
- [Themes](#themes)
- [Folder structure](#folder-structure)
- [Conventions](#conventions)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## How it works

| Layer | Rails equivalent | Here |
|---|---|---|
| Database | PostgreSQL / MySQL | One Google Sheet |
| Table | Table | One tab per model |
| Column | Column | The tab's header row |
| Model | `app/models` | `src/models` |
| Controller | `app/controllers` | `src/controllers` |
| View | `app/views` | `src/views` |
| Routes | `config/routes.rb` | `src/config/routes.js` |

You write code locally, keep it in Git, and upload it to Apps Script with [clasp](https://github.com/google/clasp), Google's command-line tool. The script is attached to the Google Sheet that stores its data.

**Good fit:** internal tools, trackers, approval forms and simple dashboards.

**Poor fit:** large datasets, many people writing at the same time, or data that needs row-level security in the database.

## Prerequisites

You need a Google account, [Git](https://git-scm.com/), and [Node.js](https://nodejs.org/) 22 or later. The [GitHub CLI](https://cli.github.com/) (`gh`) is optional.

The remaining steps are done once per computer or Google account.

### 1. Install clasp

This guide uses clasp 3 commands. Many clasp 2 commands had different names.

```bash
npm install -g @google/clasp
clasp --version
```

### 2. Turn on the Apps Script API

Open <https://script.google.com/home/usersettings> and switch **Google Apps Script API** on.

### 3. Create your own OAuth client

clasp's built-in login client [will be disabled on March 1, 2027](https://github.com/google/clasp#readme), so set up your own. A team can share one Google Cloud project for this.

1. Create a project in the [Google Cloud console](https://console.cloud.google.com/).
2. Enable these APIs in it:
   - Apps Script API (required)
   - Google Drive API (to list scripts and create new ones attached to a Sheet)
   - Service Usage API (to manage APIs from clasp)
   - Cloud Logging API (to read logs)
3. Configure the OAuth consent screen. On Google Workspace, choose **Internal**.
4. Create an OAuth client of type **Desktop app** and download its JSON file.
5. Save the file outside any Git repository, for example as `~/.config/clasp/client_secret.json`.

### 4. Log in

```bash
clasp login --creds ~/.config/clasp/client_secret.json
clasp show-authorized-user
```

clasp opens your browser to sign in, then saves the login in `~/.clasprc.json`. You stay logged in across projects, so you only repeat this if the login expires or you switch accounts. Never commit that file or the client secret.

To use a second Google account, save it under a name and add that name to each command:

```bash
clasp login --user work --creds ~/.config/clasp/client_secret.json
clasp push --user work
```

## Create a new app from this template

The examples use `my-app`. Replace it with your app's name.

### 1. Copy the template

On GitHub, click **Use this template → Create a new repository**, then clone your new repository. Or use the GitHub CLI:

```bash
gh repo create my-app --template lucas-lawrence/appscript-webapp-template --private --clone
cd my-app
```

Your app gets its own repository with a fresh history and is no longer connected to the template.

### 2. Create the Google Sheet and its script

1. Create a Google Sheet at <https://sheets.new> and name it after your app.
2. In the Sheet, open **Extensions → Apps Script**.
3. Click **Untitled project** and give the script the same name.
4. Open **Project Settings** (the gear icon) and copy the **Script ID**.
5. Copy the **Sheet ID** from the Sheet's URL: `https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`

### 3. Connect the repository to the script

Copy the example file:

```bash
cp .clasp.json.example .clasp.json
```

Open `.clasp.json` and replace `YOUR_SCRIPT_ID` and `YOUR_SHEET_ID` with the IDs you copied:

- `scriptId` is the script that `clasp push` uploads to.
- `parentId` lets `clasp open-container` open the Sheet.
- `rootDir` limits uploads to `src/`, so docs and tooling stay out of Apps Script.

Git ignores `.clasp.json`, so your IDs stay out of the repository and each developer can point to their own script. Anyone who clones your app later repeats this step.

> Copy this file instead of running `clasp clone`. Cloning downloads the new script's default files into `src/` and can overwrite the template's `appsscript.json`.

### 4. Rename the app

- Set the app's name in `src/config/app.js`.
- Set `timeZone` in `src/appsscript.json` if you are not in Singapore.
- Replace this README's title and introduction with your app's own, and remove the sections that only describe the template. The guides in `docs/guides/` still apply to your app.
- Delete `.github/pull_request_template.md`, or change it to suit your app. Its checklist is for the public template.

### 5. Push the code

```bash
clasp show-file-status   # lists what will be uploaded
clasp push
clasp open-script
```

The first push asks whether to overwrite the manifest (`appsscript.json`). Answer yes.

### 6. Set up the Sheet

1. Reload the script editor if it was already open, because it doesn't show newly pushed files by itself. Then open `setup.gs`, select `setupDatabase` and click **Run**.
2. Approve the permissions Google asks for. If Google warns that the app is not verified, that is expected for your own script.
3. Check the Sheet. It now has a `roles` tab and a `users` tab, with you as the first admin.
4. In the script editor, choose **Deploy → Test deployments** and open the web app URL. You should see "Your app is running". Click the circle at the top right to see your email address and role.

For a dashboard that needs no user list, set `requireUser: false` in `src/config/app.js` before you run `setupDatabase`. The two tabs are then not created.

### 7. Commit

```bash
git add .
git commit -m "Set up my-app"
git push
```

`git status` should not list `.clasp.json`. If it does, check that `.gitignore` came across from the template.

## Daily workflow

```bash
git switch -c my-change   # start a branch
clasp push --watch        # upload each time you save
```

To see your changes, open the script editor and choose **Deploy → Test deployments**. The test URL ends in `/dev`, always runs the latest pushed code, and only works for people who can edit the script.

When the change works, commit it and open a pull request.

> **`clasp push` replaces all the code in the Apps Script project.** Make edits locally, not in the online editor. If someone did edit online, commit your local work first, then run `clasp pull` and review the difference with `git diff`.

### Work with others

If several people are developing at once, give each person their own Sheet and script, set in their own `.clasp.json`, so they don't overwrite each other.

### Useful commands

| Command | What it does |
|---|---|
| `clasp push` | Upload local code |
| `clasp pull` | Download the online code |
| `clasp show-file-status` | List the files that will be uploaded |
| `clasp open-script` | Open the script editor |
| `clasp open-container` | Open the Google Sheet |
| `clasp list-deployments` | List deployments and their IDs |
| `clasp open-web-app <deploymentId>` | Open a deployed web app |

## Guides

| To | Read |
|---|---|
| Add a model, with or without pages | [Models](docs/guides/models.md) |
| Write or change a page or form | [Pages and forms](docs/guides/pages-and-forms.md) |
| Add search, filters and sorting to a list | [Tables](docs/guides/tables.md) |
| Choose who can sign in, and add users | [Users and access](docs/guides/users-and-access.md) |
| Publish the app or an update | [Release a new version](docs/guides/releasing.md) |
| Add a theme | [Add a theme](CONTRIBUTING.md#add-a-theme) |
| Share an improvement from your app | [Bring a change back](CONTRIBUTING.md#bring-a-change-back-from-your-app) |

If you use Claude Code, type `/add-feature`, `/add-theme` or `/contribute-back` in the project. It asks what you need, then follows these guides. Other AI agents can start from [AGENTS.md](AGENTS.md).

## Themes

The app uses the `floating-pill` theme: a floating menu, rounded cards and a dotted page. It follows each visitor's light or dark setting until they choose a mode with the switch in the header. See the [theme gallery](docs/themes/README.md) for every theme and the idea behind it.

- **Choose a theme:** set `theme` in `src/config/app.js` to a file name in `src/views/themes/`, without `.html`.
- **Change colours, fonts or shapes:** edit the values in the theme's file. Every page updates.
- **See every component:** open the app with `?page=styleguide` at the end of the URL, then copy the HTML you need from `src/views/styleguide/index.html`. To hide this page in a finished app, remove it from `routes.js` and `navigation.js`.
- **Add your own:** follow [Add a theme](CONTRIBUTING.md#add-a-theme). For a company theme, add the file to your app's private repository.

## Folder structure

```text
.
├── src/                     # The only folder uploaded to Apps Script
│   ├── appsscript.json      # Time zone and who can open the app
│   ├── main.js              # Entry points for pages and forms
│   ├── setup.js             # setupDatabase: creates tabs, roles and the first admin
│   ├── config/              # App name, routes, menu and icons
│   ├── core/                # Shared framework code; apps rarely change this
│   ├── models/              # One file per model, one Sheet tab per model
│   ├── controllers/         # What each page and form does
│   └── views/               # One folder per model, plus layouts, components and themes
├── docs/
│   ├── guides/              # How to do each task
│   ├── themes/              # Theme gallery and screenshots
│   └── erd.md               # Database diagram, made by a script
├── scripts/                 # Generators that run on your computer
├── .claude/skills/          # Guided tasks for Claude Code
├── .github/                 # Automatic checks and the pull request checklist
├── .clasp.json.example      # Copy to .clasp.json and add your IDs
├── AGENTS.md                # Rules for AI coding agents
└── CONTRIBUTING.md          # How to add a theme or share a change
```

## Conventions

- **One model, one tab.** The `User` model is stored in the `users` tab.
- **Models define the schema.** `setupDatabase` creates missing tabs and headers. Don't rename columns in the Sheet by hand.
- **Every row has an `id`, `created_at` and `updated_at`.** The `id` is a random UUID, not 1, 2, 3, so it is never reused. Records are found by `id`, never by row number, because sorting or deleting rows changes the numbers.
- **Tabs stay small.** Google Sheets allows [20 million cells](https://support.google.com/drive/answer/37603) in one Sheet, and empty cells count. `setupDatabase` removes the empty rows and columns after each model's data, and the app adds a row whenever it needs one. Other tabs are left alone, so delete the empty `Sheet1` yourself if you don't use it.
- **Relationships use `<model>_id` columns**, such as `role_id`.
- **Only models touch the Sheet.** Controllers call models, and views only display what they are given.
- **Writes use a lock**, so two people saving at once don't overwrite each other's rows.
- **Helper functions end in an underscore**, so browsers can't call them.

## Troubleshooting

| Problem | Fix |
|---|---|
| "User has not enabled the Apps Script API" | Turn it on in [user settings](https://script.google.com/home/usersettings), wait a few minutes and try again. |
| clasp warns about the default OAuth client, or login stops working | Log in again with [your own OAuth client](#3-create-your-own-oauth-client). |
| Google blocks the login | Your Workspace admin may restrict third-party apps. Use an **Internal** OAuth client or ask them to allow it. |
| "You don't have access" | Check that the email is in the `users` tab once only, with `active` set to `TRUE` and a valid `role_id`. With the default setting, also share the Sheet with that person. |
| "Your Google account can't change this data" | The Sheet is not shared with that person as an editor, or the tab is protected. See [Add a user](docs/guides/users-and-access.md#add-a-user). |
| "Setup needed" | Run `setupDatabase` in the script editor. |
| `defineModel_ is not defined` | Files loaded in the wrong order. Run `clasp push` again; it uploads `core/` before `models/`. |
| `clasp push` uploads nothing | Check that `rootDir` in `.clasp.json` is `src`, then run `clasp show-file-status`. |
| Changes appear at `/dev` but not `/exec` | `/exec` only changes when you [release](docs/guides/releasing.md). |
| `clasp push` went to the wrong script | Check `scriptId` in `.clasp.json`. Restore the other script by pushing its own code from Git. |

## License

[MIT](LICENSE). You can use, change and share this template, including in commercial projects, as long as you keep the copyright notice.
