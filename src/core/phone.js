/**
 * Reads a phone number that someone typed with its country code, such as
 * '+62 812-3456-7890'. Returns { country: 'ID', code: '62', national: '81234567890' },
 * or throws an error whose message follows the field's label.
 *
 * It checks that the number can exist in that country, not that someone answers it.
 */
function readPhone_(value) {
  // Numbers copied from chats and contacts bring spaces, dashes and invisible marks.
  const text = String(value).replace(/[\s().\-\u2010-\u2015\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '');
  if (!text.startsWith('+')) throw new Error(t_('problems.phoneCode'));
  const digits = text.slice(1);
  if (!/^\d*$/.test(digits)) throw new Error(t_('problems.phoneDigits'));

  // No country code is the start of another one, so only one can match.
  const code = [1, 2, 3].map((length) => digits.slice(0, length)).find((start) => hasOwn_(PHONE_COUNTRIES_, start));
  if (!code) throw new Error(t_('problems.phoneCountry'));

  const typed = digits.slice(code.length);
  // Many people keep the 0 used inside their country, as in +62 0812.
  for (const national of [typed, typed.replace(/^0/, '')]) {
    const match = Object.entries(PHONE_COUNTRIES_[code]).find(([, pattern]) => new RegExp(`^(?:${pattern})$`).test(national));
    if (match) return { country: match[0], code, national };
  }
  throw new Error(t_('problems.phoneNumber', { code: `+${code}` }));
}

/** The one format for saving a number: '+6281234567890'. */
function savedPhone_(value) {
  const { code, national } = readPhone_(value);
  return `+${code}${national}`;
}

/**
 * Gives a number typed straight into the Sheet the same format. Sheets drops the
 * + unless the cell is text. A number that isn't valid stays as it is.
 */
function phoneFromCell_(cell) {
  const text = String(cell).trim();
  try {
    return savedPhone_(/^[1-9]/.test(text) ? `+${text}` : text);
  } catch (error) {
    return text;
  }
}

/** '+6281234567890' -> '+62 812 3456 7890'. Anything that isn't a valid number stays as it is. */
function phoneText_(value) {
  try {
    const { code, national } = readPhone_(value);
    return `+${code} ${groupDigits_(national)}`;
  } catch (error) {
    return String(value);
  }
}

/** The same with the country's flag in front, for showing in a list. */
function phoneWithFlag_(value) {
  try {
    return `${flag_(readPhone_(value).country)} ${phoneText_(value)}`;
  } catch (error) {
    return String(value);
  }
}

function groupDigits_(digits) {
  const sizes = { 7: [3, 4], 8: [4, 4], 9: [3, 3, 3], 10: [3, 3, 4], 11: [3, 4, 4], 12: [4, 4, 4] }[digits.length];
  if (!sizes) return digits;
  let start = 0;
  return sizes.map((size) => digits.slice(start, (start += size))).join(' ');
}

/** 'ID' -> the flag of Indonesia. A flag is the two letters written in special characters. */
function flag_(country) {
  return String.fromCodePoint(...Array.from(country, (letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}

/**
 * What the browser needs to show a flag while someone types: the country of each
 * code. Codes that countries share, such as +1, also have the rules to tell them apart.
 */
function phoneFlagsJson_() {
  const flags = Object.entries(PHONE_COUNTRIES_).map(([code, countries]) => {
    const names = Object.keys(countries);
    return [code, names.length === 1 ? names[0] : countries];
  });
  return JSON.stringify(Object.fromEntries(flags)).replace(/</g, '\\u003c');
}
