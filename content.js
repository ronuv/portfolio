// Page content. Each page: [accent colour, label, title, intro, items]. Items may contain simple HTML (links).
const PAGES = {
  about: [
    '#E0772B',
    'about',
    'Hi, I’m Ronuv.',
    'Born in 2006, eager to learn and create.',
    ['Based in Amsterdam', '8 years of making things', 'Good communicator'],
  ],
  now: [
    '#0FA3A3',
    'now',
    'Right now',
    'What I’m focused on this year.',
    [
      'Developing the game The Tower of Babel',
      'Learning to love reading',
      "Figuring out AI's potential",
    ],
  ],
  work: [
    '#3B4BFF',
    'work',
    'Selected work',
    'A few projects I’m proud of.',
    ['The Tower of Babel: a game about the biblical story', 'Coming soon...', 'Coming soon...'],
  ],
  projects: [
    '#2E9E4F',
    'projects',
    'Side projects',
    'Things I build: games first, then whatever comes next.',
    [
      '<a href="https://github.com/ronuv/the-tower-of-babel" target="_blank" rel="noopener"><b>The Tower of Babel</b></a>: a horde shooter / roguelike inspired by The Binding of Isaac, made in Godot. Work in progress.',
      'Coming soon...',
      'Coming soon...',
      'Coming soon...',
    ],
  ],
  music: [
    '#A43CD6',
    'music',
    'Music',
    'I don’t make music, I just listen to a lot of it.',
    [
      '<a href="https://open.spotify.com/user/ronr9" target="_blank" rel="noopener">Find me on Spotify</a>',
      'Top genres: coming soon',
    ],
  ],
  contact: [
    '#E5481C',
    'contact',
    'Say hello',
    'Pick a topic and write me a note. It goes straight to me.',
    [],
  ],
  guestbook: [
    '#E0772B',
    'guestbook',
    'Guestbook',
    'Leave a note for the cat. A real guestbook is coming soon.',
    [
      'Coming soon: sign the guestbook',
      'Coming soon: read what visitors wrote',
      'The cat approves all messages',
    ],
  ],
  site: [
    '#3B4BFF',
    'this site',
    'About this site',
    'This cat is supposed to resemble my profile picture on Github and other places.',
    [
      'Moving clouds, day and night',
      'Click the whiskers, eyes, ears and nose',
      'Try clicking the joint',
    ],
  ],
  secret: ['#D6336C', 'games', 'Games', 'Pick a game and try to beat the best score.', []],
  scores: ['#C79A00', 'leaderboard', 'Leaderboard', 'Top scores for each game.', []],
  settings: [
    '#2E9E4F',
    'settings',
    'Settings',
    'Turn things on or off. Your choices are remembered on this device.',
    [],
  ],
};
