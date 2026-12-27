// AutoLab training powertrain. All angles in crank degrees, lengths in mm.
// This module owns simulation time. UI speed and pause determine seconds supplied.
export const firingOrder = [1, 3, 4, 2]
const strokes = ['power', 'exhaust', 'intake', 'compression']
const firing = [0, 540, 180, 360]
const wrap = (x) => ((x % 720) + 720) % 720
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const dt = 1 / 120

function lift(phase, open, close) {
  if (phase <= open || phase >= close) return 0
  return 9 * Math.sin((Math.PI * (phase - open)) / (close - open)) ** 2
}

export function cycle(angle, n) {
  if (!Number.isInteger(n) || n < 1 || n > 4) throw new RangeError('Select cylinder 1–4')
  const phase = wrap(angle - firing[n - 1])
  const theta = (phase * Math.PI) / 180
  const crankY = 43 * Math.cos(theta)
  const pinZ = 43 * Math.sin(theta)
  return {
    phase,
    stroke: strokes[Math.floor(phase / 180)],
    crankY,
    pinZ,
    pinY: crankY + Math.sqrt(143 ** 2 - pinZ ** 2),
    camAngle: wrap(angle) / 2,
    intake: lift(phase, 350, 580),
    exhaust: lift(phase, 140, 370),
    spark: phase >= 710 || phase < 2,
    injection: phase >= 350 && phase < 435,
  }
}

export function fresh() {
  return {
    status: 'off',
    angle: 0,
    rpm: 0,
    throttle: 0,
    load: 0,
    ticks: 0,
    remainder: 0,
    crankTime: 0,
    runTime: 0,
    reason: '',
    temp: 20,
    radiatorTemp: 20,
    coolant: 6,
    coolantPressure: 0,
    circulation: 0,
    fan: false,
    oil: 4,
    oilPressure: 0,
    lowPressureTime: 0,
    oilTemp: 20,
    voltage: 12.7,
    starterVoltage: 10.85,
    charge: 0.95,
    chargingVoltage: 0,
    fuel: 40,
    fuelPressure: 0,
    airflow: 0,
    fuelTrim: 0,
    o2: 0,
    compression: [1190, 1200, 1185, 1195],
    ignition: [false, false, false, false],
    injection: [false, false, false, false],
    misfires: 0,
    misses: [0, 0, 0, 0],
    fault: '',
    codes: [],
    freeze: null,
    removed: [],
    padMm: 9,
    runoutMm: 0.025,
    playMm: 0.02,
    strutLeak: false,
    absSpeed: 30,
    gear: 0,
    speed: 0,
    wheelAngle: 0,
    inputAngle: 0,
    clutch: 1,
    brake: 0,
    brakePressure: 0,
    clutchTorque: 0,
    axleTorque: 0,
  }
}

function record(s, code) {
  if (s.codes.includes(code)) return
  s.codes.push(code)
  const { rpm, temp, voltage, airflow, fuelPressure, oilPressure } = s
  if (!s.freeze) s.freeze = { code, rpm, temp, voltage, airflow, fuelPressure, oilPressure }
}

export function clearCodes(s) {
  s.codes = []
  s.freeze = null
}

// Historical codes come from running a separate copy through the monitor.
export function injectFault(s, id) {
  s.fault = id
  if (id === 'battery') s.charge = 0.06
  s.compression[2] = id === 'compression' ? 465 : 1185
  s.padMm = id === 'pads' ? 1.2 : 9
  s.runoutMm = id === 'rotor' ? 0.18 : 0.025
  s.playMm = id === 'bearing' ? 0.42 : 0.02
  s.strutLeak = id === 'strut'
  s.absSpeed = id === 'abs' ? 0 : 30
  electrical(s)
  if (!id) return
  const history = {
    ...fresh(),
    fault: id,
    temp: 94,
    oilTemp: 82,
    charge: s.charge,
    compression: s.compression.slice(),
    status: 'running',
    rpm: 1100,
    runTime: 20,
  }
  advance(history, 1)
  for (const code of history.codes) if (!s.codes.includes(code)) s.codes.push(code)
  if (!s.freeze) s.freeze = history.freeze
}

