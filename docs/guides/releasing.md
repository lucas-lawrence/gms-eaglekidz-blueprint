# Release a new version

This is for a church's own app. The blueprint's link is a [public demo](demo.md), with its own script.

Users open a URL ending in `/exec`, which stays on a fixed version until you release again.

**First release:** check [who can sign in](users-and-access.md#settings). Change those settings in `src/appsscript.json`, not in the online editor, because `clasp push` replaces the online settings. Then push and create the deployment:

```bash
clasp push
clasp create-deployment --description "First release"
clasp open-web-app <deploymentId>
```

With `requireUser: false` and `USER_DEPLOYING`, everyone allowed by `access` can see what the app shows. Only use that combination for data they may all see.

**Later releases:** update the same deployment so the URL stays the same.

```bash
clasp push
clasp list-deployments
clasp update-deployment <deploymentId> --description "What changed"
```

Creating a new deployment instead gives you a new URL.
