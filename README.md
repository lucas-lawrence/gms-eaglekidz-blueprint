# GMS Eaglekidz Blueprint

The database app for Eaglekidz, the children's ministry of GMS Church. It keeps the records of the ministry's people, both kids and ministers: who they are, which Connect Group they belong to and who leads them.

**[Open the demo](https://script.google.com/macros/s/AKfycbybQlwwUuAElgY4UjdRLsI75FrbNk3zcMd8OWnZqNLu2GzGOSeqdpJtRGPcKnUVC1vi/exec)**. Anyone can look around without signing in. Everyone in it is made up, and nothing is saved. [How the demo works](docs/guides/demo.md).

<a href="https://script.google.com/macros/s/AKfycbybQlwwUuAElgY4UjdRLsI75FrbNk3zcMd8OWnZqNLu2GzGOSeqdpJtRGPcKnUVC1vi/exec">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/demo/dashboard-dark.png">
    <img src="docs/demo/dashboard-light.png" alt="The dashboard with example data: 44 people in CGs, 3 kids without a CG, a follow-up ratio of 1 to 4, 4 of 6 CGs healthy, the people by position, and the next birthdays.">
  </picture>
</a>

> **Status:** people, Connect Groups, schools, graduation, ministries and the limits on who sees what are built, and are being tested. Use made-up people until that is done: an admin can add and remove them under **Users → Example data**.

## How the ministry is organised

```text
Pastor → Team Leader → Coach → CG Leader → Connect Group → kids
```

- **Connect Groups (CGs):** every kid belongs to one. A kid or a minister leads it, sometimes with a minister as tandem.
- **Positions:** Simpatisan, Member, Sponsor-to-be, Sponsor, CG Leader, Coach, Team Leader and Pastor. Some need courses, attendance or a membership ID (NIJ). Smaller churches can skip a layer.
- **Classes:** Little Eagle, Allstars, Super Trooper and Voltage, usually by school grade. A minister can have the class they serve in.

Read [How Eaglekidz is organised](docs/ministry.md) for the full rules, and the [planned data model](docs/data-model.md) for how the app will store them.

## One copy for each local GMS

This project is the blueprint for other local GMS churches. Each one gets its own Google Sheet and its own Apps Script project, so their records stay separate. If one Sheet ever holds too much data, a church can be split further, by Team Leader or Coach.

**All churches use the same code, from `main`.** A church doesn't need its own branch, and has nothing to commit. Only two files are different, and Git ignores both:

| File | What it has | Copy it from |
|---|---|---|
| `.clasp.json` | Which Sheet and script this church uses | `.clasp.json.example` |
| `src/config/church.js` | [Settings for your church](#settings-for-your-church) | `church.example.js` |

If you look after more than one church, clone the repository once for each, into its own folder. Don't switch one folder between churches, because `clasp push` would then send one church's settings to another.

### Settings for your church

They are all in `src/config/church.js`. The app doesn't start until the country and time zone are set.

| Setting | Value |
|---|---|
| **`country`** | `'singapore'`, `'indonesia'` or `'other'`. Outside Singapore, its schools, areas and regions are not suggested. See [Countries](docs/guides/countries.md). |
| **`timeZone`** | A name such as `'Asia/Jakarta'` |
| `name` | The app's name, at the top of every page |
| `languages` | The first is used until someone chooses. |
| `firstGroupCodes` | The first CG code of each class |
| `multiplyWithinMonths`, `multiplyAtPeople` | When a CG should multiply |
| `firstMinistries` | The ministries that the first setup adds. Change them in the app after that. |

Run `clasp push` after a change.

### Get updates

In each church's folder:

```bash
git pull
clasp push
```

This needs a clone, as in [Set up your own copy](#set-up-your-own-copy). A repository made with GitHub's **Use this template** button starts its own history, so `git pull` can't bring it updates.

Your two files stay as they are. If the update changed a model, also run `setupDatabase` in the script editor. Then [release it](docs/guides/releasing.md), so that everyone gets it.

## Bring in your people

If your kids or ministers are already in a spreadsheet or a Google Form, an admin can add them all at once:

1. Open **People → Import people**, and choose kids or ministers.
2. Copy the rows with their headings and paste them. The app finds the headings itself, in any order, and you can change what it took a column for.
3. Look at the result. It shows who will be added, what to check, and who is left out and why. Nothing is saved until you confirm.

Kids come with their school, area and parents. Brothers and sisters are linked to the same parent and share one home. If the list has no positions for ministers, choose one for everyone. You can also choose the class each minister serves in, and mark those who left.

Anyone who is already in the app is skipped. A minister with the same phone number as a parent becomes one person with them, and keeps their kids. For anyone else who looks like a duplicate, you choose: skip them, or add them as someone else. A minister with only the same name as a parent can also be made one with them.

## Built with

Google Apps Script, with a Google Sheet as the database. It was made from [appscript-webapp-template](https://github.com/lucas-lawrence/appscript-webapp-template).

## Contents

- [How the ministry is organised](#how-the-ministry-is-organised)
- [One copy for each local GMS](#one-copy-for-each-local-gms)
- [Bring in your people](#bring-in-your-people)
- [How it works](#how-it-works)
- [Prerequisites](#prerequisites)
- [Set up your own copy](#set-up-your-own-copy)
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

## Set up your own copy

Do this once on each computer. To work on the existing Sheet and script, ask for its two IDs and its `church.js`, and skip step 2.

1. Clone the repository into a folder named after your church:

   ```bash
   gh repo clone lucas-lawrence/gms-eaglekidz-blueprint eaglekidz-my-church
   cd eaglekidz-my-church
   ```
2. Use the Google account that will own the app, which should belong to the ministry and not to one person. It [sends the sign-in codes](docs/guides/users-and-access.md#how-people-sign-in). Create an empty Google Sheet at <https://sheets.new>, then open **Extensions → Apps Script** in it. The **Script ID** is under **Project Settings**. The **Sheet ID** is in the Sheet's URL, between `/d/` and `/edit`.
3. Run `cp .clasp.json.example .clasp.json` and put both IDs in the new file. Git ignores it.
4. Run `cp church.example.js src/config/church.js` and fill in the [settings for your church](#settings-for-your-church). Git ignores this file too.
5. Run `clasp push`. The first push asks whether to overwrite the manifest (`appsscript.json`). Answer yes.
6. Reload the script editor, open `setup.gs`, select `setupDatabase` and click **Run**. Approve the permissions Google asks for. It creates the tabs and makes you the first admin.
7. Choose **Deploy → Test deployments** and open the web app URL. Only people who can edit the script can open this one. Everyone else needs a [release](docs/guides/releasing.md).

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
| Change text, or add a language | [Languages](docs/guides/languages.md) |
| Set your country, or add one | [Countries](docs/guides/countries.md) |
| Update the public demo | [Demo](docs/guides/demo.md) |
| Publish the app or an update | [Release a new version](docs/guides/releasing.md) |
| Add a theme | [Add a theme](CONTRIBUTING.md#add-a-theme) |
| Share an improvement from your app | [Bring a change back](CONTRIBUTING.md#bring-a-change-back-from-your-app) |

If you use Claude Code, type `/add-feature`, `/add-theme` or `/contribute-back` in the project. It asks what you need, then follows these guides. Other AI agents can start from [AGENTS.md](AGENTS.md).

## Themes

The app uses the `floating-pill` theme: a floating menu, rounded cards and a dotted page. It follows each visitor's light or dark setting until they choose a mode with the switch in the header. See the [theme gallery](docs/themes/README.md) for every theme and the idea behind it.

- **Choose a theme:** set `theme` in `src/config/app.js` to a file name in `src/views/themes/`, without `.html`.
- **Change colours, fonts or shapes:** edit the values in the theme's file. Every page updates.
- **See every component:** open the test link, which ends in `/dev`, with `?page=styleguide` after it. Then copy the HTML you need from `src/views/styleguide/index.html`. Released apps and the demo don't have this page.
- **Add your own:** follow [Add a theme](CONTRIBUTING.md#add-a-theme). For a company theme, add the file to your app's private repository.

## Folder structure

```text
.
├── src/                     # The only folder uploaded to Apps Script
│   ├── appsscript.json      # Who can open the app
│   ├── main.js              # Entry points for pages and forms
│   ├── setup.js             # setupDatabase: creates tabs, roles and the first admin
│   ├── config/              # Settings, routes, menu, icons and text in each language
│   ├── core/                # Shared framework code; apps rarely change this
│   ├── models/              # One file per model, one Sheet tab per model
│   ├── controllers/         # What each page and form does
│   └── views/               # One folder per model, plus layouts, components and themes
├── docs/
│   ├── brand/               # The original church logo
│   ├── demo/                # Pictures of the demo
│   ├── guides/              # How to do each task
│   ├── themes/              # Theme gallery and screenshots
│   ├── ministry.md          # How Eaglekidz is organised
│   ├── data-model.md        # Planned models and rules
│   └── erd.md               # Database diagram, made by a script
├── scripts/                 # Generators that run on your computer
├── .claude/skills/          # Guided tasks for Claude Code
├── .github/                 # Automatic checks
├── .clasp.json.example      # Copy to .clasp.json and add your IDs
├── church.example.js        # Copy to src/config/church.js and add your church's settings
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
| "You don't have access" | Check that the email is in the `users` tab once only, with `active` set to `TRUE` and a valid `role_id`. |
| The sign-in code doesn't arrive | Check spam, and that the address in the `users` tab is right and active. The app shows the same message for unknown addresses. See **Executions** in the script editor for errors. |
| "This app isn't allowed to send emails yet" | The owner has not approved every permission. Run `setupDatabase` in the script editor again and tick **all** the boxes Google shows. |
| "Your Google account can't change this data" | The app isn't running as the Sheet's owner. Check `executeAs` in [Settings](docs/guides/users-and-access.md#settings), then release the app again from the owner's account. |
| "Setup needed" | Run `setupDatabase` in the script editor. If the church's settings are missing, it says which. |
| A change typed into the Sheet doesn't show | Wait 5 minutes, or run `setupDatabase`. The app keeps a [copy of each tab](docs/guides/models.md#copies-of-the-tabs) to be faster. |
| `defineModel_ is not defined` | Files loaded in the wrong order. Run `clasp push` again; it uploads `core/` before `models/`. |
| `clasp push` uploads nothing | Check that `rootDir` in `.clasp.json` is `src`, then run `clasp show-file-status`. |
| Changes appear at `/dev` but not `/exec` | `/exec` only changes when you [release](docs/guides/releasing.md). |
| `clasp push` went to the wrong script | Check `scriptId` in `.clasp.json`. Restore the other script by pushing its own code from Git. |

## License

This app and the template it was made from are under the [MIT license](LICENSE). Keep that file and its copyright notice. The license doesn't cover the GMS name and logos, which belong to GMS Church.
