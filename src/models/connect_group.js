/**
 * A Connect Group (CG). Its code, such as KV01, is also its name: "CG KV01".
 * Each local church chooses its own codes, so almost any short text is allowed.
 */
const ConnectGroup = defineModel_('ConnectGroup', {
  columns: {
    code: { type: 'string', required: true, unique: true, pattern: /^[\p{L}\d][\p{L}\d .\/-]{0,19}$/u },
    class: { type: 'string', required: true, choices: ['little_eagle', 'allstars', 'super_trooper', 'voltage'] },
    coach_id: { type: 'string', references: 'Person' },
    address_id: { type: 'string', references: 'Address' },
    online: { type: 'boolean', default: false },
    meeting_day: { type: 'string', choices: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] },
    meeting_time: { type: 'string', pattern: /^([01]\d|2[0-3]):[0-5]\d$/ },
    started_on: { type: 'date' },
    active: { type: 'boolean', default: true },
    notes: { type: 'string' },
  },
  label: (group) => groupName_(group),

  validate(group, previous) {
    const errors = {};
    const coach = group.coach_id && Person.find(group.coach_id);
    if (coach && (!previous || previous.coach_id !== group.coach_id) && !hasPosition_(coach, 'coach')) {
      errors.coach_id = t_('problems.needsCoach');
    }
    if (ConnectGroup.all().some(({ id, code }) => id !== group.id && groupCodeKey_(code) === groupCodeKey_(group.code))) {
      errors.code = t_('problems.taken');
    }
    if (group.started_on > today_()) errors.started_on = t_('problems.future');
    if (!previous) return errors;

    const first = Multiplication.where({ group_id: group.id }).map(({ multiplied_on }) => multiplied_on).sort()[0];
    if (first && group.started_on > first && !errors.started_on) errors.started_on = t_('problems.afterMultiplied', { date: display_('date', first) });

    const members = GroupMembership.where({ group_id: group.id, role: 'member' }).filter(isCurrent_);
    if (!group.active && members.length) errors.active = t_('problems.groupHasMembers');
    if (group.class !== previous.class && members.length) errors.class = t_('problems.groupClassInUse');
    return errors;
  },
});

/** Where a CG meets, in short: 'Online', the name of the place, or both. */
function groupPlace_(group, address) {
  return [group.online ? t_('groups.online') : '', address ? address.name : ''].filter(Boolean).join(', ');
}

function groupName_(group) {
  return `CG ${group.code}`;
}

/** What someone is in a CG, in a few letters: 'CGL KV01'. `role` can also be 'coach'. */
function groupLabel_(role, group) {
  return t_(`groups.labels.${role}`, { code: group.code });
}

/** Everyone's current places in CGs by person id: { <id>: [{ label: 'CGL KV01', name: 'CG KV01', code }] }. */
function groupLabels_() {
  const groups = Object.fromEntries(ConnectGroup.all().map((group) => [group.id, group]));
  const labels = {};
  const add = (personId, role, group) => {
    if (!group) return;
    (labels[personId] = labels[personId] || []).push({ label: groupLabel_(role, group), name: groupName_(group), code: group.code });
  };
  GroupMembership.all().filter(isCurrent_).forEach(({ person_id, group_id, role }) => add(person_id, role, groups[group_id]));
  Object.values(groups).filter(({ active, coach_id }) => active && coach_id).forEach((group) => add(group.coach_id, 'coach', group));
  return labels;
}

/** For data-filter, so that choosing "CG KV01" finds its members, leaders and coach. */
function groupFilter_(labels) {
  return Array.from(new Set(labels.map(({ name }) => name))).join('|');
}

/** What makes two codes the same: 'KV C01', 'kv-c01' and 'KVC01' are one code. */
function groupCodeKey_(code) {
  return String(code).toUpperCase().replace(/[\s.\/-]/g, '');
}

/** Splits a code before its last number: 'KV C01' -> { start: 'KV C', number: '01' }. */
function splitGroupCode_(code) {
  const [, start, number] = String(code || '').match(/^(.*?)(\d+)$/) || [];
  return number ? { start, number } : null;
}

/** Puts a number after the same letters, with at least as many digits. */
function numberedCode_({ start, number }, next) {
  return start + String(next).padStart(number.length, '0');
}

/**
 * Tidies a typed code. If it has the same letters as a code that is already used
 * or in APP.firstGroupCodes, it is written the same way: 'cg kv1' -> 'KV01'.
 */
function groupCode_(text, id) {
  const code = String(text || '').trim().toUpperCase().replace(/\s+/g, ' ').replace(/^CG[\s-]*(?=\p{L}.*\d)/u, '');
  const typed = splitGroupCode_(code);
  if (!typed) return code;
  const others = ConnectGroup.all().filter((group) => group.id !== id).map((group) => group.code);
  const same = [...others, ...Object.values(APP.firstGroupCodes)].map(splitGroupCode_)
    .find((known) => known && groupCodeKey_(known.start) === groupCodeKey_(typed.start));
  return same ? numberedCode_(same, Number(typed.number)) : code;
}

/** The code after the newest one in a class, or null if there is nothing to continue from. */
function nextGroupCode_(groupClass) {
  const all = ConnectGroup.all();
  const newest = all.filter((group) => group.class === groupClass).map(({ code }) => splitGroupCode_(code)).filter(Boolean).pop();
  const first = hasOwn_(APP.firstGroupCodes, groupClass) ? splitGroupCode_(APP.firstGroupCodes[groupClass]) : null;
  if (!newest && !first) return null;

  // Another class may use the same letters, so look at every CG.
  const series = newest || first;
  const numbers = all.map(({ code }) => splitGroupCode_(code))
    .filter((known) => known && groupCodeKey_(known.start) === groupCodeKey_(series.start))
    .map(({ number }) => Number(number));
  return numberedCode_(series, numbers.length ? Math.max(...numbers) + 1 : Number(series.number));
}
