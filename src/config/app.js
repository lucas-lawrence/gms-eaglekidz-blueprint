/** App-wide settings. Controllers and views can read these. */
const APP = {
  name: 'GMS Eaglekidz Blueprint',

  /** A file name in src/views/themes, without .html. */
  theme: 'floating-pill',

  /**
   * true:  only active people in the `users` tab can open the app.
   * false: no user check, and no `users` or `roles` tabs. Suits simple dashboards.
   *
   * Who can sign in is set in src/appsscript.json:
   *
   *   Any Google account, including Gmail (default):
   *     "access": "ANYONE", "executeAs": "USER_ACCESSING"
   *     The app runs as each visitor, so also share the Sheet with them.
   *
   *   Company accounts only (needs Google Workspace):
   *     "access": "DOMAIN", "executeAs": "USER_DEPLOYING"
   *     The app runs as you, so the Sheet can stay private.
   */
  requireUser: true,
};
