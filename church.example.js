/**
 * Your church's own settings.
 *
 * Copy this file to src/config/church.js and change the values there:
 *
 *   cp church.example.js src/config/church.js
 *
 * Git ignores the copy, so there is nothing to commit, and updates to the app
 * never overwrite it. Run `clasp push` after a change.
 */
Object.assign(APP, {
  /** Shown at the top of every page and in the emails with sign-in codes. */
  name: 'GMS Eaglekidz Example Town',

  /**
   * 'singapore', 'indonesia' or 'other'. New addresses start with it, and it
   * decides which areas and schools are suggested. See docs/guides/countries.md.
   */
  country: 'other',

  /**
   * Decides what day it is. Use a name from the "TZ identifier" column of
   * https://en.wikipedia.org/wiki/List_of_tz_database_time_zones, such as 'Asia/Jakarta'.
   */
  timeZone: 'Etc/UTC',

  /**
   * Languages people can choose under their avatar: 'en' and 'id'. The first is
   * used until someone chooses. List only one to hide the choice.
   */
  languages: ['en', 'id'],

  /**
   * The first CG code of each class, such as 'KV01' or 'KV C01'. The app continues
   * the numbers in the same style. For a class that isn't listed, the first code is
   * typed in the form.
   */
  firstGroupCodes: { allstars: 'KA01', super_trooper: 'KS01', voltage: 'KV01' },

  /** A healthy CG multiplies, so it becomes two, within this many months of starting or of the last time. */
  multiplyWithinMonths: 24,

  /**
   * With this many people, the app asks a CG's leaders if it is ready to multiply.
   * That includes the CG Leader, but not the tandem. It is a question and not a
   * rule, so the CG still counts as healthy.
   */
  multiplyAtPeople: 10,

  /** setupDatabase adds these once, while there are none. After that, change them in the app. */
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
});