const missing = (s, id) => s.removed.includes(id)
function electrical(s) {
  const connected = !['battery', 'terminalNeg', 'terminalPos'].some((id) => missing(s, id))
  const charging =
    s.status === 'running' &&
    !['alternator', 'beltSlip'].includes(s.fault) &&
    !missing(s, 'alternator') &&
    !missing(s, 'belt')
  s.chargingVoltage = charging ? 14.15 : 0
  const rest = 11.4 + 1.37 * s.charge
  // The meter at the posts excludes the drop across a loose ground.
  // S1 fixture approximates the starter as a fixed resistance at engagement.
  const internal = (1.8 + 4 * (1 - s.charge) ** 3) / Math.max(0.1, rest - 1.8 - 4 * (1 - s.charge) ** 3)
  const cable = s.fault === 'terminal' ? 1.7 : 0
  s.starterVoltage = connected ? rest / (1 + internal + cable) : 0
  s.voltage = charging
    ? s.chargingVoltage
    : !connected
      ? 0
      : s.status === 'cranking'
        ? s.starterVoltage * (1 + cable)
        : rest
}

export function stop(s) {
  s.status = 'off'
  s.rpm = s.crankTime = s.oilPressure = s.airflow = s.circulation = 0
  s.clutchTorque = s.axleTorque = 0
  s.fan = false
  s.ignition.fill(false)
  s.injection.fill(false)
  electrical(s)
}

function unsafe(s) {
  if (s.service?.fuelSafe && !s.service?.leakPass) return 'Check the fuel seals before starting.'
  if (s.gear && s.clutch > 0.1) return 'Select neutral or depress the clutch.'
  if (s.service?.locked) return 'Release the service lock after reassembly.'
  if (s.oil < 1.5 || s.oil > 4.5) return 'Check the oil level before starting.'
  if (s.coolant < 2 || s.temp >= 115) return 'Cool the engine and check the coolant level.'
  const absent = s.removed.find((id) =>
    /^(battery|terminalNeg|terminalPos|sump|drain|oilCap|gearbox|clutch|pressurePlate|oilFilter|fuelLine|fuelRail|injector3|fuelPump|oilPump|pickup|camSeal|alternator|starter|hose|returnHose|fan|radiator|waterPump|thermostat|airBox|airFilter|belt|wheel[1-4]|lug[1-4]|plug[1-4]|head|crank|chain|cover|block|flywheel)$/.test(
      id,
    ),
  )
  return absent ? 'Refit ' + absent + ' before starting.' : ''
}

export function start(s) {
  if (s.status === 'running' || s.status === 'cranking') return ''
  s.reason = unsafe(s)
  if (s.reason) return s.reason
  s.status = 'cranking'
  s.crankTime = s.runTime = s.lowPressureTime = 0
  electrical(s)
  return ''
}

function cylinderCheck(s) {
  let good = 0
  for (let i = 0; i < 4; i++) {
    const n = i + 1
    s.ignition[i] =
      s.fault !== 'coil' + n &&
      s.fault !== 'plug' + n &&
      !missing(s, 'coil' + n) &&
      !missing(s, 'connector' + n) &&
      !missing(s, 'plug' + n)
    s.injection[i] = s.fault !== 'injector' + n && !missing(s, 'injector' + n) && s.fuelPressure > 170
    if (burns(s, i)) good++
  }
  return good
}
export const burns = (s, i) => s.ignition[i] && s.injection[i] && s.compression[i] >= 800

export function targetRPM(s) {
  const restricted = s.fault === 'airFilter' ? 0.48 : 1
  const idle = 800 + 250 * clamp((70 - s.temp) / 50) + (s.fault === 'vacuum' ? 370 : 0)
  const metering = s.fault === 'maf' ? 0.75 : 1
  const hunting = s.fault === 'vacuum' ? 180 * Math.sin(s.runTime * 4) * (1 - s.throttle) : 0
  return Math.round(
    idle +
      hunting +
      (6200 - idle) * clamp(s.throttle) * restricted * metering * (1 - clamp(s.load) * 0.67),
  )
}

function turn(s, good) {
  const delta = 6 * s.rpm * dt
  if (good < 4 && s.status === 'running') {
    // Count every firing TDC crossed, even if one tick spans several cylinders.
    for (let i = 0; i < 4; i++) {
      if (burns(s, i) || wrap(s.angle - firing[i]) + delta < 720) continue
      s.misses[i]++
      s.misfires++
      record(s, 'P030' + (i + 1))
    }
  }
  s.angle = wrap(s.angle + delta)
}

