/**
 * One time a CG multiplied: it became two, and one part went on as a new CG.
 * `new_group_id` is empty for an old date, when the new CG isn't in the app.
 */
const Multiplication = defineModel_('Multiplication', {
  columns: {
    group_id: { type: 'string', required: true, references: 'ConnectGroup' },
    new_group_id: { type: 'string', references: 'ConnectGroup' },
    multiplied_on: { type: 'date', required: true },
  },

  validate(record) {
    const { id, group_id, new_group_id, multiplied_on } = record;
    const errors = {};
    const { started_on } = ConnectGroup.find(group_id);
    if (multiplied_on > today_()) errors.multiplied_on = t_('problems.future');
    else if (started_on && multiplied_on < started_on) errors.multiplied_on = t_('problems.beforeGroup', { date: display_('date', started_on) });

    const others = Multiplication.all().filter((other) => other.id !== id);
    if (!new_group_id) {
      const isRepeat = others.some((other) => other.group_id === group_id && other.multiplied_on === multiplied_on);
      if (isRepeat && !errors.multiplied_on) errors.multiplied_on = t_('problems.taken');
    } else if (others.some((other) => other.new_group_id === new_group_id)) {
      errors.new_group_id = t_('problems.cameFromAnother');
    } else if (cameFrom_(group_id, new_group_id, others)) {
      errors.new_group_id = t_('problems.multiplicationLoop');
    }
    return errors;
  },
});

/** Whether a CG is another one, or came from it through any number of multiplications. */
function cameFrom_(groupId, ancestorId, multiplications) {
  const parents = new Map(multiplications.map(({ new_group_id, group_id }) => [new_group_id, group_id]));
  const passed = new Set();
  let id = groupId;
  while (id && id !== ancestorId && !passed.has(id)) {
    passed.add(id);
    id = parents.get(id);
  }
  return id === ancestorId;
}

/**
 * Whether a CG multiplies often enough. The time starts again each time it does:
 * - status: 'healthy', 'due' (time to multiply) or 'unknown' (no dates yet)
 * - multipliedOn: the last time, or null
 * - months: full months since then, or since it started
 * - multiplyBy: the day it stops being healthy
 */
function groupHealth_({ id, started_on }, multiplications) {
  const today = today_();
  const multipliedOn = multiplications.filter(({ group_id }) => group_id === id).map(({ multiplied_on }) => multiplied_on).sort().pop() || null;
  const since = multipliedOn || started_on;
  if (!since) return { status: 'unknown', multipliedOn, months: null, multiplyBy: null };
  const multiplyBy = addMonths_(since, APP.multiplyWithinMonths);
  return { status: multiplyBy <= today ? 'due' : 'healthy', multipliedOn, months: monthsBetween_(since, today), multiplyBy };
}

/**
 * Whether a CG has enough people to ask if it can multiply: { count, nextLeaders },
 * or null. `places` is everyone in it now: [{ person, role }]. The next leaders
 * are its Sponsors and above who don't lead it yet.
 */
function readyToMultiply_(places) {
  const people = places.filter(({ role }) => role !== 'tandem');
  if (people.length < APP.multiplyAtPeople) return null;
  const nextLeaders = people.filter(({ person, role }) => role === 'member' && hasPosition_(person, 'sponsor')).map(({ person }) => person);
  return { count: people.length, nextLeaders: nextLeaders.sort(byName_) };
}

/** What filters look for in a health cell, such as 'Healthy|Ready to multiply?'. */
function healthFilter_({ health, ready }) {
  return [t_(`groups.health.${health.status}`), ready ? t_('groups.ready.short') : ''].filter(Boolean).join('|');
}
