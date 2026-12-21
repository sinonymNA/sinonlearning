// Training fixtures abstract connector release, bolt groups and bench equipment.
// Each job requires evidence from the removed component and post-installation results.
export const fuelJobs = ['injector', 'fuelPump']
export const fuelParts = ['fuelLine', 'injector3', 'fuelRail', 'fuelPump']
export const circuits = {
  injector: [
    'Injector 3 balance and replacement',
    'injector3',
    'Measure delivery at the isolated test stand. Recover rail pressure before uncoupling the feed. Check new seals under pressure.',
    'injector3',
  ],
  fuelPump: [
    'In-tank fuel module',
    'fuelPump',
    'Confirm low delivery, isolate the feed and close the vapor recovery fixture before extracting the pump through the rear service port.',
    'fuelPump',
  ],
  vacuum: [
    'Intake leak repair',
    'vacuumHose',
    'Compare idle fuel correction before and after sealing the unmetered air path.',
    'vacuum',
  ],
  gasket: [
    'Valve cover gasket',
    'camSeal',
    'Disconnect all coils before lifting the cover. Examine the seal and verify the joint at idle.',
    'camLeak',
  ],
  oilPump: [
    'Oil pump and pickup',
    'oilPump',
    'Drain oil, remove the sump and inspect the pickup. Replace the failed pump and confirm pressure after priming.',
    'oilPump',
  ],
  belt: [
    'Accessory belt',
    'belt',
    'Unload the spring tensioner, inspect the ribs, then confirm charging under load.',
    'beltSlip',
  ],
  alternator: [
    'Alternator',
    'alternator',
    'Isolate the live output terminal before releasing belt tension. Compare running voltage with rest.',
    'alternator',
  ],
  starter: [
    'Starter motor',
    'starter',
    'Isolate the ground cable before lifting. Support the motor during removal and verify a restart.',
    'starter',
  ],
  fuse: [
    'Fuel pump fuse',
    'fuse',
    'Use the isolated continuity fixture to rule out a short. Restore the original fuse rating and confirm rail pressure.',
    'fuse',
  ],
  oxygen: [
    'Upstream oxygen sensor',
    'oxygen',
    'Work on a cold exhaust. Use a slotted sensor socket to protect the lead. Run a warm response test after fitting.',
    'o2',
  ],
  thermostat: [
    'Thermostat and seal',
    'thermostat',
    'Capture cold coolant. Inspect for a stuck valve, reseal the outlet and verify warm circulation.',
    'thermostat',
  ],
  hose: [
    'Upper radiator hose',
    'hose',
    'Drain cold coolant before releasing the clamps. Vacuum-fill the sealed circuit and pressure test.',
    'coolantLeak',
  ],
  radiator: [
    'Radiator',
    'radiator',
    'Disconnect fan power. Release both hoses with coolant collected and remove the fan pack first.',
    'radiatorLeak',
  ],
  waterPump: [
    'Coolant pump',
    'waterPump',
    'Release drive tension, drain the circuit and inspect the pump seal. Check circulation after refilling.',
    'pumpFailure',
  ],
  fan: [
    'Cooling fan module',
    'fan',
    'Disconnect ground before reaching into the fan shroud. Confirm the control signal moves the replacement fan.',
    'fan',
  ],
}
export const wetParts = ['thermostat', 'hose', 'radiator', 'returnHose', 'waterPump']
export function bench(s, id) {
  const readings = {
    clutch: 'Lining worn close to the rivets. Inspect the flywheel and replace the driven disc.',
    strut1:
      'Oil trails from the rod seal. Compare the complete loaded unit with the other front corner.',
    arm1: 'The rubber has separated from the rear sleeve. The ball joint boot is intact.',
    axle1:
      'The outboard boot is split. Contaminated grease and clicking under articulation indicate joint wear.',
    bearing1: 'Hub play measures 0.42 mm. Rotation feels rough with the brake isolated.',
    injector3:
      'Bench pulse delivers 9 mL compared with 17–19 mL for the other three. The restriction follows the injector.',
    fuelPump: 'Flow collapses as back pressure rises. Supply voltage remains stable at the module.',
    vacuumHose: 'A split opens under bending near the downstream nipple.',
    camSeal: 'The seal is flattened at the timing end. Clean the groove and seat a new perimeter seal.',
    oilPump:
      'Scored rotor pocket and excessive internal leakage. Check the strainer before fitting the replacement.',
    fuse: 'Open fuse link. Isolated feed passes the simulated short-to-ground test. Use the same rated insert.',
    belt: 'Missing rib sections and glazed rubber. Inspect pulley alignment before fitment.',
    alternator: 'Rectifier fails the bench diode test.',
    starter: 'The pinion extends but the unloaded armature does not turn.',
    radiator: 'Dried coolant tracks along the lower tank seam.',
    waterPump: 'Loose impeller and seal staining at the weep hole.',
    oxygen: 'The probe does not switch during the controlled mixture sweep.',
    fan: 'Bench power is present, but the motor does not spin.',
    hose: 'The hose cracks open at the molded bend.',
    thermostat:
      s.fault === 'thermostatOpen' ? 'The cold valve is already open.' : 'No opening in the hot bath.',
  }
  return readings[id]
}
export function checkRun(s) {
  const job = s.service.job
  if (!circuits[job]) return ''
  if (
    fuelJobs.includes(job) &&
    (!s.service.leakPass || s.fuelPressure < 300 || !s.injection.every(Boolean))
  )
    return 'Check sealed delivery, rail pressure and injection on all cylinders.'
  if (job === 'vacuum' && Math.abs(s.fuelTrim) > 8)
    return 'Allow fuel trim to return within eight percent.'
  if (job === 'fuse' && s.fuelPressure < 300) return 'Confirm rail pressure exceeds 300 kPa.'
  if (['belt', 'alternator'].includes(job) && s.chargingVoltage < 13)
    return 'Check accessory drive and charging output.'
  if (wetParts.includes(job) && (!s.service.pressurePass || s.coolant < 5.95))
    return 'Pressure-test the filled system before starting.'
  if (['thermostat', 'waterPump', 'radiator'].includes(job) && s.circulation < 0.1)
    return 'Warm the engine and confirm flow through the radiator.'
  if (job === 'oxygen' && (s.temp < 70 || s.o2 < 0.05))
    return 'Warm the sensor and check the oxygen signal.'
  if (job === 'fan' && !s.service.fanPass) return 'Observe a commanded fan cycle during the warm test.'
  return ''
}

