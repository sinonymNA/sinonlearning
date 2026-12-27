import { lessons, enroll } from './curriculum.mjs'
import { pathById, openStudy } from './path.mjs'
import { begin, cases, orders } from './service.mjs'
import { mastered } from './review.mjs'
import { equipment, requiredPractice } from './toolkit.mjs'

// Teaching order is independent of the free-practice menus.
export const chapters = [
  [
    'What a car is and why it runs',
    'No tools yet. First see what each part of a car does and why an engine runs. Then change both air filters yourself.',
    ['car-jobs', 'power-flow', 'bay-rules', 'fire-push', 'push-spin', 'four-strokes', 'four-needs', 'air-paths'],
    'air cabin',
  ],
  [
    'Tools and starting',
    'The car won’t crank. Check voltage with a multimeter, then use the readings to tell a weak battery from a bad connection.',
    [2, 3, 22, 23, 24, 25],
    'terminal battery fuse starter belt alternator',
  ],
  [
    'Inside the engine',
    'Follow a piston down to the crankshaft. We’ll see why moving parts need oil, then use a drain pan and filter wrench to service them.',
    [4, 5, 6, 18, 19],
    'oil oilPump gasket',
  ],
  [
    'The four strokes',
    'Turn the crank through two full revolutions. Watch the valves, then test the spark and compression a cylinder needs to fire.',
    [7, 8, 9, 10, 11, 12, 13, 16, 17],
    'coil plug compressionTest',
  ],
  [
    'Air, fuel and emissions',
    'The engine runs lean. Follow air and fuel to the cylinders, then compare meter readings and injector flow to find out why.',
    [14, 15, 26, 42, 43, 44, 45],
    'maf vacuum injector fuelPump oxygen',
  ],
  [
    'Managing heat',
    'Why does the engine overheat in traffic? Trace coolant through the radiator, work on a cold system and test the fan after repair.',
    [20, 21, 41],
    'hose thermostat fan radiator waterPump',
  ],
  [
    'Contact with the road',
    'Trace pedal force to the brake pads. Then support the car, measure tire wear and learn why wheel nuts need a star pattern.',
    [33, 34, 35],
    'wheel rotation pads rotor abs',
  ],
  [
    'Steering and ride',
    'One wheel feels loose. Follow the steering linkage, check bearing play and see how the struts control bouncing.',
    [36, 37, 38, 39],
    'bearing strut arm',
  ],
  [
    'Delivering torque',
    'Trace engine torque through the clutch, gearbox and front axles. After fitting a clutch, use the rollers to check power transfer.',
    [27, 28, 29, 30, 31, 32],
    'axle clutch',
  ],
  [
    'Engine builder',
    'Locate a weak cylinder. Then line up the crank and cams, inspect the cylinder head and rebuild the engine on the stand.',
    [46, 47],
    'timing headService headSeal rebuild',
  ],
  [
    'Customer workshop',
    'Compare the S1 with an electric car. Then you’ll take customer complaints, choose your own tests and prove your repairs.',
    [48, 49],
    '',
  ],
].map(([name, brief, topics, jobs]) => ({ name, brief, topics, jobs: jobs ? jobs.split(' ') : [] }))
// Describe the next playable step without opening a job or changing the save.
export function briefing(s, stage) {
  const task = stage?.next
  if (!task)
    return 'You earned the S1 master mechanic rank! Keep practicing here and build hands-on skills with a qualified instructor.'
  if (task.type === 'lesson') {
    const study = pathById[task.id]
    if (study) {
      if (s.learning?.study?.id === task.id) return 'Let’s pick up where you left off. ' + study.hook
      return stage.completed === 0 ? stage.brief : study.hook
    }
    if (s.learning?.index === task.id && s.learning.active)
      return 'Let’s pick up where you left off. ' + lessons[task.id].task
    return stage.completed === 0 ? stage.brief : lessons[task.id].task
  }
  const order = s.service
  if (order && !order.done) {
    if (order.caseId)
      return 'Your customer is waiting. Review the evidence you’ve collected before choosing your next step.'
    if (s.removed.length)
      return 'You’ve got parts in the tray. Check what’s still off the car before you continue. Keep the engine off until it’s safe.'
    return 'Your last job is still open. Check the vehicle’s condition, finish the repair and verify your work.'
  }
  const last = order?.history?.at(-1)
  if (last && !last.abandoned && (task.type === 'case' ? last.exam : task.id === last.job)) {
    if (last.safety)
      return 'A safety check kept the last job from earning credit. Pause before each step and check that the car is safe to work on.'
    if (last.unnecessary)
      return 'An unnecessary replacement cost you credit. Use the inspection results to decide which parts you can reuse.'
    if (last.score < 85)
      return 'You verified the repair, but you need 85 points for credit. Check the tool and the order of work before each step.'
    if (task.type === 'case' && last.incorrect)
      return 'The last file needs another attempt. Test competing explanations before you commit to a diagnosis.'
  }
  if (task.type === 'case')
    return 'You’re running the bay. Interview the customer, test your theory and get the diagnosis right the first time for credit.'
  const train = requiredPractice({ toolSkills: s.toolSkills, service: { job: task.id } }, 'Repair')
  if (train) {
    if (train === 'socket')
      return 'First earn the ratchet and torque wrench. You’ll use them to release a clamp and tighten it to the S1 setting.'
    if (train === 'pan')
      return 'Earn a drain pan, filter wrench and funnel. Then catch the old oil, change the filter and check pressure after refilling.'
    return 'Let’s earn the ' + equipment[train].name.toLowerCase() + '. ' + equipment[train].description
  }
  if (task.id === 'air')
    return 'Your first filter job! Secure the car, release both clips and use your flashlight to check the pleats. Then fit a clean filter.'
  if (task.id === 'injector')
    return 'Learn each tool as you use it. Recover fuel pressure before opening the line, compare injector flow and test the seals.'
  return orders[task.id][2]
}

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
  const studied = new Set(Array.isArray(p.studied) ? p.studied : [])
  const stages = chapters.map((ch, i) => {
    // A learner who already qualified this chapter's repairs, or passed the
    // old lessons a new one replaces, keeps that progress.
    const legacy = ch.jobs.length > 0 && ch.jobs.every((j) => jobs.has(j))
    const tasks = [
      ...ch.topics.map((index) => {
        const study = pathById[index]
        if (study)
          return {
            type: 'lesson',
            id: index,
            label: study.title,
            done:
              studied.has(index) ||
              legacy ||
              (!!study.replaces && study.replaces.every((k) => passed.has(lessons[k].title))),
            xp: 50,
          }
        return {
          type: 'lesson',
          id: index,
          label: lessons[index].title,
          done: passed.has(lessons[index].title),
          xp: 50,
        }
      }),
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
    if (pathById[task.id]) {
      delete p.active
      openStudy(p, task.id)
      return { mode: 'Learn' }
    }
    delete p.study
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
