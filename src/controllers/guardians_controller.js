const GuardiansController = {
  add(request) {
    const everyone = Person.all();
    const kid = everyone.find(({ id, type }) => id === request.params.kid && type === 'kid' && canEditPerson_(id));
    if (!kid) return render_('errors/not_found', { title: t_('errors.notFound') });
    const taken = [kid.id, ...Guardianship.where({ kid_id: kid.id }).map((link) => link.guardian_id)];
    const people = everyone
      .filter(({ id, type }) => type !== 'kid' && !taken.includes(id) && canSeeDetails_(id))
      .sort(byName_)
      .map(({ id, name, whatsapp }) => ({ value: id, label: whatsapp ? `${name} (${phoneText_(whatsapp)})` : name }));
    return render_('guardians/new', { title: t_('guardians.add'), kid, people, isFirst: taken.length === 1 });
  },

  edit(request) {
    const link = Guardianship.find(request.params.id);
    if (!link || !canEditPerson_(link.kid_id)) return render_('errors/not_found', { title: t_('errors.notFound') });
    const names = namesById_(Person);
    return render_('guardians/edit', {
      title: t_('guardians.edit'), link, kidName: names[link.kid_id], guardianName: names[link.guardian_id],
    });
  },

  /** Links someone who is already in the app, or a new person, to a kid. */
  create(request) {
    const { kid_id, guardian_id, name, whatsapp, relationship, main } = request.params;
    return withLock_(() => {
      const kid = Person.find(kid_id);
      requireAccess_(kid && kid.type === 'kid' && canEditPerson_(kid_id));
      const others = Guardianship.where({ kid_id });
      const isMain = !others.length || String(main) === 'true';

      // Checks everything first, so a mistake can't leave a new person without a link.
      const errors = {};
      if (!Guardianship.columns.relationship.choices.includes(relationship)) errors.relationship = t_('problems.required');
      if (guardian_id) {
        requireAccess_(canSeeDetails_(guardian_id));
        if (name) errors.name = t_('problems.oneGuardian');
        if (whatsapp) errors.whatsapp = t_('problems.oneGuardian');
      } else {
        if (!name) errors.name = t_('problems.newOrExisting');
        if (isMain && !whatsapp) errors.whatsapp = t_('problems.mainNeedsPhone');
      }
      if (Object.keys(errors).length) throw validationError_('Guardianship', errors);

      const guardian = guardian_id ? { id: guardian_id } : Person.create({ type: 'adult', name: properName_(name), whatsapp });
      const link = Guardianship.create({ kid_id, guardian_id: guardian.id, relationship, main: isMain });
      if (isMain) keepOneMain_(link);
      return {
        message: t_('guardians.added'),
        links: [backToPerson_(kid), { label: t_('common.addAnother'), url: urlFor_('guardians/new', { kid: kid.id }) }],
      };
    });
  },

  save(request) {
    const { id, relationship, main } = request.params;
    return withLock_(() => {
      const link = Guardianship.find(id);
      requireAccess_(link && canEditPerson_(link.kid_id));
      // To change the main guardian, choose another one. There is always one.
      const saved = Guardianship.update(id, { relationship, main: link.main || String(main) === 'true' });
      if (saved.main) keepOneMain_(saved);
      return { message: t_('common.changesSaved'), links: [backToPerson_(Person.find(link.kid_id))] };
    });
  },

  /** Removes the link only. The guardian's own record stays. */
  remove(request) {
    return withLock_(() => {
      const link = Guardianship.find(request.params.id);
      requireAccess_(link && canEditPerson_(link.kid_id));
      if (link.main && Guardianship.where({ kid_id: link.kid_id }).length > 1) {
        throw namedError_('Refused', t_('guardians.chooseMainFirst'));
      }
      Guardianship.delete(link.id);
      return { message: t_('guardians.removed'), links: [backToPerson_(Person.find(link.kid_id))] };
    });
  },
};

function keepOneMain_(link) {
  Guardianship.where({ kid_id: link.kid_id, main: true })
    .filter(({ id }) => id !== link.id)
    .forEach(({ id }) => Guardianship.update(id, { main: false }));
}

function backToPerson_(person) {
  return { label: t_('people.backTo', { name: person.name }), url: urlFor_('people/show', { id: person.id }) };
}
