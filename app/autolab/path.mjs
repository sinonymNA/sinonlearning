// Learning path v2. One idea per lesson, taught in five beats:
// hook → see → play → check → find. Pure data and rules, no React.
// Every check answer cites the lines that taught it (`evidence`), and
// autolab-learning.test.mjs enforces that the answer is on screen first.

// Words a beginner cannot be expected to know. A lesson may only use a
// term that it, or an earlier lesson, introduces.
export const terms = {
  engine: 'The machine that burns fuel to make a spinning motion.',
  drivetrain: 'The parts that carry the engine’s spin to the wheels.',
  brakes: 'Parts that squeeze each wheel to slow the car down.',
  steering: 'The parts that point the front wheels so the car can turn.',
  battery: 'Stores electricity to start the engine and run the lights.',
  clutch: 'Connects or disconnects the engine and the gearbox.',
  gearbox: 'Picks a gear: low for pulling away, high for cruising.',
  axle: 'A shaft that carries spin from the gearbox to a wheel.',
  coolant: 'The liquid that carries heat away from the engine.',
  radiator: 'Where hot coolant gives its heat to the outside air.',
  cylinder: 'A tube inside the engine where the fuel burns.',
  piston: 'A plug that slides up and down inside a cylinder.',
  combustion: 'Burning. Here, air and fuel burning inside a cylinder.',
  crankshaft: 'The shaft that turns the pistons’ up-and-down push into spinning.',
  'connecting rod': 'The arm linking a piston to the crankshaft.',
  stroke: 'One trip of the piston, either up or down.',
  valve: 'A door at the top of the cylinder that opens and closes.',
  compression: 'Squeezing the air and fuel into a small space before it burns.',
  'spark plug': 'Makes the spark that lights the air and fuel.',
  'fuel injector': 'Sprays a measured squirt of fuel into the air.',
  'air filter': 'Cleans the air the engine breathes.',
  'cabin filter': 'Cleans the air that blows from the vents onto the people inside.',
}

// [id, prompt, choices [[text, feedback when wrong]], index of answer,
//  evidence line ids, reworded prompt for the retry]
const q = (prompt, choices, answer, evidence, retry) => ({
  prompt,
  choices: choices.map(([text, feedback = '']) => ({ text, feedback })),
  answer,
  evidence,
  retry,
})
// A find step: the real part id, a beginner name, where to look and two
// distractors as [id, name].
const find = (id, name, where, others) => ({ id, name, where, others })

export const milestones = [
  {
    id: 'm0',
    title: 'Milestone 0 · What a car does',
    can: 'Name the five jobs in a car, follow the power to the wheels and keep yourself safe in the bay.',
  },
  {
    id: 'm1',
    title: 'Milestone 1 · Why an engine runs',
    can: 'Explain how fire becomes spinning, walk through the four strokes and name the four things every engine needs.',
  },
]

