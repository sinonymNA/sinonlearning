// Each task identifies one or more real model parts in sequence.
// A condition is an additional observation in the running simulation.
const chassis = {
  'Manual transmissions': [
    [
      'Disconnecting drive',
      'A clutch lets the engine keep turning while the gearbox input slows.',
      'A spring clamps the friction disc between the pressure plate and flywheel. Releasing the clamp interrupts drive.',
      'Sliding friction heats the disc at roughly torque × angular speed difference.',
      'Trace torque from the rear face of the engine to the ratio-changing unit through the coupling.',
      'flywheel clutch gearbox',
      'What heats a slipping disc?',
      'Relative rotation under load',
      'Equal input and output speeds',
    ],
    [
      'Choosing a ratio',
      'Low gear gives the wheels more turning force at a lower speed.',
      'A small driving gear turns a larger gear more slowly. The differential usually adds another reduction.',
      'Ideal output torque = input torque × driven teeth / driving teeth.',
      'Pick the housing for the five ratios, then the unit sharing torque between the wheels.',
      'gearbox diff',
      'A 15-tooth driver turns a 45-tooth gear. Output speed?',
      'One third of input',
      'Triple the input',
    ],
  ],
  'Automatic transmissions': [
    [
      'Fluid coupling comparison',
      'A conventional automatic can use moving oil to couple the engine to the transmission.',
      'The converter impeller circulates fluid through a turbine. A stator redirects return flow. Compare with this car’s dry friction coupling.',
      'Near stall, the stator reaction allows torque multiplication. Lock-up reduces cruising losses.',
      'Find the manual component whose launch role a converter would take over.',
      'clutch',
      'What can reduce converter slip at cruise?',
      'A lock-up clutch',
      'A larger oil cooler',
    ],
    [
      'Selecting ratios under load',
      'Automatic transmissions can shift by controlling internal clutches.',
      'A planetary set has a sun, planets, carrier and ring. Holding one element changes the speed relation between the others.',
      'A held ring and driven sun give carrier speed = sun speed × sun teeth / (sun teeth + ring teeth).',
      'Select the manual assembly that a planetary automatic would replace.',
      'gearbox',
      'With the ring held and sun driven, what happens to the carrier?',
      'It turns slower than the sun',
      'It must stop',
    ],
  ],
  Drivetrain: [
    [
      'Cornering speeds',
      'Outside wheels travel farther during a turn.',
      'An open differential lets the two driven wheels rotate at different speeds while transmitting nearly equal torque.',
      'For equal side gears the carrier speed equals the mean of the two axle speeds.',
      'Select the assembly allowing different speeds, then the two front drive shafts in order 1, 2.',
      'diff axle1 axle2',
      'If axle speeds are 90 and 110 rpm, carrier speed?',
      '100 rpm',
      '20 rpm',
    ],
    [
      'Driving while steering',
      'The front shafts must turn even when the wheels steer.',
      'Constant velocity joints transmit rotation across changing angles. The inner joint commonly allows axial travel too.',
      'A torn flexible boot admits grit and can let grease escape. Joint wear may produce clicks under power on turns.',
      'Trace the drive on corner 1 from shaft to road wheel.',
      'axle1 wheel1',
      'What admits abrasive grit?',
      'A split joint boot',
      'A restricted cabin filter',
    ],
  ],
  Brakes: [
    [
      'Creating line pressure',
      'The booster assists the driver. The master cylinder turns push force into pressure.',
      'Brake fluid carries pressure to the wheel pistons. Gas bubbles compress and can lengthen pedal travel.',
      'Ignoring losses, pressure equals piston force divided by piston area.',
      'Follow the assist unit, pressure source and hydraulic control unit in that order.',
      'booster master abs',
      'Same force on half the master piston area gives…',
      'Double pressure',
      'Half pressure',
    ],
    [
      'Converting motion to heat',
      'A caliper presses friction material against a rotating disc.',
      'Friction slows the wheel. The disc stores heat until it can transfer that energy to the air.',
      'Kinetic energy is ½mv². Twice the road speed means four times the energy at the same mass.',
      'At corner 1 trace force from the clamp to the friction lining to the disc.',
      'caliper1 pad1 rotor1',
      'Double the approach speed. How much energy must a stop dissipate?',
      'Four times as much',
      'Twice as much',
    ],
    [
      'Anti-lock feedback',
      'ABS limits sustained wheel lock during braking.',
      'The controller compares wheel speed signals and can hold, reduce or rebuild hydraulic pressure.',
      'A missing pulse train can resemble a stopped wheel. Cross-check against other wheels before blaming the actuator.',
      'Find the speed detector at corner 1 and then the pressure modulator.',
      'speed1 abs',
      'One signal drops out on a straight cruise. Check first?',
      'Sensor and wiring',
      'Brake pad compound',
    ],
  ],
  Steering: [
    [
      'Rack motion',
      'Steering converts handwheel rotation into lateral motion.',
      'A pinion moves the toothed rack. Tie rods then turn the steering knuckles.',
      'For pinion pitch radius r and rotation θ in radians, ideal rack travel is rθ.',
      'Select the driver input and the unit producing side-to-side travel.',
      'steering rack',
      'What motion leaves a rack?',
      'Linear travel',
      'Continuous shaft rotation',
    ],
    [
      'Front geometry',
      'Front tires on this car provide both propulsion and steering.',
      'The inside wheel follows a tighter arc than the outside wheel, requiring different steer angles for ideal rolling.',
      'In ideal low-speed steering, the extended wheel axes meet on the rear axle line.',
      'Find both steered road wheels, 1 then 2.',
      'wheel1 wheel2',
      'Which turns through the larger steering angle?',
      'Inside wheel',
      'Outside wheel',
    ],
  ],
  Suspension: [
    [
      'Controlling rebound',
      'Springs carry load and store energy. Dampers settle the bouncing.',
      'Fluid forced through damper valves resists suspension motion and dissipates energy.',
      'For a simple viscous model, resisting force magnitude is damping coefficient × speed.',
      'Locate the damper assembly supporting front corner 1.',
      'strut1',
      'Repeated bouncing after a bump suggests…',
      'Insufficient damping',
      'Excess tire tread',
    ],
    [
      'Supporting a rotating hub',
      'The wheel bearing carries load while allowing low-friction rotation.',
      'Rolling elements transfer radial and lateral loads through hardened races.',
      'A pitted race can cause speed-related rumble. Noise that changes with cornering load is a clue, not a verdict.',
      'Select road wheel 1 and its rolling support.',
      'wheel1 bearing1',
      'Which variable best distinguishes bearing noise from engine noise?',
      'Road speed at different gears',
      'Coolant temperature',
    ],
  ],
  HVAC: [
    [
      'Passenger air path',
      'Cabin and engine air pass through separate filters.',
      'A clogged cabin element restricts ventilation and can slow glass demisting.',
      'A high pressure drop across a filter can reduce airflow even when the blower motor draws power.',
      'Choose the passenger filter, then the combustion air filter.',
      'cabinFilter airFilter',
      'Weak vent flow at high blower speed warrants inspecting…',
      'Cabin element',
      'Engine intake element',
    ],
    [
      'Heat rejection',
      'Air conditioning moves heat from cabin air to outside air.',
      'Refrigerant absorbs heat in the evaporator and rejects heat at the condenser. A shared cooling fan can assist the condenser at idle.',
      'Condenser heat rejection equals evaporator heat input plus compressor work at steady state.',
      'Select the fan that helps move outside air at a standstill.',
      'fan',
      'Why can a failed fan impair cooling in traffic?',
      'Less airflow over the condenser',
      'More airflow at the evaporator',
    ],
  ],
  'Exhaust and emissions': [
    [
      'Reaction and sensing',
      'An oxygen sensor samples exhaust. A catalyst helps convert harmful gases.',
      'Around stoichiometric combustion a three-way catalyst can oxidize carbon monoxide and hydrocarbons while reducing nitrogen oxides.',
      'A misfire can leave both oxygen and fuel in exhaust. A lean indication alone cannot prove fuel starvation.',
      'Locate the exhaust oxygen sensor, then the catalytic treatment unit.',
      'oxygen converter',
      'Can a misfire leave excess oxygen?',
      'Yes, combustion was incomplete',
      'No, unburned fuel consumes it all',
    ],
    [
      'Exhaust sound',
      'A muffler reduces pressure pulsations reaching the tailpipe.',
      'Chambers and passages reflect waves, while absorptive material can dissipate acoustic energy.',
      'A four-cylinder four-stroke produces two evenly spaced firing events per revolution. Pulse rate in Hz = rpm / 30.',
      'Follow the exhaust from the treatment unit to the sound attenuator.',
      'converter muffler',
      'Main pulse rate at 900 rpm?',
      '30 Hz',
      '15 Hz',
    ],
  ],
  'Boost systems': [
    [
      'Air density',
      'A compressor can force a greater mass of air into each cylinder.',
      'Compression also heats air. An intercooler can recover some density before combustion. This training engine is naturally aspirated.',
      'For an ideal gas, density is proportional to absolute pressure divided by absolute temperature.',
      'Select the sensor measuring inlet air mass on the unboosted car.',
      'maf',
      'At equal pressure, colder air is…',
      'Denser',
      'Less dense',
    ],
    [
      'Compressor power',
      'Turbochargers use exhaust energy. A belt-driven supercharger draws crankshaft power.',
      'An exhaust turbine drives a compressor on a common shaft. A wastegate can divert gas around the turbine.',
      'Mechanical drive trades engine shaft work for rapid response. A turbine can increase exhaust backpressure.',
      'Compare the crankshaft and accessory drive as potential power sources for mechanical boost.',
      'crank belt',
      'What would a wastegate bypass?',
      'Exhaust turbine',
      'Intake filter',
    ],
  ],
  Diagnostics: [
    [
      'A slow crank',
      'Measure supply health before replacing a starter.',
      'Battery voltage can collapse under load. Corroded cables can lose voltage even with a healthy battery.',
      'At 150 A, just 0.02 Ω of added resistance drops 3 V by Ohm’s law.',
      'Trace the source and cranking motor. Compare the tutor voltage before and during a start.',
      'battery starter',
      'A 150 A load across 0.02 Ω loses…',
      '3 V',
      '0.13 V',
    ],
    [
      'Finding a cylinder fault',
      'A misfire describes uneven combustion, without identifying its cause.',
      'Check spark delivery, fuel and compression. A code for cylinder 3 narrows the search to one chamber.',
      'If a misfire follows a coil during a controlled swap, that increases evidence against the coil.',
      'Identify the two ignition components on cylinder 3 in electrical order.',
      'coil3 plug3',
      'What supports a coil diagnosis?',
      'Fault moves with the coil',
      'Clearing the code',
    ],
  ],
  'Hybrid and EV fundamentals': [
    [
      'Separate supply domains',
      'Electric vehicles can have both a low-voltage supply and a dangerous traction battery.',
      'A DC converter can feed low-voltage accessories from a traction pack. Removing low-voltage power cannot prove a high-voltage circuit safe.',
      'Only qualified personnel using the specified isolation and verification procedure should approach high-voltage work.',
      'Identify this car’s low-voltage store and the generator a converter could replace.',
      'battery alternator',
      'Does isolating 12 V prove absence of traction voltage?',
      'No, separate verification is required',
      'Yes, all sources are isolated',
    ],
    [
      'Regenerative braking',
      'A traction motor can act as a generator while slowing the vehicle.',
      'Blended brakes supplement regeneration with friction when the battery cannot accept enough charge.',
      'Recovered energy is bounded by the kinetic energy change and conversion losses.',
      'Find the friction pair at corner 1 needed even when regeneration is fitted.',
      'pad1 rotor1',
      'Why keep friction brakes?',
      'Charge acceptance can be limited',
      'They increase battery voltage directly',
    ],
  ],
}

