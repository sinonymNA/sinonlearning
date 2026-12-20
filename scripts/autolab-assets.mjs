// Run after modifying the generators. Counts include all hidden and
// repeated instances, independently of current camera and renderer culling.
import { statSync, readFileSync, writeFileSync } from 'node:fs'
import { Group } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildVehicle } from '../app/autolab/vehicle.js'
import { workshop } from '../app/autolab/workshop.js'
import { buildEngine } from '../app/autolab/engine.js'

const registryFile = new URL('../docs/autolab/ASSET_REGISTRY.md', import.meta.url)
let registry = readFileSync(registryFile, 'utf8')
function measure(name, root, file) {
  let triangles = 0
  let objects = 0
  root.traverse((mesh) => {
    if (!mesh.isMesh) return
    const g = mesh.geometry
    triangles +=
      ((g.index?.count ?? g.attributes.position.count) / 3) * (mesh.isInstancedMesh ? mesh.count : 1)
    objects++
  })
  const sourceBytes = statSync(new URL(file, import.meta.url)).size
  console.log(name, { triangles, objects, sourceBytes })
  const key = name === 'environment' ? 'RoomEnvironment lighting' : '[' + name + '.js]'
  registry = registry
    .split('\n')
    .map((line) => {
      if (!line.includes(key)) return line
      const cells = line.split(' | ')
      if (cells.length !== 5) throw new Error('Unexpected registry format')
      cells[2] = triangles
      cells[3] = sourceBytes
      return cells.join(' | ')
    })
    .join('\n')
}

const ids = new Set()
for (const [name, build] of [
  ['engine', buildEngine],
  ['vehicle', buildVehicle],
]) {
  const root = new Group()
  build((id) => {
    if (!id || ids.has(id)) throw new Error('Duplicate or missing id ' + id)
    ids.add(id)
    const group = new Group()
    root.add(group)
    return group
  })
  measure(name, root, '../app/autolab/' + name + '.js')
}
const bay = workshop()
measure('workshop', bay.room, '../app/autolab/workshop.js')
bay.dispose()
measure(
  'environment',
  new RoomEnvironment(),
  '../node_modules/three/examples/jsm/environments/RoomEnvironment.js',
)
console.log(ids.size, 'component ids')
if (process.argv.includes('--write')) writeFileSync(registryFile, registry)
