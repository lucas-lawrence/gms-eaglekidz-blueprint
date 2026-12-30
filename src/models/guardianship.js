/** Links a kid to one of their guardians. Both are a Person. */
const Guardianship = defineModel_('Guardianship', {
  columns: {
    kid_id: { type: 'string', required: true, references: 'Person' },
    guardian_id: { type: 'string', required: true, references: 'Person' },
    relationship: { type: 'string', required: true, choices: ['mother', 'father', 'parent', 'grandparent', 'aunt_or_uncle', 'sibling', 'legal_guardian', 'other'] },
    main: { type: 'boolean', default: false },
  },

  validate(link) {
    if (link.kid_id === link.guardian_id) return { guardian_id: t_('problems.ownGuardian') };
    const isRepeat = Guardianship.where({ kid_id: link.kid_id, guardian_id: link.guardian_id }).some(({ id }) => id !== link.id);
    if (isRepeat) return { guardian_id: t_('problems.alreadyGuardian') };
    if (link.main && !Person.find(link.guardian_id).whatsapp) return { guardian_id: t_('problems.guardianNeedsPhone') };
    return {};
  },
});
