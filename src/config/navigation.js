/**
 * Menu links. `page` is a key in src/config/routes.js and `icon` is a key in
 * src/config/icons.js. `label` is a key in src/config/locales, or plain text. People only see links to pages their role can open.
 */
const NAVIGATION = {
  main: [
    { page: 'home', label: 'menu.home', icon: 'home' },
    { page: 'people', label: 'menu.people', icon: 'smile' },
    { page: 'groups', label: 'menu.groups', icon: 'connectGroup' },
    { page: 'users', label: 'menu.users', icon: 'users' },
  ],
  footer: [
    { page: 'styleguide', label: 'menu.styleguide' },
  ],
};