// The S1 has non-integral rotors. A rotor order renews pads on both front
// corners, so a single-corner swap cannot clear the axle complaint.
export const supportJobs = ['strut', 'arm', 'bearing', 'axle', 'clutch']
export const axleJobs = {
  strut: [
    'Loaded front struts',
    'strut1',
    'Use a support fixture and renew both complete struts. Never release the center spring nut. Check alignment on the ground.',
    'strut',
    ['strut1', 'strut2'],
  ],
  arm: [
    'Lower control arm',
    'arm1',
    'Support the knuckle before separating the ball joint. Load the bushings at normal height for final tightening.',
    'armWear',
    ['arm1'],
  ],
  bearing: [
    'Front hub bearing',
    'bearing1',
    'Remove the sensor and support the axle. Check play on the bolt-in hub unit. Recheck the supported wheel after fitting.',
    'bearing',
    ['bearing1'],
  ],
  axle: [
    'Front CV axle',
    'axle1',
    'Restrain the knuckle and use the seal guard to extract the half shaft. Replace the axle nut and check joint articulation.',
    'cvBoot',
    ['axle1'],
  ],
  pads: [
    'Front brake pads',
    'pad1',
    'Support each caliper on its hook. Inspect and replace both pad sets. Seat the pistons before testing.',
    'pads',
    ['pad1', 'pad2'],
  ],
  rotor: [
    'Front brake discs',
    'rotor1',
    'Measure disc runout. Renew both discs and both pad sets, then check pedal pressure.',
    'rotor',
    ['rotor1', 'pad1', 'rotor2', 'pad2'],
  ],
  abs: [
    'Wheel speed sensor',
    'speed1',
    'Check the encoder and replace the failed left pickup. Compare the signal on the 30 km/h training fixture.',
    'abs',
    ['speed1'],
  ],
}
export const frictionJob = (job) => job === 'pads' || job === 'rotor'
export function brakeCheck(s) {
  const w = s.service
  if (!frictionJob(w.job)) return ''
  if (!w.seated) return 'Seat the pads using the pedal simulator before releasing lockout.'
  if (s.padMm < 5 || s.runoutMm > 0.08 || s.brakePressure < 1000)
    return 'Hold the brake pedal above 1,000 kPa and confirm the assembly is within training limits.'
  return ''
}