export const pathLessons = [
  {
    id: 'car-jobs',
    milestone: 'm0',
    title: 'What a car does',
    scene: 'car',
    terms: ['engine', 'drivetrain', 'brakes', 'steering', 'battery'],
    hook: 'A car looks like one machine. It is really a team, and each member has one job. Learn the team and you know where to look when something goes wrong.',
    see: [
      ['engine', 'The engine makes power. It burns fuel to make a spinning motion.'],
      ['drive', 'The drivetrain delivers that spinning motion from the engine to the wheels.'],
      ['brakes', 'The brakes stop the car. They squeeze each wheel to slow it down.'],
      ['steer', 'The steering points the front wheels so the car can turn.'],
      ['battery', 'The battery stores electricity. It starts the engine and runs the lights.'],
    ],
    play: {
      prompt: 'Tap each member of the team to hear its job.',
      goal: 'Tap all five.',
      notes: [['team', 'Power starts at the engine and ends at the wheels. The others start, steer and stop it.']],
    },
    check: [
      q(
        'Which member of the team makes the power?',
        [
          ['The engine'],
          ['The battery', 'The battery stores electricity to start the engine. The engine makes the power that moves the car.'],
          ['The brakes', 'Brakes do the opposite. They take motion away to stop the car.'],
        ],
        0,
        ['engine'],
        'The car needs a spinning motion to move. Which member creates it?',
      ),
      q(
        'How does the engine’s spinning motion reach the wheels?',
        [
          ['Through the battery', 'The battery only stores electricity. It does not carry spinning motion.'],
          ['Through the drivetrain'],
          ['Through the steering', 'Steering only points the front wheels. It does not carry power.'],
        ],
        1,
        ['drive'],
        'Which member delivers the engine’s spin to the wheels?',
      ),
      q(
        'The engine will not start and the lights are dim. Which member would you check first?',
        [
          ['The drivetrain', 'The drivetrain only matters once the engine runs. Dim lights point somewhere else.'],
          ['The brakes', 'Brakes have nothing to do with starting or lights.'],
          ['The battery'],
        ],
        2,
        ['battery'],
        'Starting and the lights both need stored electricity. Which member stores it?',
      ),
    ],
    find: [
      find('battery', 'Battery', 'It is the box with two cables, near the front of the engine bay.', [
        ['block', 'Engine'],
        ['wheel1', 'Front wheel'],
      ]),
      find('caliper1', 'Front brake', 'Look just inside the front left wheel. The brake squeezes the disc that spins with the wheel.', [
        ['wheel1', 'Front wheel'],
        ['battery', 'Battery'],
      ]),
    ],
  },
  {
    id: 'power-flow',
    milestone: 'm0',
    title: 'Following the power',
    scene: 'flow',
    terms: ['clutch', 'gearbox', 'axle'],
    hook: 'When a driver presses the gas pedal, the car speeds up. Where does that power actually travel?',
    see: [
      ['gas', 'The gas pedal tells the engine to burn more fuel, so it spins faster.'],
      ['clutch', 'The clutch connects the engine to the gearbox. Press the clutch pedal and they disconnect.'],
      ['gearbox', 'The gearbox picks a gear: low gears for pulling away, high gears for cruising.'],
      ['axle', 'Axles are shafts that carry the spin from the gearbox to the front wheels.'],
      ['slip', 'A worn clutch can slip: the engine revs up, but the wheels lag behind.'],
    ],
    play: {
      prompt: 'Press the gas. Then press the clutch while the engine is spinning fast.',
      goal: 'Rev the engine, then press the clutch.',
      notes: [
        ['connected', 'Gas up: the engine spins faster and the wheels speed up with it.'],
        ['released', 'Clutch down: the engine still spins, but the wheels are no longer pushed. They just roll.'],
      ],
    },
    check: [
      q(
        'The driver presses the clutch pedal. What happens between the engine and the gearbox?',
        [
          ['They lock together harder', 'Pressing the pedal does the opposite. It separates them.'],
          ['They disconnect'],
          ['The engine stops', 'You saw the engine keep spinning. Only the connection was broken.'],
        ],
        1,
        ['clutch', 'released'],
        'With the clutch pedal pressed, are the engine and gearbox connected or disconnected?',
      ),
      q(
        'Which part carries the spin from the gearbox to a front wheel?',
        [
          ['An axle'],
          ['The clutch', 'The clutch sits between the engine and the gearbox, not between the gearbox and the wheels.'],
          ['The battery', 'The battery stores electricity. It never carries spinning motion.'],
        ],
        0,
        ['axle'],
        'Name the shaft between the gearbox and a front wheel.',
      ),
      q(
        'The engine revs up but the car barely speeds up. What is a likely cause?',
        [
          ['The engine is too weak', 'A weak engine would struggle to rev. This one revs freely, so the power is lost after the engine.'],
          ['The brakes are too strong', 'Strong brakes only matter when the driver brakes.'],
          ['A slipping clutch'],
        ],
        2,
        ['slip'],
        'Revs climb but the wheels lag behind. Which worn part lets the engine spin without pushing the wheels?',
      ),
    ],
    find: [
      find('gearbox', 'Gearbox', 'It is bolted to the side of the engine.', [
        ['battery', 'Battery'],
        ['block', 'Engine'],
      ]),
      find('axle1', 'Front axle', 'Follow the shaft from the gearbox out to the front left wheel.', [
        ['gearbox', 'Gearbox'],
        ['wheel1', 'Front wheel'],
      ]),
    ],
  },
  {
    id: 'bay-rules',
    milestone: 'm0',
    title: 'Rules of the bay',
    scene: 'bay',
    replaces: [0, 1],
    terms: ['coolant', 'radiator'],
    hook: 'Before anyone touches a car, a few rules keep them safe. They come first, every time.',
    see: [
      ['off', 'Rule 1: engine off and key out. Moving belts and fans can catch fingers and sleeves.'],
      ['fan', 'Rule 2: the electric cooling fan can switch on by itself, even with the engine off. Keep hands clear of it.'],
      ['cool', 'Rule 3: let it cool. Coolant is the liquid that carries heat away from the engine. When it is hot, it is under pressure.'],
      ['cap', 'Opening a hot radiator cap drops that pressure, and the coolant can burst into scalding steam.'],
    ],
    play: {
      prompt: 'The car just came in hot and running. Make it safe to work on, in the right order.',
      goal: 'Finish all four steps safely.',
      notes: [
        ['stopped', 'Engine stopped. The belts stop moving.'],
        ['key', 'Key out. Nobody can start it while you work.'],
        ['cooled', 'Cool now. The pressure has dropped, so the cap is safe.'],
        ['opened', 'Cap off safely. No steam, no burns.'],
        ['danger', 'Stop! The coolant is still hot and under pressure. Opening the cap now could spray steam.'],
        ['early', 'Not yet. Make the engine safe first: stop it and take the key out.'],
      ],
    },
    check: [
      q(
        'The engine is off but still hot. Why can’t you open the radiator cap yet?',
        [
          ['It is fine once the engine is off', 'Turning the engine off does not remove the heat or the pressure. Wait until it is cool.'],
          ['The hot coolant is under pressure and can burst into steam'],
          ['The cap only fits when cold', 'The cap fits either way. The danger is the hot, pressurized coolant behind it.'],
        ],
        1,
        ['cool', 'cap'],
        'What is behind a hot radiator cap that makes it dangerous to open?',
      ),
      q(
        'The engine is off. Is it safe to put your hand near the electric cooling fan?',
        [
          ['Yes, the engine is off', 'The fan is electric. It can switch on by itself even with the engine off.'],
          ['No, the fan can switch on by itself'],
          ['Only if the hood is open', 'An open hood does not stop the fan from switching on.'],
        ],
        1,
        ['fan'],
        'Can the electric cooling fan move when the engine is off?',
      ),
      q(
        'What do you do first before working on a running car?',
        [
          ['Engine off and key out'],
          ['Open the radiator cap to check the coolant', 'Never on a hot engine. Coolant under pressure can burst into steam.'],
          ['Reach in quickly while it is running', 'Moving belts and fans can catch fingers and sleeves.'],
        ],
        0,
        ['off', 'stopped', 'key'],
        'Rule 1 says what about the engine and the key?',
      ),
    ],
    find: [
      find('radiator', 'Radiator', 'It sits at the very front, behind the grille, where outside air hits it.', [
        ['battery', 'Battery'],
        ['block', 'Engine'],
      ]),
    ],
  },
  {
    id: 'fire-push',
    milestone: 'm1',
    title: 'Fire pushes a piston',
    scene: 'cylinder',
    terms: ['cylinder', 'piston', 'combustion'],
    hook: 'An engine turns small fires into spinning. Let’s start with just one fire.',
    see: [
      ['parts', 'Inside the engine are tubes called cylinders. A piston is a plug that slides up and down inside each one.'],
      ['burn', 'A mix of air and fuel is trapped above the piston and set on fire. This burning is called combustion.'],
      ['expand', 'Burning gas gets very hot and expands. It needs more room, so it pushes.'],
      ['seal', 'The top of the cylinder is sealed, so the only thing that can move is the piston. The gas shoves it down.'],
    ],
    play: {
      prompt: 'Light the fire with the top sealed, then try again with the top open.',
      goal: 'Try it sealed and open.',
      notes: [
        ['sealed', 'Sealed: the pressure has nowhere to go but the piston. Big push.'],
        ['open', 'Open top: the hot gas escapes out the top. The push is much weaker.'],
      ],
    },
    check: [
      q(
        'What pushes the piston down?',
        [
          ['A spring under the piston', 'There is no spring. Watch the fire again: the gas does the pushing.'],
          ['Hot, expanding gas from combustion'],
          ['The battery', 'The battery is electrical. It cannot push a piston.'],
        ],
        1,
        ['burn', 'expand'],
        'When air and fuel burn, what happens to the gas that shoves the piston?',
      ),
      q(
        'In your test, why did the open cylinder barely move the piston?',
        [
          ['The hot gas escaped out the top'],
          ['The fire was smaller', 'It was the same fire both times. The only difference was the seal.'],
          ['The piston was stuck', 'The piston moved freely. It just had less push.'],
        ],
        0,
        ['open'],
        'With the top open, where did the hot gas go?',
      ),
      q(
        'If a cylinder leaks, what happens to its push?',
        [
          ['It gets stronger', 'Leaking lets gas escape, so less of it pushes the piston.'],
          ['Nothing changes', 'Your open-top test showed a big change.'],
          ['It gets weaker because gas escapes'],
        ],
        2,
        ['open', 'seal'],
        'A leaky cylinder is like your open-top test. Is the push stronger or weaker?',
      ),
    ],
    find: [
      find('piston1', 'Piston', 'Pistons sit inside the engine. Look for the first of the four.', [
        ['battery', 'Battery'],
        ['radiator', 'Radiator'],
      ]),
    ],
  },
  {
    id: 'push-spin',
    milestone: 'm1',
    title: 'From push to spin',
    scene: 'crank',
    terms: ['crankshaft', 'connecting rod'],
    hook: 'A piston only moves up and down. Wheels need to spin. How does a push become a spin?',
    see: [
      ['pedal', 'Think of bicycle pedals. Your legs push down, and the pedal cranks turn that push into spinning.'],
      ['rod', 'An engine does the same thing. A connecting rod links each piston to the crankshaft.'],
      ['offset', 'The crankshaft has offset arms, like pedal cranks. Pushing on them makes it spin.'],
      ['once', 'One full turn of the crankshaft moves the piston down once and back up once.'],
    ],
    play: {
      prompt: 'Turn the crankshaft one full turn and watch the piston.',
      goal: 'Make one full turn.',
      notes: [
        ['bottom', 'Halfway round: the piston is at the bottom.'],
        ['top', 'Full turn: the piston is back at the top. Down once, up once.'],
      ],
    },
    check: [
      q(
        'Which part links the piston to the crankshaft?',
        [
          ['The axle', 'Axles carry spin from the gearbox to the wheels, outside the engine.'],
          ['The connecting rod'],
          ['The clutch', 'The clutch connects the engine to the gearbox.'],
        ],
        1,
        ['rod'],
        'Name the arm between a piston and the crankshaft.',
      ),
      q(
        'How many times does the piston go down during one full crankshaft turn?',
        [
          ['Once'],
          ['Twice', 'Count again: halfway round it reached the bottom, then it came back up.'],
          ['Four times', 'One turn is only one trip down and one trip up.'],
        ],
        0,
        ['once', 'top'],
        'During one turn of the crankshaft, how many trips down does the piston make?',
      ),
      q(
        'How does the crankshaft turn a push into spinning?',
        [
          ['A motor inside it spins it', 'There is no motor. The pushes from the pistons do the turning.'],
          ['Its offset arms work like bicycle pedals'],
          ['The piston screws into it', 'The piston pushes through the connecting rod. Nothing screws.'],
        ],
        1,
        ['pedal', 'offset'],
        'What everyday machine works like a crankshaft?',
      ),
    ],
    find: [
      find('crank', 'Crankshaft', 'It runs along the bottom of the engine, below the pistons.', [
        ['piston1', 'Piston'],
        ['gearbox', 'Gearbox'],
      ]),
      find('rod1', 'Connecting rod', 'It hangs below the first piston, down to the crankshaft.', [
        ['crank', 'Crankshaft'],
        ['piston1', 'Piston'],
      ]),
    ],
  },
  {
    id: 'four-strokes',
    milestone: 'm1',
    title: 'Four strokes',
    scene: 'strokes',
    terms: ['stroke', 'valve', 'compression'],
    hook: 'One fire is not enough. An engine repeats the same four steps, over and over, thousands of times a minute.',
    see: [
      ['words', 'Each trip of the piston up or down is called a stroke. Valves are doors at the top of the cylinder that open and close.'],
      ['intake', 'Intake: the piston moves down and the intake valve opens. Air and fuel are drawn in.'],
      ['compression', 'Compression: both valves close and the piston moves up, squeezing the mix into a small space.'],
      ['power', 'Power: the squeezed mix is lit. Combustion pushes the piston down. This is the only stroke that makes power.'],
      ['exhaust', 'Exhaust: the exhaust valve opens and the piston moves up, pushing the burned gas out.'],
      ['two', 'Four strokes take two full turns of the crankshaft. Then the cycle repeats.'],
    ],
    play: {
      prompt: 'Drag the crankshaft through two full turns. Watch which valve opens on each stroke.',
      goal: 'Visit all four strokes.',
      notes: [['spark', 'Spark! The fire is lit just as compression ends. Power comes next.']],
    },
    check: [
      q(
        'Which stroke is the only one that makes power?',
        [
          ['Compression', 'Compression squeezes the mix. It uses a little energy. It does not make power.'],
          ['The power stroke'],
          ['Exhaust', 'Exhaust just pushes burned gas out.'],
        ],
        1,
        ['power'],
        'On which stroke does combustion push the piston down?',
      ),
      q(
        'During compression, what are the valves doing?',
        [
          ['Both valves are closed'],
          ['Both are open', 'If they were open, the mix would escape instead of being squeezed. Remember the open-top cylinder.'],
          ['Only the intake is open', 'The intake valve closes before the squeeze. Otherwise the mix would leak back out.'],
        ],
        0,
        ['compression'],
        'To squeeze the mix, the cylinder must be sealed. So what are the valves doing?',
      ),
      q(
        'How many crankshaft turns does one complete four-stroke cycle take?',
        [
          ['One', 'One turn covers only two strokes: one down and one up.'],
          ['Four', 'Each turn covers two strokes, so four strokes need fewer turns than that.'],
          ['Two full turns'],
        ],
        2,
        ['two'],
        'Each crankshaft turn covers two strokes. How many turns for all four?',
      ),
    ],
    find: [
      find('intakeValve1', 'Intake valve', 'Valves are at the top of the cylinder, in the head above the first piston.', [
        ['piston1', 'Piston'],
        ['crank', 'Crankshaft'],
      ]),
      find('exhaustValve1', 'Exhaust valve', 'It sits beside the intake valve, on the side where burned gas leaves.', [
        ['intakeValve1', 'Intake valve'],
        ['piston1', 'Piston'],
      ]),
    ],
  },
  {
    id: 'four-needs',
    milestone: 'm1',
    title: 'The four needs',
    scene: 'needs',
    terms: ['spark plug', 'fuel injector'],
    hook: 'Every engine that runs needs the same four things. Remember them and you can start reasoning about any engine that will not run.',
    see: [
      ['air', '1. Air. The engine breathes air in on the intake stroke.'],
      ['fuel', '2. Fuel. A fuel injector sprays a measured squirt of fuel into the air.'],
      ['spark', '3. Spark. A spark plug makes a tiny lightning bolt that lights the mix at the right moment.'],
      ['compression', '4. Compression. The cylinder must seal well so the mix gets squeezed. A leaky cylinder gives a weak push.'],
      ['rule', 'Take away any one of the four and the engine will not run properly. Mechanics check air, fuel, spark and compression.'],
    ],
    play: {
      prompt: 'Switch off one need at a time and start the engine. Watch what each one does.',
      goal: 'Try each need missing once.',
      notes: [
        ['ok', 'All four present: it starts and runs smoothly.'],
        ['noAir', 'No air: it coughs and stalls. Fire cannot burn without air.'],
        ['noFuel', 'No fuel: the engine cranks over and over but never fires.'],
        ['noSpark', 'No spark: it also cranks but never fires. Air and fuel are there, but nothing lights them.'],
        ['noCompression', 'Low compression: it starts, but runs weak and shaky because the push leaks away.'],
      ],
    },
    check: [
      q(
        'An engine cranks but never fires. You check: the spark plug sparks and compression is good. Which need is missing?',
        [
          ['Fuel'],
          ['Compression', 'You already found compression is good. Low compression would still start but run weak.'],
          ['Spark', 'You already saw it spark. Rule it out and look at what is left.'],
        ],
        0,
        ['noFuel', 'fuel'],
        'Cranks, never fires, with good spark and good compression. Which of the four is left?',
      ),
      q(
        'Which part lights the air and fuel?',
        [
          ['The fuel injector', 'The injector adds fuel. It does not light anything.'],
          ['The piston', 'The piston gets pushed by the fire. It does not start it.'],
          ['The spark plug'],
        ],
        2,
        ['spark'],
        'Which part makes the tiny lightning bolt?',
      ),
      q(
        'An engine starts but runs weak and shaky. Which need do you suspect first?',
        [
          ['No spark at all', 'With no spark at all it would never fire. This one started.'],
          ['Compression'],
          ['No fuel at all', 'With no fuel at all it would never fire. This one started.'],
        ],
        1,
        ['noCompression', 'compression'],
        'It starts, so it has fuel and spark. Which need makes it weak when it leaks?',
      ),
    ],
    find: [
      find('plug1', 'Spark plug', 'It screws into the top of the engine, right above the first cylinder.', [
        ['injector1', 'Fuel injector'],
        ['piston1', 'Piston'],
      ]),
      find('injector1', 'Fuel injector', 'It points into the air on its way into the first cylinder.', [
        ['plug1', 'Spark plug'],
        ['radiator', 'Radiator'],
      ]),
    ],
  },
  {
    id: 'air-paths',
    milestone: 'm1',
    title: 'Two kinds of air filter',
    scene: 'filters',
    replaces: [40],
    terms: ['air filter', 'cabin filter'],
    hook: 'A car has two separate air supplies: one for the engine and one for the people inside. Your first two repairs are on these.',
    see: [
      ['engine', 'The engine air filter cleans the air the engine breathes. Dust inside an engine wears the cylinders and pistons.'],
      ['cabin', 'The cabin filter cleans the air that blows out of the vents onto the driver and passengers.'],
      ['apart', 'The two never mix. A dirty cabin filter does not change how the engine runs.'],
      ['clog', 'Over time, filters fill with dirt and block the flow. That is why they get replaced.'],
    ],
    play: {
      prompt: 'Clog each filter in turn and see who notices.',
      goal: 'Clog both filters.',
      notes: [
        ['engineClogged', 'Engine air filter clogged: the engine gets less air and feels weak when the driver presses the gas.'],
        ['cabinClogged', 'Cabin filter clogged: weak airflow from the vents and a musty smell. The engine runs fine.'],
      ],
    },
    check: [
      q(
        'A customer says the vents barely blow, but the engine feels normal. Which filter do you check?',
        [
          ['The engine air filter', 'A clogged engine air filter makes the engine weak. This engine feels normal.'],
          ['The cabin filter'],
          ['The fuel injector', 'The injector is part of the engine. The vents are the problem here.'],
        ],
        1,
        ['cabinClogged', 'cabin'],
        'Weak vents, normal engine. Which filter feeds the vents?',
      ),
      q(
        'Why does an engine need clean air?',
        [
          ['Dust wears the cylinders and pistons'],
          ['Clean air smells better in the cabin', 'That is the cabin filter’s job. The engine air never reaches the cabin.'],
          ['It cools the battery', 'Engine air goes into the cylinders, not over the battery.'],
        ],
        0,
        ['engine'],
        'What does dust do once it gets inside an engine?',
      ),
      q(
        'Which of the four needs does a badly clogged engine air filter starve?',
        [
          ['Spark', 'The spark plug still sparks. Think about what the filter lets through.'],
          ['Compression', 'The cylinders still seal. The filter controls what comes in.'],
          ['Air'],
        ],
        2,
        ['engineClogged'],
        'A filter full of dirt blocks the flow of what?',
      ),
    ],
    find: [
      find('airFilter', 'Engine air filter', 'It sits in a box on top of the engine, where outside air comes in.', [
        ['cabinFilter', 'Cabin filter'],
        ['battery', 'Battery'],
      ]),
      find('cabinFilter', 'Cabin filter', 'It sits behind the dashboard, in the air path to the vents.', [
        ['airFilter', 'Engine air filter'],
        ['radiator', 'Radiator'],
      ]),
    ],
  },
]
export const pathById = Object.fromEntries(pathLessons.map((l) => [l.id, l]))

