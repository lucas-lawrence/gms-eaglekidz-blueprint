/**
 * The first CG code of each class. Every local church can choose its own, such
 * as 'KV01' or 'KV C01'. The app continues the numbers and keeps the same style.
 * A class that isn't listed needs its first code typed in the form.
 */
const FIRST_GROUP_CODES = {
  allstars: 'KA01',
  super_trooper: 'KS01',
  voltage: 'KV01',
};

/** A healthy CG multiplies, so it becomes two, within this many months of starting or of the last time. */
const MULTIPLY_WITHIN_MONTHS = 24;

/**
 * With this many people, the app asks a CG's leaders if it is ready to multiply.
 * That includes the CG Leader, but not the tandem. It is a question and not a
 * rule, so the CG still counts as healthy.
 */
const MULTIPLY_AT_PEOPLE = 10;
