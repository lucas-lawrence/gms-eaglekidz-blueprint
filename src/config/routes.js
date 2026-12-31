const ADMINS_ = { roles: ['admin'] };
// See src/config/access.js. Their pages and forms also check each CG and person.
const COACHES_ = { roles: ['admin'], allow: () => access_().isCoach };
const LEADERS_ = { roles: ['admin'], allow: () => access_().isLeader };

/**
 * Maps the `page` URL parameter to a controller action.
 *
 *   <app url>                      -> 'home'
 *   <app url>?page=products/show   -> 'products/show'
 *
 * To limit a page to certain roles, use { roles: [...], action: ... }. To also
 * let others in by a rule, add { allow: (user) => true or false }.
 *
 * `demo: false` leaves a page out of the public demo, because it is about accounts.
 * `devOnly: true` leaves it out of every released app, so only the test link has it.
 *
 * Keep the `(request) =>` wrapper. Apps Script loads files one after another,
 * so a controller may not exist yet when this file is read.
 */
const ROUTES = {
  'home': (request) => HomeController.index(request),
  'sign-in': { demo: false, action: (request) => SignInController.index(request) },
  'people': { ...LEADERS_, action: (request) => PeopleController.index(request) },
  'people/show': { ...LEADERS_, action: (request) => PeopleController.show(request) },
  'people/new': { ...COACHES_, action: (request) => PeopleController.add(request) },
  'people/edit': { ...COACHES_, action: (request) => PeopleController.edit(request) },
  'people/import': { ...ADMINS_, demo: false, action: (request) => ImportsController.index(request) },
  'people/names': { ...ADMINS_, action: (request) => NamesController.index(request) },
  'guardians/new': { ...COACHES_, action: (request) => GuardiansController.add(request) },
  'guardians/edit': { ...COACHES_, action: (request) => GuardiansController.edit(request) },
  'groups': { ...LEADERS_, action: (request) => GroupsController.index(request) },
  'groups/show': { ...LEADERS_, action: (request) => GroupsController.show(request) },
  'groups/new': { ...COACHES_, action: (request) => GroupsController.add(request) },
  'groups/edit': { ...COACHES_, action: (request) => GroupsController.edit(request) },
  'groups/members': { ...COACHES_, action: (request) => GroupsController.members(request) },
  'groups/leader': { ...COACHES_, action: (request) => GroupsController.leader(request) },
  'memberships/new': { ...COACHES_, action: (request) => MembershipsController.add(request) },
  'memberships/end': { ...COACHES_, action: (request) => MembershipsController.edit(request) },
  'multiplications/new': { ...COACHES_, action: (request) => MultiplicationsController.add(request) },
  'multiplications/edit': { ...COACHES_, action: (request) => MultiplicationsController.edit(request) },
  'schools': { ...ADMINS_, action: (request) => SchoolsController.index(request) },
  'schools/show': { ...ADMINS_, action: (request) => SchoolsController.show(request) },
  'schools/new': { ...ADMINS_, action: (request) => SchoolsController.add(request) },
  'schools/edit': { ...ADMINS_, action: (request) => SchoolsController.edit(request) },
  'ministries': { ...ADMINS_, action: (request) => MinistriesController.index(request) },
  'ministries/show': { ...ADMINS_, action: (request) => MinistriesController.show(request) },
  'ministries/new': { ...ADMINS_, action: (request) => MinistriesController.add(request) },
  'ministries/edit': { ...ADMINS_, action: (request) => MinistriesController.edit(request) },
  'graduations': { ...COACHES_, action: (request) => GraduationsController.index(request) },
  'graduations/new': { ...COACHES_, action: (request) => GraduationsController.add(request) },
  'addresses': { ...ADMINS_, action: (request) => AddressesController.index(request) },
  'addresses/new': { ...COACHES_, action: (request) => AddressesController.add(request) },
  'addresses/edit': { ...COACHES_, action: (request) => AddressesController.edit(request) },
  'users': { ...ADMINS_, demo: false, action: (request) => UsersController.index(request) },
  'users/show': { ...ADMINS_, demo: false, action: (request) => UsersController.show(request) },
  'users/add': { ...ADMINS_, demo: false, action: (request) => UsersController.addSeveral(request) },
  'users/new': { ...ADMINS_, demo: false, action: (request) => UsersController.add(request) },
  'users/edit': { ...ADMINS_, demo: false, action: (request) => UsersController.edit(request) },
  'example-data': { ...ADMINS_, demo: false, action: (request) => ExampleDataController.index(request) },
  'styleguide': { devOnly: true, action: (request) => StyleguideController.index(request) },
};

/**
 * Actions that save data. A form uses one with <form data-form="users/save">.
 * They are kept apart from pages so that opening a link can never change data.
 * Repeat the `roles` here. Limiting only the page would not protect the form.
 *
 * `signedOut: true` lets anyone who can open the app use a form without signing
 * in. Only the sign-in and language forms need it.
 */
const FORMS = {
  'languages/save': { signedOut: true, action: (request) => LanguagesController.save(request) },
  'sign-in/send': { signedOut: true, action: (request) => SignInController.send(request) },
  'sign-in/check': { signedOut: true, action: (request) => SignInController.check(request) },
  'sign-in/switch': { signedOut: true, action: (request) => SignInController.switchTo(request) },
  'sign-in/out': { signedOut: true, action: (request) => SignInController.signOut(request) },
  'people/save': { ...COACHES_, action: (request) => PeopleController.save(request) },
  'people/import': { ...ADMINS_, action: (request) => ImportsController.run(request) },
  'people/tidy-names': { ...ADMINS_, action: (request) => NamesController.save(request) },
  'guardians/create': { ...COACHES_, action: (request) => GuardiansController.create(request) },
  'guardians/save': { ...COACHES_, action: (request) => GuardiansController.save(request) },
  'guardians/remove': { ...COACHES_, action: (request) => GuardiansController.remove(request) },
  'groups/save': { ...COACHES_, action: (request) => GroupsController.save(request) },
  'groups/add-members': { ...COACHES_, action: (request) => GroupsController.addMembers(request) },
  'groups/set-leader': { ...COACHES_, action: (request) => GroupsController.setLeader(request) },
  'memberships/create': { ...COACHES_, action: (request) => MembershipsController.create(request) },
  'memberships/end': { ...COACHES_, action: (request) => MembershipsController.end(request) },
  'multiplications/save': { ...COACHES_, action: (request) => MultiplicationsController.save(request) },
  'multiplications/remove': { ...COACHES_, action: (request) => MultiplicationsController.remove(request) },
  'schools/save': { ...ADMINS_, action: (request) => SchoolsController.save(request) },
  'schools/tidy': { ...ADMINS_, action: (request) => SchoolsController.tidy(request) },
  'schools/merge': { ...ADMINS_, action: (request) => SchoolsController.merge(request) },
  'ministries/save': { ...ADMINS_, action: (request) => MinistriesController.save(request) },
  'graduations/create': { ...COACHES_, action: (request) => GraduationsController.create(request) },
  'addresses/save': { ...COACHES_, action: (request) => AddressesController.save(request) },
  'example-data/add': { ...ADMINS_, action: (request) => ExampleDataController.add(request) },
  'example-data/remove': { ...ADMINS_, action: (request) => ExampleDataController.remove(request) },
  'users/save': { ...ADMINS_, action: (request) => UsersController.save(request) },
  'users/save-several': { ...ADMINS_, action: (request) => UsersController.saveSeveral(request) },
};

const DEFAULT_PAGE = 'home';