// Beats in order. Progress lives in s.learning.study while a lesson is open
// and finished ids in s.learning.studied.
export const beats = ['hook', 'see', 'play', 'check', 'find', 'done']

export function openStudy(p, id) {
  if (!pathById[id]) throw new RangeError('Unknown lesson ' + id)
  if (p.study?.id !== id) p.study = { id, beat: 0, line: 0, q: 0, f: 0, misses: 0, retry: false }
  return p.study
}
const lesson = (p) => pathById[p.study.id]

// Move forward one step inside see, or to the next beat. Play is finished
// by the scene reporting its goal (`played`).
export function advance(p) {
  const st = p.study,
    l = lesson(p)
  const beat = beats[st.beat]
  if (beat === 'see' && st.line < l.see.length - 1) {
    st.line++
    return st
  }
  if (beat !== 'hook' && beat !== 'see') return st
  st.beat++
  return st
}
export function played(p) {
  if (beats[p.study.beat] === 'play') p.study.beat++
  return p.study
}

// Answer the current check question. A wrong answer explains that choice
// and asks the reworded question. Questions never advance on a guess.
export function answer(p, choice) {
  const st = p.study,
    l = lesson(p)
  if (beats[st.beat] !== 'check') return { ok: false, feedback: '' }
  const item = l.check[st.q]
  if (choice !== item.answer) {
    st.misses++
    st.retry = true
    return { ok: false, feedback: item.choices[choice]?.feedback || 'Not quite. Try again.' }
  }
  st.retry = false
  st.q++
  if (st.q === l.check.length) st.beat++
  return { ok: true, feedback: '' }
}