const engine = {
  'Workshop safety': [
    [
      'Prevent an unexpected start',
      'A stopped crankshaft can move suddenly if the starter gets power.',
      'Identify energy sources before service. In a real workshop follow the specified isolation procedure and prevent a restart.',
      'Even with the engine stopped, thermal energy remains and an electric cooling fan may be commanded on.',
      'Switch the engine off, select the source of cranking power and then the motor it supplies.',
      'battery starter',
      'Which can move with the crank stationary?',
      'An electric fan',
      'A directly keyed crank sprocket',
      'off',
    ],
    [
      'Stored heat',
      'A hot cooling system can hold scalding liquid under pressure.',
      'Never open a hot system. Let it cool and follow the vehicle procedure. Loss of pressure can cause rapid boiling.',
      'Lowering pressure lowers saturation temperature, so liquid can flash into vapor.',
      'Identify the heat exchanger for coolant, then a flexible coolant connection. Leave the system sealed.',
      'radiator hose',
      'Why can hot coolant suddenly turn to vapor?',
      'The pressure drops',
      'The belt stops',
    ],
  ],
  'Tools and measurement': [
    [
      'Voltage versus current',
      'Voltage is a potential difference between two points.',
      'A voltmeter measures in parallel. An ammeter has a low-resistance current path and requires a different connection.',
      'A meter on a current range across a battery can create a short. Verify lead sockets and mode before contact.',
      'Select the 12 V store, then its positive and negative posts in order.',
      'battery terminalPos terminalNeg',
      'Which meter mode measures across both posts?',
      'DC volts',
      'DC amps',
    ],
    [
      'Torque and leverage',
      'Turning effect depends on both force and distance from the axis.',
      'Socket fit helps protect a bolt. A torque wrench controls the applied moment when tightening.',
      'Torque magnitude is force × perpendicular lever arm. Thread friction changes the clamp load for a given torque.',
      'Find the wheel at corner 1 and its retaining hardware.',
      'wheel1 lug1',
      '100 N perpendicular to a 0.3 m lever gives…',
      '30 N·m',
      '300 N·m',
    ],
  ],
  'Engine anatomy': [
    [
      'Converting motion',
      'Cylinder pressure pushes the piston. A rod turns the crankshaft.',
      'A wrist pin lets the rod swing as the crank rotates. Watch how the lower end moves sideways.',
      'Stroke is twice the crank radius. This 43 mm crank throw gives 86 mm of travel.',
      'Follow force from the piston crown through its pivot and link to the rotating shaft, cylinder 1.',
      'piston1 pin1 rod1 crank',
      'Which part swings as it transmits force?',
      'Connecting rod',
      'Cylinder liner',
    ],
    [
      'Sealing the bore',
      'Piston rings seal against a round cylinder wall.',
      'Compression rings limit gas leakage into the crankcase. An oil-control ring meters the oil film.',
      'Leak-down into the crankcase can implicate rings or bore damage. A pressure reading alone cannot locate the leak.',
      'Select cylinder 2’s sealing pack and the surface it slides against.',
      'rings2 liner2',
      'What can worn rings increase?',
      'Blow-by into the crankcase',
      'Camshaft speed',
    ],
    [
      'Swept volume',
      'Displacement counts the space swept by all pistons.',
      'Bore is cylinder diameter. Stroke is travel between top and bottom dead centers.',
      'Four cylinders × π × (41 mm)² × 86 mm ≈ 1.82 L. Combustion chamber clearance is excluded.',
      'Select the wall and moving crown of cylinder 1. Set crank angle to 180° for maximum volume.',
      'liner1 piston1',
      'A larger bore at equal stroke gives…',
      'More displacement',
      'Less displacement',
      'bottom',
    ],
    [
      'Keeping time',
      'One camshaft turn schedules two crankshaft turns.',
      'The timing drive keeps valve opening aligned with piston position. The cams separately control intake and exhaust.',
      'Without slip, chain speed is common to both sprockets. Double the teeth halves the rotational speed.',
      'Trace the drive from the crank sprocket through the chain to the intake sprocket.',
      'crankGear chain intakeGear',
      'At 2,400 rpm crank speed, cam speed?',
      '1,200 rpm',
      '4,800 rpm',
    ],
  ],
  'Four-stroke cycle': [
    [
      'Intake stroke',
      'A descending piston draws fresh charge through an open inlet.',
      'Increasing volume lowers cylinder pressure relative to the intake manifold.',
      'In this model the inlet begins opening at 350° and finishes closing at 580° to represent finite gas inertia.',
      'Locate the inlet valve for cylinder 1 and set the crank between 410° and 510°.',
      'intakeValve1',
      'What drives incoming flow?',
      'A pressure difference',
      'Rising exhaust pressure alone',
      'intake',
    ],
    [
      'Compression stroke',
      'The rising piston squeezes trapped charge before ignition.',
      'Both valves must seal to build pressure. An inlet that remains open can push charge back upstream.',
      'An ideal adiabatic model gives pressure proportional to volume raised to −γ. Real compression loses heat.',
      'Select piston 1 and set a rising stroke with both valves shut, 610–690°.',
      'piston1',
      'If a valve leaks, trapped pressure usually…',
      'Falls',
      'Rises',
      'compression',
    ],
    [
      'Power stroke',
      'Burning mixture raises pressure and does work on the piston.',
      'Force through the rod turns the crank. At dead center the moment arm approaches zero, even under high pressure.',
      'Cylinder work over an expansion is the integral of pressure with respect to volume.',
      'Select rod 1 and move to 40–110° after firing TDC.',
      'rod1',
      'At exact TDC the gas-force turning moment is…',
      'Near zero',
      'At its maximum',
      'power',
    ],
    [
      'Exhaust stroke',
      'A rising piston pushes burned gas out of the cylinder.',
      'The exhaust valve opens before bottom dead center. Early pressure release reduces pumping work on the return stroke.',
      'Exhaust lift runs from 140° to 370° in the training model.',
      'Find cylinder 1’s outlet valve and set the crank to 220–310°.',
      'exhaustValve1',
      'Why open before the return stroke?',
      'Let pressure escape early',
      'Trap exhaust for compression',
      'exhaust',
    ],
    [
      'Valve overlap',
      'The inlet and outlet can open together near one top dead center.',
      'A piston reaches the top twice in each cycle. Near 360° exhaust is ending and intake beginning.',
      'Here overlap is 370° − 350° = 20° crank, equivalent to 10° cam rotation.',
      'Select inlet then outlet valves on cylinder 1. Set both lifts above zero near 360°.',
      'intakeValve1 exhaustValve1',
      'At which TDC does overlap occur?',
      'Between exhaust and intake',
      'Between compression and power',
      'overlap',
    ],
    [
      'Firing order',
      'Four evenly spaced power events share two crank revolutions.',
      'The firing order 1, 3, 4, 2 spreads torque impulses over the cycle.',
      '720° / 4 = 180° between events. Cylinders 1 and 4 share piston height yet differ by one full crank turn in cycle phase.',
      'Select spark plugs in firing order. Start with cylinder 1.',
      'plug1 plug3 plug4 plug2',
      'Which cylinder begins power at 540°?',
      'Cylinder 2',
      'Cylinder 4',
    ],
  ],
  'Air and fuel': [
    [
      'Inlet restriction',
      'An air filter traps debris before it reaches sensitive parts.',
      'Heavy dust loading increases restriction. At high demand the cylinders may receive less air.',
      'Across a restriction the pressure drop often grows approximately with the square of flow rate.',
      'Select the inlet element and then the air mass sensor.',
      'airFilter maf',
      'Where might restriction be most obvious?',
      'High airflow demand',
      'Stationary engine with no airflow',
    ],
    [
      'Supplying fuel',
      'The pump moves fuel from storage to the engine.',
      'Injectors meter fuel by opening briefly. A pressure drop can reduce fuel delivery at equal opening time.',
      'For a fixed orifice, liquid flow is approximately proportional to the square root of differential pressure.',
      'Select the fuel store followed by its pump. Set the crank to the cylinder 1 injection window around 400°.',
      'tank fuelPump',
      'Which can reduce delivered fuel at equal pulse duration?',
      'Lower differential pressure',
      'Larger injector flow area',
      'injection',
    ],
  ],
  Ignition: [
    [
      'Creating a spark',
      'The ignition coil supplies enough voltage to jump a spark gap.',
      'Primary current builds a magnetic field. Switching off primary current rapidly changes flux and induces voltage.',
      'Before switching, an ideal coil stores ½LI² joules. Doubling current would quadruple energy at constant inductance.',
      'Trace the ignition path on cylinder 1 from coil to gap. Set crank to 715° for the spark command.',
      'coil1 plug1',
      'What creates the high secondary voltage?',
      'Rapid flux change',
      'Steady battery voltage alone',
      'spark',
    ],
    [
      'Localizing a misfire',
      'A dedicated coil can fail on one cylinder.',
      'The coil connector carries the low-voltage circuit. Loss of that connection can stop energy reaching the plug.',
      'Compare a single-cylinder pattern against shared supply loss before disturbing any parts.',
      'Identify the low-voltage connection and coil for the cylinder firing second.',
      'connector3 coil3',
      'A shared supply failure may affect…',
      'Multiple cylinders',
      'Only the last cylinder',
    ],
  ],
  Lubrication: [
    [
      'Wet sump',
      'Oil collects in a pan below the crankshaft.',
      'The pickup draws oil from the sump. A dipstick indicates stored oil level under the specified checking conditions.',
      'Level and pressure measure different things. A full sump cannot rule out a failed pump.',
      'Stop the engine and select the level gauge, storage pan and drain in order.',
      'dipstick sump drain',
      'Can a full sump coexist with zero running pressure?',
      'Yes, if pumping fails',
      'No, pressure follows level exactly',
      'off',
    ],
    [
      'Filtering oil',
      'The oil filter catches particles circulating in lubricant.',
      'The engine needs oil flow as well as pressure. A blocked filter may force a bypass valve open.',
      'Higher viscosity and debris both increase differential pressure across filter media.',
      'Identify the oil filter. With a healthy assembled engine, start and observe positive oil pressure.',
      'oilFilter',
      'What might a bypass preserve during blockage?',
      'Oil flow',
      'Perfect filtration',
      'pressure',
    ],
  ],
  Cooling: [
    [
      'Controlling warm-up',
      'A thermostat regulates coolant flow to the radiator.',
      'A cold engine benefits from limited radiator flow. As it warms, the valve opens to reject more heat.',
      'A valve stuck open can delay warm-up. A closed valve can cause overheating even with a working fan.',
      'Follow the flow control valve to the heat exchanger.',
      'thermostat radiator',
      'Which fault can delay warm-up?',
      'Stuck open',
      'Stuck closed',
    ],
    [
      'Traffic overheating',
      'Airflow carries heat away from coolant at the radiator.',
      'Road speed can mask a failed fan. At idle the system relies more on fan-assisted airflow.',
      'Heat transfer depends on surface area, temperature difference and airflow-dependent convection.',
      'Locate the heat exchanger and its forced-air device.',
      'radiator fan',
      'Normal at speed but hot in a queue. Check first?',
      'Fan operation',
      'Spark plug gap',
    ],
  ],
  'Electrical fundamentals': [
    [
      'Circuit protection',
      'A fuse opens when excessive current heats its element.',
      'The fuse protects downstream wiring against overheating. An oversized substitute can leave wires unprotected.',
      'Resistive heating power equals current squared times resistance.',
      'Locate the supply and then the protective device.',
      'battery fuse',
      'Current doubles at constant resistance. Heating power?',
      'Four times',
      'Twice',
    ],
    [
      'Return path',
      'The negative connection completes the vehicle’s electrical return path.',
      'A loose connection can show normal voltage with little load yet fail when a motor draws current.',
      'A resistive joint dissipates heat locally. A loaded voltage-drop measurement can reveal it.',
      'Choose the cranking motor and then the battery return terminal.',
      'starter terminalNeg',
      'When does a resistive joint show the largest voltage drop?',
      'During cranking',
      'With no load',
    ],
  ],
  'Starting and charging': [
    [
      'Starting torque',
      'A motor turns the engine before combustion sustains rotation.',
      'A small starter pinion engages a large gear on the flywheel. Gear reduction increases available crank torque.',
      'After starting, the starter disengages to avoid being driven to excessive speed.',
      'Trace the cranking motor to the engine’s rotating inertia store.',
      'starter flywheel',
      'Why disengage after firing?',
      'Avoid motor overspeed',
      'Increase friction',
    ],
    [
      'Charging path',
      'The running engine drives a generator to supply electrical loads.',
      'A belt carries power to an alternator. Rectification converts its alternating output to direct current.',
      'To charge, regulated terminal voltage generally exceeds battery open-circuit voltage in this model.',
      'Select the drive belt, generator and battery. Run the healthy engine until voltage exceeds 13 V.',
      'belt alternator battery',
      'A missing drive belt can cause…',
      'Battery discharge while running',
      'Permanent full charge',
      'charging',
    ],
  ],
  'Engine management': [
    [
      'Feedback control',
      'Engine management uses inlet and exhaust measurements to adjust fueling.',
      'Intake air mass helps estimate fuel demand. Exhaust oxygen reveals mixture trends after combustion.',
      'Positive fuel trim means added fuel relative to the base command. Unmetered air can cause this correction.',
      'Identify the inlet mass sensor and then the exhaust feedback sensor.',
      'maf oxygen',
      'What can make the controller add fuel?',
      'Air entering after the mass sensor',
      'An already rich exhaust indication',
    ],
  ],
}

