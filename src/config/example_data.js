/**
 * Made-up people and CGs that an admin can add under Users, to try the app
 * with. All dates are counted back from today. Phone numbers use +1 202 555
 * 01xx, which is kept for made-up numbers, so nobody real gets a message.
 */
const EXAMPLE_DATA = {
  /** From the top down, because everyone is followed up by someone above. */
  leaders: [
    { key: 'pastor', name: 'Samuel Hartono', position: 'pastor', gender: 'male' },
    { key: 'tl', name: 'Grace Tan', position: 'team_leader', gender: 'female', leader: 'pastor' },
    { key: 'coach1', name: 'Hannah Wijaya', position: 'coach', gender: 'female', leader: 'tl' },
    { key: 'coach2', name: 'Joel Ng', position: 'coach', gender: 'male', leader: 'tl' },
    { key: 'coach3', name: 'Miriam Santoso', position: 'coach', gender: 'female', leader: 'pastor' },
    { key: 'cgl1', name: 'Ethan Koh', position: 'cg_leader', gender: 'male', leader: 'coach2' },
    { key: 'cgl2', name: 'Lydia Halim', position: 'cg_leader', gender: 'female', leader: 'coach2' },
    { key: 'cgl3', name: 'Aaron Gunawan', position: 'cg_leader', gender: 'male', leader: 'coach3' },
    { key: 'cgl4', name: 'Naomi Teo', position: 'cg_leader', gender: 'female', leader: 'coach3' },
    { key: 'cgl5', name: 'Clara Susanto', position: 'cg_leader', gender: 'female', leader: 'coach3' },
    { key: 'tandem', name: 'Rachel Chua', position: 'sponsor', gender: 'female', leader: 'coach1' },
  ],

  /**
   * `started` and `multiplied` are months ago, and `kidLeader` means that the
   * first kid leads. Together the CGs show every kind of health.
   */
  groups: [
    { key: 'a', class: 'voltage', coach: 'coach1', kidLeader: true, tandem: 'tandem', kids: 11, started: 40, day: 'saturday', time: '11:00' },
    { key: 'b', class: 'voltage', coach: 'coach1', kidLeader: true, kids: 7, started: 5, from: 'a', day: 'saturday', time: '14:00' },
    { key: 'c', class: 'voltage', coach: 'coach2', leaders: ['cgl1'], kids: 7, started: 30, online: true, day: 'friday', time: '19:30' },
    { key: 'd', class: 'super_trooper', coach: 'coach2', leaders: ['cgl2'], kids: 6, started: 14, day: 'sunday', time: '12:30' },
    { key: 'e', class: 'super_trooper', coach: 'coach3', leaders: ['cgl3'], kids: 5, started: 38, multiplied: 16, day: 'sunday', time: '09:00' },
    { key: 'f', class: 'allstars', coach: 'coach3', leaders: ['cgl4', 'cgl5'], kids: 5, day: 'sunday', time: '09:00' },
  ],

  /** Kids who aren't in a CG yet. */
  waiting: ['little_eagle', 'super_trooper', 'voltage'],

  /** Kids are named from these lists in turn. Two or three share a family. */
  girls: ['Abigail', 'Chloe', 'Elena', 'Faith', 'Hope', 'Isabel', 'Joy', 'Leah', 'Mila', 'Olivia', 'Priscilla', 'Ruth', 'Sofia', 'Tessa', 'Vera', 'Yara', 'Zoe', 'Bella', 'Dinah', 'Gwen', 'Kezia'],
  boys: ['Adam', 'Benaya', 'Caleb', 'Darren', 'Elijah', 'Felix', 'Gideon', 'Hugo', 'Ivan', 'Jonah', 'Kyle', 'Lucas', 'Micah', 'Nathan', 'Owen', 'Peter', 'Quentin', 'Reuben', 'Simon', 'Toby', 'Victor'],
  families: ['Tan', 'Lim', 'Wijaya', 'Ng', 'Santoso', 'Goh', 'Halim', 'Koh', 'Gunawan', 'Teo', 'Susanto', 'Ong', 'Hartono', 'Chua', 'Setiawan', 'Lee', 'Pranoto', 'Wong'],
  parents: ['Irene', 'Martin', 'Diana', 'Steven', 'Yanti', 'Robert', 'Maria', 'Henry', 'Linda', 'Philip', 'Susan', 'Andre', 'Wendy', 'Albert', 'Julia'],

  schools: { little_eagle: 'Example Kindergarten', allstars: 'Example Kindergarten', super_trooper: 'Example Primary School', voltage: 'Example Primary School' },
};
