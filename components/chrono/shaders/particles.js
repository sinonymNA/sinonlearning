import * as T from "three";
// Position and lifetime are evaluated on the GPU. Each emitter is one draw.
export function motes(count, span, smoke = false) {
  const vertices = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) vertices[i] = Math.random();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(vertices, 3));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: { value: 0 },
      bounds: { value: span },
      smoke: { value: smoke ? 1 : 0 },
    },
    vertexShader: `uniform float clock,smoke;uniform vec3 bounds;varying float alpha;void main(){float life=fract(position.y+clock*(.04+position.z*.04));vec3 p=(position-.5)*bounds;p.y=life*bounds.y;p.x+=sin(clock*.4+position.z*13.)*(.2+life*.4)+smoke*life*1.4;vec4 view=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;gl_PointSize=clamp((smoke>.5?85.*(.25+life):8.)/max(1.,-view.z),1.,30.);alpha=sin(life*3.14159);}`,
    fragmentShader: `uniform float smoke;varying float alpha;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(mix(vec3(.95,.82,.57),vec3(.59,.56,.50),smoke),(1.-r*r)*alpha*(smoke>.5?.21:.44));}`,
  });
  const mesh = new T.Points(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, update: (t) => (material.uniforms.clock.value = t) };
}
