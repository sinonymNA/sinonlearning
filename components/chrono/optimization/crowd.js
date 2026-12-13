import { InstancedMesh, DynamicDrawUsage } from "three";
// The source skeletons remain available to the animation controller, but the
// renderer receives just one draw per shared material and geometry.
export function batchCrowd(scene, actors) {
  const groups = new Map();
  for (const { actor } of actors) {
    actor.root.removeFromParent();
    actor.root.traverse((node) => {
      if (!node.isMesh) return;
      const id = node.geometry.uuid + node.material.uuid;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(node);
    });
  }
  const batches = Array.from(groups.values(), (nodes) => {
    const mesh = new InstancedMesh(
      nodes[0].geometry,
      nodes[0].material,
      nodes.length,
    );
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { nodes, mesh };
  });
  return () => {
    for (const { actor } of actors) actor.root.updateMatrixWorld();
    for (const { nodes, mesh } of batches) {
      nodes.forEach((node, i) => mesh.setMatrixAt(i, node.matrixWorld));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
