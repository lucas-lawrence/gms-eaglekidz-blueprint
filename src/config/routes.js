/**
 * Maps the `page` URL parameter to a controller action.
 *
 *   <app url>                      -> 'home'
 *   <app url>?page=products/show   -> 'products/show'
 *
 * To limit a page to certain roles, use { roles: [...], action: ... }.
 *
 * Keep the `(request) =>` wrapper. Apps Script loads files one after another,
 * so a controller may not exist yet when this file is read.
 */
const ROUTES = {
  'home': (request) => HomeController.index(request),
  'sign-in': (request) => SignInController.index(request),
  'people': { roles: ['admin'], action: (request) => PeopleController.index(request) },
  'people/show': { roles: ['admin'], action: (request) => PeopleController.show(request) },
  'people/new': { roles: ['admin'], action: (request) => PeopleController.add(request) },
  'people/edit': { roles: ['admin'], action: (request) => PeopleController.edit(request) },
  'guardians/new': { roles: ['admin'], action: (request) => GuardiansController.add(request) },
  'guardians/edit': { roles: ['admin'], action: (request) => GuardiansController.edit(request) },
  'groups': { roles: ['admin'], action: (request) => GroupsController.index(request) },
  'groups/show': { roles: ['admin'], action: (request) => GroupsController.show(request) },
  'groups/new': { roles: ['admin'], action: (request) => GroupsController.add(request) },
  'groups/edit': { roles: ['admin'], action: (request) => GroupsController.edit(request) },
  'groups/members': { roles: ['admin'], action: (request) => GroupsController.members(request) },
  'groups/leader': { roles: ['admin'], action: (request) => GroupsController.leader(request) },
  'memberships/new': { roles: ['admin'], action: (request) => MembershipsController.add(request) },
  'memberships/end': { roles: ['admin'], action: (request) => MembershipsController.edit(request) },
  'schools': { roles: ['admin'], action: (request) => SchoolsController.index(request) },
  'schools/show': { roles: ['admin'], action: (request) => SchoolsController.show(request) },
  'schools/new': { roles: ['admin'], action: (request) => SchoolsController.add(request) },
  'schools/edit': { roles: ['admin'], action: (request) => SchoolsController.edit(request) },
  'graduations': { roles: ['admin'], action: (request) => GraduationsController.index(request) },
  'graduations/new': { roles: ['admin'], action: (request) => GraduationsController.add(request) },
  'addresses': { roles: ['admin'], action: (request) => AddressesController.index(request) },
  'addresses/new': { roles: ['admin'], action: (request) => AddressesController.add(request) },
  'addresses/edit': { roles: ['admin'], action: (request) => AddressesController.edit(request) },
  'users': { roles: ['admin'], action: (request) => UsersController.index(request) },
  'users/show': { roles: ['admin'], action: (request) => UsersController.show(request) },
  'users/new': { roles: ['admin'], action: (request) => UsersController.add(request) },
  'users/edit': { roles: ['admin'], action: (request) => UsersController.edit(request) },
  'styleguide': (request) => StyleguideController.index(request),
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
  'people/save': { roles: ['admin'], action: (request) => PeopleController.save(request) },
  'guardians/create': { roles: ['admin'], action: (request) => GuardiansController.create(request) },
  'guardians/save': { roles: ['admin'], action: (request) => GuardiansController.save(request) },
  'guardians/remove': { roles: ['admin'], action: (request) => GuardiansController.remove(request) },
  'groups/save': { roles: ['admin'], action: (request) => GroupsController.save(request) },
  'groups/add-members': { roles: ['admin'], action: (request) => GroupsController.addMembers(request) },
  'groups/set-leader': { roles: ['admin'], action: (request) => GroupsController.setLeader(request) },
  'memberships/create': { roles: ['admin'], action: (request) => MembershipsController.create(request) },
  'memberships/end': { roles: ['admin'], action: (request) => MembershipsController.end(request) },
  'schools/save': { roles: ['admin'], action: (request) => SchoolsController.save(request) },
  'schools/merge': { roles: ['admin'], action: (request) => SchoolsController.merge(request) },
  'graduations/create': { roles: ['admin'], action: (request) => GraduationsController.create(request) },
  'addresses/save': { roles: ['admin'], action: (request) => AddressesController.save(request) },
  'users/save': { roles: ['admin'], action: (request) => UsersController.save(request) },
};

const DEFAULT_PAGE = 'home';