function monitor(s) {
  if (s.temp > 108) record(s, 'P0217')
  if (s.fault === 'abs') record(s, 'C0035')
  if (s.runTime < 0.5) return
  if (s.fuelPressure < 260) record(s, 'P0087')
  if (s.voltage < 13) record(s, 'P0562')
  if (s.oilPressure < 65) record(s, 'P0524')
  if (s.fuelTrim > 18) record(s, 'P0171')
  if (s.fault === 'maf') record(s, 'P0101')
  if (s.fault === 'o2' && s.temp > 70) record(s, 'P0134')
}

function temperatures(s, running) {
  const flow =
    clamp(s.rpm / 950) *
    clamp((s.coolant - 0.5) / 4) *
    (missing(s, 'belt') || missing(s, 'waterPump') || s.fault === 'pumpFailure' ? 0 : 1)
  const thermostat =
    s.fault === 'thermostat' ? 0 : s.fault === 'thermostatOpen' ? 1 : clamp((s.temp - 82) / 12)
  s.circulation = flow * thermostat
  s.fan = running && s.fault !== 'fan' && !missing(s, 'fan') && s.temp > (s.fan ? 93 : 99)
  if (s.fan && s.service?.job === 'fan' && s.service.replaced.includes('fan')) s.service.fanPass = true
  const heat = running ? 0.34 + 0.28 * s.throttle + 0.36 * s.load : 0
  const exchange = s.circulation * (s.temp - s.radiatorTemp) * 0.05
  const cooling = (s.radiatorTemp - 20) * (0.0016 + (s.fan ? 0.019 : 0) + s.speed * 0.00014)
  s.temp += dt * (heat / (0.5 + 0.5 * flow) - exchange - (s.temp - 20) * 0.0012)
  s.radiatorTemp += dt * (exchange - cooling) * 3
  s.oilTemp += dt * (s.temp + heat * 26 - s.oilTemp) * 0.025
  s.coolantPressure = clamp(
    (s.temp - 35) * 1.55,
    0,
    ['coolantLeak', 'radiatorLeak'].includes(s.fault) ? 28 : 110,
  )
  if (running && ['coolantLeak', 'radiatorLeak'].includes(s.fault))
    s.coolant = Math.max(0, s.coolant - dt * 0.013)
}

function stall(s, reason) {
  stop(s)
  s.status = 'stalled'
  s.reason = reason
}

export const gearRatios = [0, 3.54, 1.95, 1.34, 1.03, 0.82]

export function shift(s, gear) {
  if (!Number.isInteger(gear) || gear < 0 || gear > 5) return 'Choose neutral or a forward gear.'
  if (s.clutch > 0.1) return 'Depress the clutch to change gear.'
  if ((s.speed / 3.6) * ratio(gear) > (6500 * Math.PI) / 30)
    return 'Downshift would over-speed the engine.'
  s.gear = gear
  return ''
}

// Reflected wheel inertia at the clutch, with torque limited by clamp force.
// Units rad/s, N, Nm, m/s. No reverse gear or tyre slip on this virtual dyno.
const ratio = (gear) => (gearRatios[gear] * 4.08) / 0.305
function drivetrain(s, running, governedRPM) {
  const mass = 1230,
    inertia = 0.22
  const k = ratio(s.gear)
  const v = s.speed / 3.6
  let omega = (s.rpm * Math.PI) / 30
  const torque = running ? clamp((governedRPM - s.rpm) * 0.092, -60, 174) : 0
  omega += (dt * torque) / inertia
  const capacity = running && k ? (s.fault === 'slip' ? 8 : 245) * clamp(s.clutch) ** 2 : 0
  const impulse = (omega - v * k) / (1 / inertia + (k * k) / mass)
  s.clutchTorque = clamp(impulse / dt, -capacity, capacity)
  s.inputAngle = ((s.inputAngle || 0) + dt * (k ? v * k : omega * s.clutch)) % (2 * Math.PI)
  s.axleTorque = s.clutchTorque * k * 0.305
  omega -= (s.clutchTorque * dt) / inertia
  const drag = 135 + 0.4 * v * v
  const brake = s.brakePressure * 1.25 * (s.fault === 'rotor' ? 1 + 0.12 * Math.sin(s.wheelAngle) : 1)
  s.wheelAngle = (s.wheelAngle + (dt * v) / 0.305) % (Math.PI * 2)
  s.speed = 3.6 * Math.max(0, v + (dt * (k * s.clutchTorque - drag - brake)) / mass)
  if (running) s.rpm = (omega * 30) / Math.PI
}

