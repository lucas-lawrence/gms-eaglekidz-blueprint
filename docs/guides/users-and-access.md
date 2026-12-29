# Users and access

Visitors sign in with their Google account, and the app looks up their email in the `users` tab. There are no passwords to store. Anyone who is not listed, or whose `active` value is not `TRUE`, sees a "no access" page.

## Choose who can sign in

Set these in the `webapp` section of `src/appsscript.json`:

| | Any Google account, including Gmail (default) | Company accounts only |
|---|---|---|
| `access` | `ANYONE` | `DOMAIN` |
| `executeAs` | `USER_ACCESSING` | `USER_DEPLOYING` |
| The app runs as | Each visitor | You |
| Share the Sheet with users? | Yes | No |
| Needs Google Workspace? | No | Yes |

The app runs as each visitor by default because Google usually hides a visitor's email when an app runs as you, unless you are both in the same Workspace organisation. The app cannot recognise a Gmail user without that email.

> **With the default setting, users can open the Sheet directly.** They can see everything in it, and editors can change most of it without going through the app. Editors can also change the attached script. Only give edit access to people you trust, and don't store data that some users must not see. `setupDatabase` locks the `users` and `roles` tabs so other editors can't give themselves a different role.

## Add a user

1. Open **Users** in the app and choose **Add user**. Only admins see this page.
2. With the default setting, also share the Sheet with them: **Viewer** if they only read data, **Editor** if they need to save it.

To stop someone using the app, edit them and turn **Active** off. This keeps their row, so other records can still point to it. With the default setting, also stop sharing the Sheet with them. The app always keeps at least one active admin.

**Let another admin manage users:** with the default setting, only the Sheet's owner can change the locked `users` tab. The owner can open it, go to **Data → Protect sheets and ranges**, choose "Controls who can use the app" and add the other admin under **Change permissions**. They also need edit access to the Sheet.

## Limit a page to a role

Add `roles` to its line in `src/config/routes.js`:

```js
'users': { roles: ['admin'], action: (request) => UsersController.index(request) },
```

Controllers receive the signed-in person as `request.user`, including `request.user.role`.
