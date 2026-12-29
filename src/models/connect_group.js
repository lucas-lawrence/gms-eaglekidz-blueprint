/** A Connect Group (CG). Its code, such as KV01, is also its name: "CG KV01". */
const ConnectGroup = defineModel_('ConnectGroup', {
  columns: {
    code: { type: 'string', required: true, unique: true, pattern: /^[A-Z]{1,6}\d{2,3}$/ },
    class: { type: 'string', required: true, choices: ['little_eagle', 'allstars', 'super_trooper', 'voltage'] },
    coach_id: { type: 'string', references: 'Person' },
    address_id: { type: 'string', references: 'Address' },
    meeting_day: { type: 'string', choices: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] },
    meeting_time: { type: 'string', pattern: /^([01]\d|2[0-3]):[0-5]\d$/ },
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
    if (!previous) return errors;

    const members = GroupMembership.where({ group_id: group.id, role: 'member' }).filter(isCurrent_);
    if (!group.active && members.length) errors.active = t_('problems.groupHasMembers');
    if (group.class !== previous.class && members.length) errors.class = t_('problems.groupClassInUse');
    return errors;
  },
});

function groupName_(group) {
  return `CG ${group.code}`;
}

/** Gives a typed code one format: 'cg kv1' -> 'KV01'. */
function groupCode_(text) {
  const code = String(text || '').toUpperCase().replace(/[\s-]/g, '').replace(/^CG(?=[A-Z]+\d)/, '');
  return code.replace(/^([A-Z]+)(\d)$/, '$10$2');
}

/** The code after the last one in a class, or null if there is nothing to continue from. */
function nextGroupCode_(groupClass) {
  const codes = ConnectGroup.where({ class: groupClass }).map(({ code }) => code)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const [, letters, number] = String(codes.pop() || '').match(/^([A-Z]+)(\d+)$/) || [];
  if (letters) return letters + String(Number(number) + 1).padStart(2, '0');
  return hasOwn_(GROUP_CODE_LETTERS, groupClass) ? `${GROUP_CODE_LETTERS[groupClass]}01` : null;
}
