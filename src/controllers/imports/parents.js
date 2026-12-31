/** Parents in a pasted list of kids. Siblings share a parent, found by the WhatsApp number. */

/**
 * The parents in one row: [{ key, name, whatsapp, relationship, notes }], the main one
 * first. `cells` has the row's text by column key. Anything a person should look at is
 * added to `checks`.
 */
function readParents_(cells, checks, usual) {
  const parents = ['parent', 'mother', 'father'].flatMap((who) => {
    const names = splitList_(cells[`${who}_name`]).map(properName_);
    const numbers = [];
    splitList_(cells[`${who}_phone`]).forEach((text) => {
      try {
        numbers.push({ text, value: readImportPhone_(text) });
      } catch (error) {
        checks.push(t_('imports.parentPhone', { value: text }));
      }
    });
    if (!names.length && !numbers.length) return [];
    if (!names.length) names.push(t_('guardians.forKid', { name: cells.name }));
    const hint = (text) => ['mother', 'father'].find((word) => PARENT_WORDS_[word].test(text || ''));
    const extra = numbers.slice(names.length).map(({ value }) => phoneText_(value));
    if (names.length > 1) checks.push(t_('imports.twoParents', { names: names.join(', ') }));
    if (extra.length) checks.push(t_('imports.otherPhones', { phones: extra.join(', '), name: names[0] }));
    return names.map((name, index) => {
      const number = numbers[index];
      // Two names in one box don't say who is who.
      const known = who !== 'parent' ? who : hint(name) || hint(number && number.text) || (names.length > 1 ? 'parent' : readRelationship_(cells.relationship));
      return {
        name, whatsapp: number ? number.value : null, relationship: known || usual, isSure: Boolean(known),
        notes: !index && extra.length ? t_('imports.otherPhonesNote', { phones: extra.join(', ') }) : null,
      };
    });
  });
  // The main one needs a number.
  parents.sort((a, b) => Number(!a.whatsapp) - Number(!b.whatsapp));
  if (parents.length && !parents[0].whatsapp) {
    checks.push(t_('imports.noParentPhone', { name: parents[0].name }));
    return [];
  }
  if (!parents.length) checks.push(t_('imports.noParent'));
  return parents.map((parent) => ({ ...parent, key: parent.whatsapp || `${parents[0].whatsapp} ${nameKey_(parent.name)}` }));
}

/** 'Ana & Budi' and '9123 4567/9765 4321' have two each. */
function splitList_(cell) {
  return String(cell || '').split(/\s*[&/;,]\s*|\s+(?:and|dan)\s+/i).map(tidyName_).filter((text) => text && !isBlankCell_(text));
}

function readRelationship_(cell) {
  if (!cell) return '';
  const word = ['mother', 'father'].find((name) => PARENT_WORDS_[name].test(cell));
  if (word) return word;
  return Guardianship.columns.relationship.choices.find((value) => APP.languages
    .some((language) => nameKey_(findText_(language, `choices.relationship.${value}`)) === nameKey_(cell))) || '';
}

/**
 * One record for each parent, however many kids they have: { key: { ...parent, id } }.
 * `id` is set for someone who is already in the app, such as a minister.
 */
function joinParents_(kids, everyone, params) {
  const { choices } = Guardianship.columns.relationship;
  const joined = {};
  kids.flatMap(({ parents }) => parents).forEach((parent) => {
    const known = joined[parent.key];
    // The longest name says the most: 'Lina' and 'Lina Example'.
    if (known) {
      if (parent.name.length > known.name.length) known.name = parent.name;
      known.notes = known.notes || parent.notes;
      if (parent.isSure && !known.isSure) Object.assign(known, { relationship: parent.relationship, isSure: true });
      return;
    }
    const existing = parent.whatsapp ? everyone.find(({ type, whatsapp }) => type !== 'kid' && whatsapp === parent.whatsapp) : null;
    joined[parent.key] = {
      ...parent, id: existing ? existing.id : null, existing: existing ? existing.name : '',
    };
  });
  // What was chosen on the page comes before anything the list says.
  Object.values(joined).forEach((parent) => {
    const choice = params[`relation:${parent.key}`];
    if (choices.includes(choice)) parent.relationship = choice;
  });
  return joined;
}