function tick(s) {
  s.ticks++
  const running = s.status === 'running'
  const cranking = s.status === 'cranking'
  electrical(s)
  temperatures(s, running)
  s.brakePressure = 8000 * clamp(s.brake)
  if (!running) drivetrain(s, false, 0)
  const pump = s.fault !== 'fuse' && s.fuel > 0 && !missing(s, 'fuelPump')
  const rail = !pump ? 0 : s.fault === 'fuelPump' ? 235 - 130 * s.throttle : 350
  s.fuelPressure += dt * (running || cranking ? (rail - s.fuelPressure) * 10 : -s.fuelPressure * 0.025)
  if (!running && !cranking) return
  const good = cylinderCheck(s)
  s.charge = clamp(s.charge + dt * (cranking ? -0.002 : s.chargingVoltage ? 0.00042 : -0.00024))
  if (cranking) {
    s.crankTime += dt
    s.rpm = s.starterVoltage >= 8 && s.fault !== 'starter' && !missing(s, 'starter') ? 220 : 0
    if (s.rpm && good >= 3 && s.crankTime >= 0.55) s.status = 'running'
    else if (s.crankTime >= 2) {
      if (s.rpm && s.fuelPressure < 170) record(s, 'P0087')
      return stall(s, s.rpm ? 'Cranks without starting.' : 'No crank. Test the starting circuit.')
    }
  } else {
    s.runTime += dt
    if (s.charge === 0 && !s.chargingVoltage) return stall(s, 'Electrical supply lost.')
    if (good < 3) return stall(s, 'Too few cylinders firing.')
    const speed = targetRPM(s) * (good === 4 ? 1 : 0.82 + 0.075 * Math.cos((s.angle * Math.PI) / 360))
    drivetrain(s, true, speed)
    if (s.rpm < 425 && s.runTime > 0.2)
      return stall(s, 'Engine stalled. Depress the clutch before stopping.')
    const enrichment = s.fault === 'o2' && s.temp > 65 ? 1.22 : 1
    const demand = 0.00022 + 0.006 * s.throttle * (s.rpm / 6200) * (1 + s.load)
    s.fuel = Math.max(0, s.fuel - dt * demand * enrichment)
    if (['oilLeak', 'camLeak'].includes(s.fault)) s.oil = Math.max(0, s.oil - dt * 0.006)
  }
  const inlet = (0.23 + 0.72 * s.throttle) * (s.fault === 'airFilter' ? 0.58 : 1)
  s.airflow = ((s.rpm * 1.817) / 120) * inlet * 1.18 * (s.fault === 'maf' ? 0.48 : 1)
  s.fuelTrim = s.fault === 'vacuum' ? 32 - 22 * s.throttle : s.fault === 'maf' ? 26 : 2
  s.o2 = s.fault === 'o2' || s.temp < 65 ? 0.45 : 0.45 + 0.37 * Math.sin(s.runTime * 6)
  const pickup = clamp((s.oil - 1.4 - s.load * 0.7) / 1.3)
  s.oilPressure =
    Math.min(460, s.rpm * 0.18 * (1 + clamp((90 - s.oilTemp) / 70))) *
    pickup *
    (s.fault === 'oilPump' ? 0.11 : 1)
  turn(s, good)
  if (running) {
    monitor(s)
    s.lowPressureTime = s.oilPressure < 65 ? s.lowPressureTime + dt : 0
    if (s.lowPressureTime >= 10)
      return stall(s, 'Low oil pressure. Training rig stopped for inspection.')
    if (s.temp > 115 || s.oil < 1.5 || s.coolant < 2)
      stall(s, 'Protection shutdown. Inspect fluids and temperature.')
  }
}

export function advance(s, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return
  const ticks = s.remainder + seconds * 120
  const count = Math.floor(ticks + 1e-9)
  s.remainder = ticks - count
  for (let i = 0; i < count; i++) tick(s)
}
