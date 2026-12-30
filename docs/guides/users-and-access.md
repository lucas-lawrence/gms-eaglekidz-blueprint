# Users and access

The app looks up each visitor's email in the `users` tab. There are no passwords to store. Someone who is not listed, or whose `active` value is not `TRUE`, can't get in.

## How people sign in

This app uses `signIn: 'email_code'` in `src/config/app.js`:

1. Someone opens the app while signed in to any Google account, and enters the email address the app has for them.
2. If they are an active user, they get an email with a 6-digit code. It works once, for 10 minutes.
3. The app remembers their Google account for up to 30 days. It can ask again sooner, because Google changes the key it uses to recognise them every 30 days.

**The Sheet stays private.** The app runs as the Google account that deployed it, so nobody else needs access to the Sheet. Don't share it with people who only use the app.

- **The sender is the account that deployed the app.** Use an account that belongs to the ministry, not to one person. A Gmail account can email [100 people a day](https://developers.google.com/apps-script/guides/services/quotas).
- **The account that deployed the app needs no code,** because Google tells the app who it is.
- **Wrong codes:** a code stops working after 5 wrong tries. Each visitor and each address can ask for 5 codes an hour.
- **Switching accounts:** the avatar menu lists the accounts someone has signed in to, up to 5. They can switch without a new code, or choose **Use another account** to add one. This works whichever Google account the browser uses, so the owner can also try the app as someone else.
- **Unknown addresses** see the same message as known ones, so the page doesn't show who uses the app.
- **Shared accounts:** the app can't tell who made a change. Never make one an admin. When someone who knows the password leaves, change the password first. Then turn the user **off** in the app, save, and turn it **on** again. This signs out everyone who was using it.
- **Up to 30 requests can run at once** for the whole app, because they all run as one account.

### Settings

`signIn` and the `webapp` section of `src/appsscript.json` must match:

| | Emailed code (this app) | Google only, with Gmail | Google only, one Workspace |
|---|---|---|---|
| `signIn` | `'email_code'` | `'google'` | `'google'` |
| `access` | `ANYONE` | `ANYONE` | `DOMAIN` |
| `executeAs` | `USER_DEPLOYING` | `USER_ACCESSING` | `USER_DEPLOYING` |
| Who can open the Sheet | Only its owner | **Everyone who uses the app** | Only its owner |

If you change to `'google'`, also delete `src/core/mail.js`. Otherwise Google asks for permission to send email, which the app no longer needs.

## Add a user

1. Open the person's page and choose **Give access to the app**, which fills in their details. To add several at once, open **Users** and choose **Add users**. Type or paste their emails, choose a role for each, and check who each email belongs to. An email that isn't in People works too, without a name. Only admins see these.
2. Send them the link to the released app, which ends in `/exec`. Adding someone doesn't email them. They get a code when they enter their address on the sign-in page. Don't share the Sheet with them.

To stop someone using the app, edit them and turn **Active** off. This keeps their row, so other records can still point to it. It takes effect at once, even if they are signed in. The app always keeps at least one active admin.

Any admin can manage users in the app.

## Limit a page to a role

Add `roles` to its line in `src/config/routes.js`:

```js
'users': { roles: ['admin'], action: (request) => UsersController.index(request) },
```

To let other people in by a rule, add `allow`. It gets the signed-in user and returns true or false:

```js
'tasks': { roles: ['admin'], allow: (user) => ownsTasks_(user), action: (request) => TasksController.index(request) },
```

This only decides who can open the page. If people may see some records and not others, the controller also has to check each record. This app does that with the functions in `src/config/access.js`.

Controllers receive the signed-in person as `request.user`, including `request.user.role`.
