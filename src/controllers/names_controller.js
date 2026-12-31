/** Puts capital first letters in the names that were saved without them. See properName_. */
const NamesController = {
  index() {
    return render_('people/names', { title: t_('names.title'), fixes: nameFixes_() });
  },

  /** Fields: `fix:<id>` is the tick and `name:<id>` the name that was shown. */
  save({ params }) {
    const ids = Object.keys(params).filter((key) => key.startsWith('fix:') && String(params[key]) === 'true').map((key) => key.slice(4));
    if (!ids.length) throw namedError_('Refused', t_('names.noneTicked'));
    return withLock_(() => {
      const fixes = nameFixes_().filter(({ person }) => ids.includes(person.id));
      // Only what the visitor saw and agreed to.
      if (fixes.length !== ids.length || fixes.some(({ person, name }) => params[`name:${person.id}`] !== name)) throw namedError_('Refused', t_('names.changedMeanwhile'));

      Person.updateAll(fixes.map(({ person, name }) => [person.id, { name }]));
      Address.updateAll(homeNameChanges_(Object.fromEntries(fixes.map(({ person, name }) => [person.name, name]))));
      return { message: t_('names.saved', { count: fixes.length }), links: [{ label: t_('people.back'), url: urlFor_('people') }] };
    });
  },
};
