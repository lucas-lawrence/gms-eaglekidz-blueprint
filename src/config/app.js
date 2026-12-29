/** App-wide settings. Controllers and views can read these. */
const APP = {
  name: 'GMS Eaglekidz Blueprint',

  /**
   * The country your church is in: 'singapore', 'indonesia' or 'other'. New
   * addresses start with it, and it decides which areas and schools are suggested.
   * See docs/guides/countries.md. Set the time zone in src/appsscript.json too.
   */
  country: 'singapore',

  /**
   * Languages people can choose under their avatar, from src/config/languages.js.
   * The first is used until someone chooses. List only one to hide the choice.
   */
  languages: ['en', 'id'],

  /** A file name in src/views/themes, without .html. */
  theme: 'floating-pill',

  /**
   * true:  only active people in the `users` tab can open the app.
   * false: no user check, and no `users` or `roles` tabs. Suits simple dashboards.
   */
  requireUser: true,

  /**
   * How the app learns who someone is. Each choice needs matching settings in
   * src/appsscript.json. See docs/guides/users-and-access.md.
   *
   *   'email_code': any Google account, and the Sheet stays private. People enter
   *     a code sent to their email about every 30 days.
   *     "access": "ANYONE", "executeAs": "USER_DEPLOYING"
   *
   *   'google': nothing extra to do, but with Gmail accounts the Sheet must be
   *     shared with everyone who uses the app, and they can open all of it.
   *     "access": "ANYONE", "executeAs": "USER_ACCESSING"
   */
  signIn: 'email_code',
};
