// What the Walk-mode campus regulars (campus-npcs.js) say. Like the cast,
// everything here is fictional, and the app labels them so. What a line says
// about a building or office comes from the campus directory (places.js,
// campus-directory.js); study talk is general advice, not university policy;
// and nobody claims a real schedule, event or way to contact them.
//
// Each NPC has a small tree of nodes. A node has a `line` and `options`; an
// option does one thing:
//   next: 'node'      go to another node of the same tree
//   about: 'placeId'  say what the place is and list its offices
//   go: 'placeId'     ask the way: a guide (campus-npcs.js `guide`) offers to
//                     walk you there or point the way; anyone else points
//   tour: true        start the first-day tour
//   join: true        ask a companion (campus-npcs.js `companion`) to walk along
// The talk panel always adds a goodbye, and the right "you can head back now"
// while someone walks with you.

const back = { label: 'Something else…', next: 'start' }

export const dialogues = {
  aisha: {
    start: {
      line: 'Welcome to Integral University! I show new students around. Where would you like to start?',
      options: [
        { label: 'How do I get to Block D?', go: 'block-d' },
        { label: 'Can you take me to the Central Library?', go: 'library' },
        { label: 'Take the first-day tour', tour: true },
        { label: 'What should a new student know?', next: 'newcomer' },
        { label: 'Tell me about this gate', about: 'gate' },
      ],
    },
    newcomer: {
      line: 'Three places matter in your first week: the Central Library for books and quiet, the Administration Block for paperwork, and the Central Canteen for everything else.',
      options: [
        { label: 'Where do I sort out a scholarship?', next: 'scholarship' },
        { label: 'Where do the departments sit?', next: 'departments' },
        { label: 'Take me to the Administration Block', go: 'admin-block' },
        back,
      ],
    },
    scholarship: {
      line: 'The Scholarship Cell is in Block A, the narrow wing beside the Administration Block. Its door faces the paved court the two share.',
      options: [{ label: 'Can you take me there?', go: 'block-a' }, back],
    },
    departments: {
      line: 'Block B has Mechanical, Electrical and Computer Science & Engineering, with Computer Applications, Bioengineering and Biosciences. Block D has Chemistry, Physics, Mathematics and Languages, and Block E has Commerce and Electronics & Communication. Civil Engineering is in Block F.',
      options: [
        { label: 'Take me to Block B', go: 'block-b' },
        { label: 'Take me to Block D', go: 'block-d' },
        back,
      ],
    },
  },

  faizan: {
    start: {
      line: 'Hey, I am Faizan, final year. I volunteer as a campus guide. Lost, or just exploring?',
      options: [
        { label: 'Can you show me around?', next: 'around' },
        { label: 'How do I survive the first semester?', next: 'semester' },
        { label: 'What is there to do after class?', next: 'after' },
        { label: 'Walk with me for a bit?', join: true },
      ],
    },
    around: {
      line: 'Happy to. The Campus Lawn is the middle of everything. From here the library, the canteen and the teaching blocks are all a short walk. Pick one.',
      options: [
        { label: 'The Central Library', go: 'library' },
        { label: 'The Central Canteen', go: 'cafeteria' },
        { label: 'The Auditorium', go: 'auditorium' },
        { label: 'The University Ground', go: 'ground' },
      ],
    },
    semester: {
      line: 'Honestly? Go to class, keep notes in one place, and start revising a few weeks early instead of the night before. Find two or three classmates to study with.',
      options: [
        { label: 'Any revision tricks?', next: 'revise' },
        { label: 'Where is the Examination Cell?', go: 'examination-cell' },
        back,
      ],
    },
    revise: {
      line: 'Test yourself instead of rereading. Close the book and write down what you remember, then check. Old question papers are gold for that.',
      options: [back],
    },
    after: {
      line: 'The University Ground has a cricket wicket, courts and floodlights, and the Sports Academy gym is up by the north parking. Or the canteen, if you just want to talk.',
      options: [
        { label: 'Take me to the ground', go: 'ground' },
        { label: 'Where is the gym?', go: 'gym' },
        back,
      ],
    },
  },

  rohan: {
    start: {
      line: 'Hi! This is the Central Library. Need a hand finding something?',
      options: [
        { label: 'What is in the library?', about: 'library' },
        { label: 'How do you study in here?', next: 'study' },
        { label: 'Where is the Examination Cell?', go: 'examination-cell' },
        { label: 'How do I get to the canteen?', go: 'cafeteria' },
      ],
    },
    study: {
      line: 'I pick a reading table, put my phone face down, and work in blocks of about 25 minutes with a short break after each. Four blocks, then a proper break.',
      options: [
        { label: 'What if I cannot concentrate?', next: 'focus' },
        { label: 'How do you take notes?', next: 'notes' },
        back,
      ],
    },
    focus: {
      line: 'Start with the easiest task, just to get going. And be honest about sleep. Tired revision mostly does not stick.',
      options: [back],
    },
    notes: {
      line: 'Short notes in my own words, with questions in the margin. Then I can quiz myself from the margin later.',
      options: [back],
    },
  },

  nandini: {
    start: {
      line: 'Good to see a new face. I teach here. Are you finding your way around all right?',
      options: [
        { label: 'What is taught in Block B?', next: 'blockb' },
        { label: 'How should I prepare for exams?', next: 'exams' },
        { label: 'Any advice for my first year?', next: 'first' },
        { label: 'I am heading to the library', go: 'library' },
      ],
    },
    blockb: {
      line: 'Block B holds Mechanical and Electrical Engineering on the ground floor, Computer Science and Computer Applications on the first, and Bioengineering and Biosciences on the second.',
      options: [{ label: 'Tell me about the building', about: 'block-b' }, back],
    },
    exams: {
      line: 'Make a plan that covers the whole syllabus, then spend the most time on what you find hardest. Solve past papers with a timer, at least once.',
      options: [
        { label: 'And if I fall behind?', next: 'behind' },
        { label: 'Where do results and exam queries go?', go: 'examination-cell' },
        back,
      ],
    },
    behind: {
      line: 'Come and ask. Teachers would much rather explain something in week four than in the week before the exam.',
      options: [back],
    },
    first: {
      line: 'Read a little before each class, so the lecture is the second time you hear it. And get to know the library in your first weeks, not just before exams.',
      options: [{ label: 'What is in the library?', about: 'library' }, back],
    },
  },

  zoya: {
    start: {
      line: 'Oh, hello! We were just going over our notes before class.',
      options: [
        { label: 'What are you studying?', next: 'notes' },
        { label: 'What is in Block D?', about: 'block-d' },
        { label: 'Which way is the library?', go: 'library' },
      ],
    },
    notes: {
      line: 'Physics. We take turns explaining a topic to each other. If you cannot explain it, you do not really know it yet.',
      options: [{ label: 'Where is the Physics department?', next: 'physics' }, back],
    },
    physics: {
      line: 'Second floor of Block D, with Mathematics & Statistics. Chemistry is a floor below.',
      options: [back],
    },
  },

  imran: {
    start: {
      line: 'Hey! Looking for a classroom? Block D is right behind us.',
      options: [
        { label: 'What is in Block D?', about: 'block-d' },
        { label: 'Is group study worth it?', next: 'group' },
        { label: 'How do I get to the canteen?', go: 'cafeteria' },
      ],
    },
    group: {
      line: 'Small groups, yes. Three or four people, one topic each, and a fixed time. Bigger than that and it turns into chatting.',
      options: [back],
    },
  },

  kabir: {
    start: {
      line: 'I am waiting for a friend, but they are late as usual. The Central Canteen is just here if you are hungry.',
      options: [
        { label: 'Tell me about the canteen', about: 'cafeteria' },
        { label: 'Want to walk with me instead?', join: true },
        { label: 'Which way is Block D?', go: 'block-d' },
      ],
    },
  },

  yusuf: {
    start: {
      line: 'Hey! Aren\'t you in my class? I am Yusuf. Free period?',
      options: [
        { label: 'Want to walk around with me?', join: true },
        { label: 'How are you finding the course?', next: 'course' },
        { label: 'Where do you like to study?', next: 'spots' },
      ],
    },
    course: {
      line: 'Hard, but fine once you keep up. I spend twenty minutes each evening going over the day\'s notes. It saves me at exam time.',
      options: [
        { label: 'Do you study with anyone?', next: 'group' },
        back,
      ],
    },
    group: {
      line: 'A couple of friends from class. We quiz each other on the lawn before tests. You should join us some time.',
      options: [back],
    },
    spots: {
      line: 'The Central Library when I need quiet, the Campus Lawn when I don\'t. Want me to point you to the library?',
      options: [{ label: 'Yes, point the way', go: 'library' }, back],
    },
  },

  sana: {
    start: {
      line: 'Hello. I like reading out here on the lawn between classes.',
      options: [
        { label: 'What are you reading?', next: 'reading' },
        { label: 'Tell me about this lawn', about: 'garden' },
        { label: 'Where is the Administration Block?', go: 'admin-block' },
      ],
    },
    reading: {
      line: 'A chapter for tomorrow. I read it once quickly, then again slowly with notes. The first pass makes the second one easier.',
      options: [back],
    },
  },

  meera: {
    start: {
      line: 'Hi! I come here to practise. It is a big ground.',
      options: [
        { label: 'Tell me about the ground', about: 'ground' },
        { label: 'How do you balance sport and study?', next: 'balance' },
        { label: 'Walk with me for a bit?', join: true },
        { label: 'Where is the gym?', go: 'gym' },
      ],
    },
    balance: {
      line: 'Practice clears my head, so I study better after it. The trick is a fixed timetable: classes, practice, two hours of study, sleep.',
      options: [back],
    },
  },

  farhan: {
    start: {
      line: 'Hello. I help visitors find their way around the medical campus.',
      options: [
        { label: 'What is in this building?', about: 'opd' },
        { label: 'Take me to the hospital entrance', go: 'hospital' },
        { label: 'What is studied on the medical side?', next: 'medical' },
      ],
    },
    medical: {
      line: 'The Integral Institute of Medical Sciences & Research is in Block N, the lavender building behind the library. Anatomy is on its first floor.',
      options: [{ label: 'Can you take me to Block N?', go: 'block-n' }, back],
    },
  },
}

