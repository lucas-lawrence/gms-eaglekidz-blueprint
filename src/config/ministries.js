/**
 * The ministries a new app starts with. setupDatabase adds them once, while
 * there are none. After that, each local church changes its own list in the app.
 */
const FIRST_MINISTRIES = [
  { name: 'Singer' },
  { name: 'Host' },
  { name: 'Multi Media' },
  { name: 'Service Production' },
  { name: 'Dance' },
  { name: 'Usher' },
  { name: 'Musician' },
  { name: 'Preacher', ministers_only: true },
  { name: 'SIC (Service in Charge)', ministers_only: true },
];
