// Ordered representative routes. This graph encodes connectivity, not pipe geometry.
export const paths = {
  Oil: {
    color: '#ffb135',
    ids: ['sump', 'pickup', 'oilPump', 'oilFilter', 'mainBearing1', 'rodBearing1'],
    value: (s) => [s.oilPressure, 'kPa'],
    note: 'Pressurized oil crosses the filter before supplying bearing galleries. Gravity returns drainage to the sump.',
  },
  Coolant: {
    color: '#59d9c3',
    ids: ['waterPump', 'block', 'head', 'thermostat', 'hose', 'radiator', 'returnHose'],
    value: (s) => [s.circulation * 100, '% radiator flow'],
    note: 'A cold thermostat diverts coolant around the radiator. The indicated fraction is for the radiator branch.',
  },
  Fuel: {
    color: '#d9c654',
    ids: ['tank', 'fuelPump', 'fuelLine', 'fuelRail', 'injector1'],
    value: (s) => [s.fuelPressure, 'kPa rail'],
    note: 'The pump supplies the rail. Residual pressure after shutdown does not imply injection.',
  },
  Air: {
    color: '#57adff',
    ids: ['airFilter', 'maf', 'throttle', 'intake', 'intakeValve1', 'charge1'],
    value: (s) => [s.airflow, 'g/s'],
    note: 'The throttle meters intake air. The inlet valve admits charge only during its opening window.',
  },
  Exhaust: {
    color: '#fc896f',
    ids: ['charge1', 'exhaustValve1', 'exhaustManifold', 'oxygen', 'converter', 'pipe', 'muffler'],
    value: (s) => [s.rpm, 'rpm'],
    note: 'Follow cylinder 1 toward the catalyst. The oxygen probe samples gas along the route.',
  },
  Electrical: {
    color: '#bd98ff',
    ids: ['battery', 'terminalPos', 'starter', 'block', 'terminalNeg'],
    value: (s) => [s.voltage, 'V bus'],
    note: 'Starter circuit, conventional current direction. The solenoid closes during cranking. Voltage alone cannot prove continuity.',
  },
  Torque: {
    color: '#61dea0',
    ids: ['piston1', 'rod1', 'crank', 'flywheel', 'clutch', 'gearbox', 'diff', 'axle1', 'wheel1'],
    value: (s) => [s.axleTorque, 'N·m axle'],
    note: 'One front axle branch. Disengage the clutch or select neutral to interrupt engine drive.',
  },
  Brakes: {
    color: '#ec747e',
    ids: ['master', 'brakeLines', 'abs', 'caliper1', 'pad1', 'rotor1'],
    value: (s) => [s.brakePressure, 'kPa'],
    note: 'One hydraulic branch. The caliper converts fluid pressure into clamping force. Pads apply friction at the rotor.',
  },
}