export const lessons = Object.entries({ ...engine, ...chassis }).flatMap(([topic, rows]) =>
  rows.map(
    ([title, beginner, intermediate, advanced, task, path, question, answer, wrong, condition]) => ({
      topic,
      title,
      beginner,
      intermediate,
      advanced,
      task,
      ids: path.split(' '),
      question,
      answer,
      wrong,
      condition,
    }),
  ),
)

import { cycle } from './sim.mjs'

export function observed(condition, s) {
  const c = cycle(s.angle, 1)
  switch (condition) {
    case undefined:
      return true
    case 'off':
      return s.status === 'off' && s.rpm === 0
    case 'bottom':
      return Math.abs(c.phase - 180) <= 1
    case 'intake':
      return c.phase >= 410 && c.phase <= 510
    case 'compression':
      return c.phase >= 610 && c.phase <= 690
    case 'power':
      return c.phase >= 40 && c.phase <= 110
    case 'exhaust':
      return c.phase >= 220 && c.phase <= 310
    case 'overlap':
      return c.intake > 0 && c.exhaust > 0
    case 'spark':
      return c.spark
    case 'injection':
      return c.injection
    case 'charging':
      return s.status === 'running' && s.voltage > 13
    case 'pressure':
      return s.status === 'running' && s.oilPressure > 0
    default:
      throw Error('Unknown observation ' + condition)
  }
}

