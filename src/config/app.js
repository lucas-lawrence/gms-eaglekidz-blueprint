/**
 * App-wide settings. Controllers and views can read these.
 *
 * Setting up a church? Don't change this file. Each church has its own values in
 * src/config/church.js, which Git ignores. Copy church.example.js to make it.
 */
const APP = {
  // --- Each church's own values, replaced by src/config/church.js ---

  name: 'GMS Eaglekidz Blueprint',

  // Every church has to choose these two, so the app doesn't start without them.
  country: null,
  timeZone: null,

  // For what these mean, see church.example.js.
  languages: ['en', 'id'],
  firstGroupCodes: { allstars: 'KA01', super_trooper: 'KS01', voltage: 'KV01' },
  multiplyWithinMonths: 24,
  multiplyAtPeople: 10,
  firstMinistries: [
    { name: 'Singer' },
    { name: 'Host' },
    { name: 'Multi Media' },
    { name: 'Service Production' },
    { name: 'Dance' },
    { name: 'Usher' },
    { name: 'Musician' },
    { name: 'Preacher', ministers_only: true },
    { name: 'SIC (Service in Charge)', ministers_only: true },
  ],

  // --- The same for every church ---

  /**
   * true: anyone can look around without signing in, nothing can be saved, and
   * only the example records are shown. Keep this false. scripts/release-demo.js
   * switches it on, only for the public demo. See docs/guides/demo.md.
   */
  demo: false,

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
