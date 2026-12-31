/** Words inside a name that are written small: 'Ahmad bin Ali', 'Ravi s/o Kumar'. */
const SMALL_NAME_WORDS_ = ['bin', 'binte', 'binti', 'bte', 's/o', 'd/o', 'a/l', 'a/p'];
/** These are small in some names and not in others, so they stay as typed: 'Anna van Dam', 'Le Thi Van'. */
const MAYBE_SMALL_NAME_WORDS_ = ['de', 'del', 'della', 'der', 'den', 'van', 'von', 'la', 'da', 'dos', 'di', 'du', 'al', 'el'];

/**
 * A person's name with capital first letters: 'kim LEE' -> 'Kim Lee'. Only words
 * typed in all small or all capital letters change, so 'RuoXi', 'McDonald' and
 * initials such as 'Kim AS' stay as they are.
 */
function properName_(name) {
  const text = tidyName_(name);
  const isShouted = text === text.toUpperCase() && /\p{L}{3}/u.test(text);
  const isMixed = text !== text.toUpperCase() && text !== text.toLowerCase();
  return text.split(' ').map((word, index) => {
    const small = word.toLowerCase();
    if (index && SMALL_NAME_WORDS_.includes(small)) return small;
    if (index && isMixed && word === small && MAYBE_SMALL_NAME_WORDS_.includes(small)) return word;
    // Each part of 'mary-ann', "o'brien" and '(ethan)' has its own capital, but not the s in "kim's".
    return word.replace(/\p{L}[\p{L}\p{M}]*/gu, (part, at) => {
      if (part === part.toLowerCase()) return at && /['’]/.test(word[at - 1]) && part.length < 3 ? part : capitalised_(part);
      return part === part.toUpperCase() && !isInitials_(part, isShouted) ? capitalised_(part) : part;
    });
  }).join(' ');
}

/** Whether capital letters are meant: 'JJ', 'III', or two letters in a name that isn't all capitals. 'NG' is a family name. */
function isInitials_(letters, isShouted) {
  if (letters === 'NG') return false;
  if (letters.length === 2) return !isShouted || !/[AEIOUY]/.test(letters);
  return letters.length === 1 || /^I{3}$/.test(letters);
}

function capitalised_(word) {
  const [first, ...rest] = word;
  return first.toUpperCase() + rest.join('').toLowerCase();
}

/** Saved people whose name needs other capitals: [{ person, name }]. Nothing is changed here. */
function nameFixes_() {
  return Person.all().map((person) => ({ person, name: properPersonName_(person.name) }))
    .filter(({ person, name }) => name && name !== person.name)
    .sort((a, b) => byName_(a.person, b.person));
}

/** Like properName_, but keeps the words the app wrote itself: 'Guardian of kim lee' -> 'Guardian of Kim Lee'. */
function properPersonName_(name) {
  const text = String(name || '');
  for (const language of Object.keys(LANGUAGES)) {
    const [before, after] = findText_(language, 'guardians.forKid').split('{name}');
    if (before && text.startsWith(before) && text.endsWith(after)) return before + properName_(text.slice(before.length, text.length - after.length)) + after;
  }
  return properName_(text);
}

/**
 * Homes that were named after someone by the app, with their new name:
 * [[addressId, { name }]]. `names` has the new name of each person by their old one.
 */
function homeNameChanges_(names) {
  const homes = {};
  Object.keys(LANGUAGES).forEach((language) => {
    const text = findText_(language, 'addresses.home');
    Object.entries(names).forEach(([old, name]) => { homes[fillText_(text, { name: old })] = fillText_(text, { name }); });
  });
  return Address.all().filter(({ name }) => hasOwn_(homes, name)).map(({ id, name }) => [id, { name: homes[name] }]);
}