export function enroll(index = 0) {
  return { index, level: 'beginner', results: {}, history: [], identified: [] }
}
export function startPractice(p, now) {
  p.active = { since: now, step: 0, hints: 0, misses: 0 }
}
export function accepts(id, selected) {
  return id === selected || (/^(intake|exhaust)Valve\d$/.test(id) && selected === id + 'B')
}
export function assess(s, action, value, now = Date.now()) {
  const p = s.learning,
    l = lessons[p.index],
    a = p.active
  if (!a) return
  const id = l.ids[a.step]
  if (action === 'hint' && id) {
    a.hints++
    return
  }
  if (action === 'identify' && id) {
    if (!accepts(id, value)) {
      a.misses++
      return 'Try again. Check the function, position and sequence.'
    }
    if (a.step === l.ids.length - 1 && !observed(l.condition, s)) {
      a.misses++
      return 'Right part. Match the operating condition in the task, then check again.'
    }
    if (!p.identified.includes(value)) p.identified.push(value)
    a.step++
    return 'Correct selection.'
  }
  if (action !== 'answer' || id) return
  const pass = value === l.answer
  const result = {
    title: l.title,
    pass,
    misses: a.misses,
    hints: a.hints,
    elapsed: Math.max(0, now - a.since),
  }
  if (result.pass && !result.hints && !result.misses) {
    if (!Array.isArray(p.credits)) p.credits = []
    if (!p.credits.includes(l.title)) p.credits.push(l.title)
  }
  p.results[l.title] = result
  p.history = [result, ...p.history].slice(0, 200)
  delete p.active
  return pass ? 'Correct.' : 'Review the explanation and retry.'
}

export const glossary = {
  ABS: 'Anti-lock braking system. Adjusts pressure to limit wheel lock.',
  Bore: 'Internal diameter of a cylinder.',
  Camshaft: 'Rotating shaft whose shaped lobes control valve opening.',
  Crankshaft: 'Shaft carrying offset journals that convert rod force to torque.',
  Displacement: 'Total volume swept by the pistons in one stroke.',
  HVAC: 'Heating, ventilation and air conditioning.',
  Inductance: 'Property of a circuit that opposes changes in current.',
  Misfire: 'A cylinder fails to produce the expected combustion event.',
  RPM: 'Revolutions per minute. Engine speed is measured at the crankshaft.',
  Stoichiometric: 'Fuel and oxygen in the proportions needed for complete combustion.',
  Stroke: 'Travel from one end of piston motion to the other.',
  TDC: 'Top dead center. The piston is at the top of its travel.',
  Torque: 'Turning moment of a force about an axis.',
  Trim: 'Correction the controller applies to its base fueling command.',
}
