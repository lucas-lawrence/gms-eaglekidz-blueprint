/** Finds people who are already in the app, so that importing a list never adds someone twice. */

/** The same name, and the same birthday unless one of them has none. */
function isSamePerson_(a, b) {
  if (!a.name || !b.name || nameKey_(a.name) !== nameKey_(b.name)) return false;
  return !a.born_on || !b.born_on || a.born_on === b.born_on;
}

/**
 * Someone in the app who may be the same person: { text, other, canBeOther }, or null.
 * They are skipped until the visitor says otherwise, because adding a missing person
 * later is easier than finding and merging two records of one person.
 */
function findLookalike_(person, everyone) {
  const same = (column, other) => Boolean(person[column]) && nameKey_(String(person[column])) === nameKey_(String(other[column] || ''));
  const hasOtherBirthday = (other) => Boolean(person.born_on && other.born_on && person.born_on !== other.born_on);
  // A kid can have the same first name as an adult, and a parent's number or email.
  const isAlike = (other) => (other.type === 'kid') === (person.type === 'kid');
  const isAdults = (other) => person.type !== 'kid' && other.type !== 'kid';
  const isParent = (other) => person.type === 'minister' && other.type === 'adult';
  const reasons = [
    ['imports.sameNij', (other) => same('nij', other)],
    ['imports.sameNameParent', (other) => isParent(other) && same('name', other)],
    ['imports.sameName', (other) => same('name', other)],
    ['imports.sameEmail', (other) => isAdults(other) && same('email', other)],
    ['imports.samePhone', (other) => isAdults(other) && same('whatsapp', other)],
    ['imports.similarName', (other) => isAlike(other) && !hasOtherBirthday(other) && isPartOfName_(person.name, other.name)],
  ];
  for (const [text, matches] of reasons) {
    const other = everyone.find(matches);
    if (!other) continue;
    const phone = other.whatsapp ? phoneText_(other.whatsapp) : t_('imports.noPhone');
    // Two people can't have the same NIJ.
    return { text: t_(text, { name: other.name, phone }), other, canBeOther: text !== 'imports.sameNij' };
  }
  return null;
}

/** Whether every word of the shorter name is in the longer one, in any order: 'Kim Lee' and 'Lee Kim Ann'. */
function isPartOfName_(a, b) {
  const [shorter, longer] = [a, b].map((name) => String(name || '').split(/\s+/).map(nameKey_).filter(Boolean)).sort((x, y) => x.length - y.length);
  return shorter.length > 0 && shorter.every((word) => longer.includes(word));
}