/** What a guide or companion says as they pass a place, from its directory entry. */
export const landmarkLines = {
  gate: 'That is Gate 1, the main entrance from Kursi Road. Those green letters are hard to miss.',
  'gate-2': 'Gate 2 is the hospital entrance from Kursi Road.',
  'gate-3': 'Gate 3 opens onto the hostel road, between the hostels and the ground.',
  library: 'There is the Central Library. The glass barrel skylight lights an atrium full of shelves and reading tables.',
  'examination-cell': 'That door at the foot of the library\'s west stair tower is the Examination Cell. The office is up on the sixth floor.',
  cafeteria: 'The Central Canteen, The Lucknow Canteen. The main doors are on the north side, under the teal sign.',
  'block-a': 'Block A, beside the Administration Block. The Scholarship Cell is in there.',
  'admin-block': 'The Administration Block. University administration is inside, and the campus masjid too.',
  'block-b': 'Block B: Mechanical and Electrical Engineering downstairs, Computer Science and Computer Applications on the first floor.',
  'block-d': 'Block D has Chemistry, Physics, Mathematics and Languages, and the Directorate of International Affairs.',
  'block-e': 'Block E faces the ground. Commerce and Electronics & Communication are upstairs.',
  'block-f': 'Block F. Civil Engineering is on the ground floor.',
  garden: 'The Campus Lawn, the gathering space between the Administration Block, Block B and the canteen.',
  ground: 'The University Ground: a cricket wicket, courts and floodlights. Convocation is held in the long steel hall at its south-west edge.',
  auditorium: 'The Auditorium, with the red-framed canopy. Inside is a tiered hall of red seats.',
  gym: 'That is the Sports Academy gym: treadmills, bikes and a shelf of trophies.',
  opd: 'The Outpatient Department. Inside there is a round atrium under a glass dome.',
  hospital: 'Integral Hospital. Emergency and the Blood Bank are on its east side.',
  'block-n': 'Block N, the lavender one, is medical academics. Anatomy is on the first floor.',
  medical: 'The tall white Medical Block, with that maroon pointed arch.',
  parking: 'The parking area, just inside the north of campus by Gate 2.',
  'girls-hostel': 'The Girls Hostel, nine storeys of cream and maroon.',
  'boys-hostel-south': 'The boys\' hostels, with the little blue domes on the corner towers.',
  'boys-hostel-north': 'The second domed boys\' hostel faces the first across a palm lawn.',
}

