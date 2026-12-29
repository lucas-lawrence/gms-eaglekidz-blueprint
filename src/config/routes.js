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
 */
const FORMS = {
  'users/save': { roles: ['admin'], action: (request) => UsersController.save(request) },
};

const DEFAULT_PAGE = 'home';