// Locate a part on the car. Returns the hint when the pick is wrong.
export function locate(p, id) {
  const st = p.study,
    l = lesson(p)
  if (beats[st.beat] !== 'find') return { ok: false, feedback: '' }
  const target = l.find[st.f]
  if (id !== target.id) {
    st.misses++
    const other = target.others.find(([k]) => k === id)
    return {
      ok: false,
      // Name the target so "It" never seems to point at the wrong part.
      feedback: other ? 'That is the ' + other[1].toLowerCase() + '. ' + target.where.replace(/^It /, 'The ' + target.name.toLowerCase() + ' ') : target.where,
    }
  }
  st.f++
  if (st.f === l.find.length) {
    st.beat++
    if (!Array.isArray(p.studied)) p.studied = []
    if (!p.studied.includes(st.id)) p.studied.push(st.id)
  }
  return { ok: true, feedback: '' }
}
export function closeStudy(p) {
  delete p.study
}

// Lines on screen so far, for "what you learned" and the content test.
export function taught(l) {
  return Object.fromEntries([...l.see, ...l.play.notes])
}

// The order a choice list is shown in never depends on the answer index
// being first. Shuffle deterministically per question and attempt.
export function order(item, salt) {
  const idx = item.choices.map((_, i) => i)
  const k = (salt * 7 + item.prompt.length) % idx.length
  return [...idx.slice(k), ...idx.slice(0, k)]
}

export function validStudy(p) {
  if (p.studied !== undefined && !(Array.isArray(p.studied) && p.studied.every((id) => pathById[id])))
    return false
  const st = p.study
  if (st === undefined) return true
  const l = pathById[st?.id]
  return (
    !!l &&
    [st.beat, st.line, st.q, st.f, st.misses].every((n) => Number.isInteger(n) && n >= 0) &&
    st.beat < beats.length &&
    st.line < l.see.length &&
    st.q <= l.check.length &&
    st.f <= l.find.length
  )
}