/** Small talk a companion makes while walking with you, now and then. */
export const companionChatter = {
  yusuf: [
    'Did you finish the assignment? I always leave the last question for the morning it is due. Bad habit.',
    'I try to sit near the front in lectures. Harder to drift off.',
    'If you ever miss a class, ask to see my notes. I keep them tidy, mostly.',
    'We should make a revision timetable together before the exams. Mine never survives on its own.',
    'Walking between classes is the only exercise I get some weeks.',
  ],
  kabir: [
    'My friend still has not replied. Their loss, I get a campus walk.',
    'Do you study better in the morning or at night? I am useless before ten.',
    'I keep meaning to use the library more. Maybe this term.',
    'Every exam season I promise to start early. Every exam season I start late.',
  ],
  meera: [
    'A short walk between study blocks really helps. Better than scrolling on my phone.',
    'I write my timetable on paper. Crossing things off feels great.',
    'The ground has courts as well as the cricket wicket, if you ever want a game.',
    'Sleep before an exam beats one more hour of revision. I learned that the hard way.',
  ],
  faizan: [
    'First year flies by. Make friends outside your department while you can.',
    'Keep every assignment in one folder from day one. Future you will be grateful.',
    'If a subject scares you, sit near the front and ask one question a class. It gets easier.',
    'The best study tip I know: explain it to someone else.',
  ],
}

/** The guide's words on reaching a destination. */
export function arrivalLine(place) {
  return `Here we are, ${place.shortName}. ${landmarkLines[place.id] ?? ''}`.trim()
}
