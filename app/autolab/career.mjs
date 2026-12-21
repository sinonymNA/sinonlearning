import { lessons, enroll } from './curriculum.mjs'
import { begin, cases, orders } from './service.mjs'
import { mastered } from './review.mjs'

// Teaching order is independent of the free-practice menus.
export const chapters = [
  [
    'First day in the bay',
    'Prevent a surprise start, recognize stored heat and service both air filters.',
    [0, 1, 40],
    'air cabin',
  ],
  [
    'Tools and starting',
    'Follow current from the battery to the starter. Distinguish a poor connection from a failed motor.',
    [2, 3, 22, 23, 24, 25],
    'terminal battery fuse starter belt alternator',
  ],
  [
    'Inside the engine',
    'Track the motion of the piston, trace the oil supply and restore oil pressure.',
    [4, 5, 6, 18, 19],
    'oil oilPump gasket',
  ],
  [
    'The four strokes',
    'Trace two crank revolutions. Use compression and ignition tests to explain a weak cylinder.',
    [7, 8, 9, 10, 11, 12, 13, 16, 17],
    'coil plug compressionTest',
  ],
  [
    'Air, fuel and emissions',
    'Trace mixture control from intake to exhaust and distinguish air leaks from fuel faults.',
    [14, 15, 26, 42, 43, 44, 45],
    'maf vacuum injector fuelPump oxygen',
  ],
  [
    'Managing heat',
    'Investigate a hot engine. Restore circulation, heat rejection and airflow.',
    [20, 21, 41],
    'hose thermostat fan radiator waterPump',
  ],
  [
    'Contact with the road',
    'Support the car, inspect tire wear and trace hydraulic pressure to both front wheels.',
    [33, 34, 35],
    'wheel rotation pads rotor abs',
  ],
  [
    'Steering and ride',
    'Separate steering geometry, wheel play and damping faults.',
    [36, 37, 38, 39],
    'bearing strut arm',
  ],
  [
    'Delivering torque',
    'Compare transmissions, trace torque through a turn and prove the clutch releases.',
    [27, 28, 29, 30, 31, 32],
    'axle clutch',
  ],
  [
    'Engine builder',
    'Use evidence to localize leakage. Restore timing and rebuild the S1 on the stand.',
    [46, 47],
    'timing headService headSeal rebuild',
  ],
  [
    'Customer workshop',
    'Compare electric and combustion systems. Solve the S1 customer files without a named fault.',
    [48, 49],
    '',
  ],
].map(([name, brief, topics, jobs]) => ({ name, brief, topics, jobs: jobs ? jobs.split(' ') : [] }))
const qualifies = (r) => !r.abandoned && r.score >= 85 && r.safety === 0 && !r.unnecessary
export function career(s) {
  const p = s.learning || enroll()
  const passed = new Set(Array.isArray(p.credits) ? p.credits : [])
  for (const l of lessons) if (mastered(p.results[l.title])) passed.add(l.title)
  const records = (s.service?.history || []).filter(qualifies)
  const jobs = new Set(records.map((r) => r.job))
  const solved = new Set(
    records.filter((r) => r.exam && r.diagnosis && r.incorrect === 0).map((r) => r.caseId),
  )
  const remaining = Object.keys(cases).filter((id) => !solved.has(id))
  const count = Object.keys(cases).length - remaining.length
  const stages = chapters.map((ch, i) => {
    const tasks = [
      ...ch.topics.map((index) => ({
        type: 'lesson',
        id: index,
        label: lessons[index].title,
        done: passed.has(lessons[index].title),
        xp: 50,
      })),
      ...ch.jobs.map((id) => ({ type: 'job', id, label: orders[id][0], done: jobs.has(id), xp: 100 })),
    ]
    if (i === chapters.length - 1)
      tasks.push({
        type: 'case',
        label: 'Customer files · ' + count + ' / ' + Object.keys(cases).length,
        done: !remaining.length,
        xp: 0,
      })
    return {
      ...ch,
      tasks,
      completed: tasks.filter((t) => t.done).length,
      next: tasks.find((t) => !t.done),
    }
  })
  const level = stages.findIndex((c) => c.next)
  const earned = stages.flatMap((c) => c.tasks).reduce((n, t) => n + (t.done ? t.xp : 0), count * 150)
  return { stages, level, earned, remaining, graduated: level < 0 }
}
export function launch(s, random = Math.random) {
  const { stages, level, remaining } = career(s)
  const task = stages[level]?.next
  if (!task) return { error: 'Career complete.' }
  if (task.type === 'lesson') {
    const p = (s.learning ??= enroll())
    if (p.index !== task.id) {
      delete p.active
      p.index = task.id
    }
    return { mode: 'Learn' }
  }
  const w = s.service
  if (w && !w.done) return { mode: w.caseId ? 'Diagnose' : 'Repair' }
  const fault = task.type === 'case' ? remaining[Math.floor(random() * remaining.length)] : ''
  const result = begin(s, task.id || '', fault)
  if (!result.ok) return { error: result.message }
  if (fault) s.service.exam = true
  return { mode: fault ? 'Diagnose' : 'Repair' }
}
