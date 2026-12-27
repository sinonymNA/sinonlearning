// Moving waves of color behind a page. Every element marked data-sea="name" gets a crest at its top edge, made of three
// see-through ribbons, and its field below. One small shader on one canvas that stays put; the page scrolls over it.
// Without WebGL the page gets the class "flat" and the fields are plain CSS colors. Drawing only.
const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
uniform vec2 size;uniform float t,rough,scale;uniform vec3 ground;uniform vec3 mouse;
uniform float top_[4];uniform vec3 col[16];uniform float tall[4];
float crest(float x,float l,float k){
  float a=x*.0021+l*1.7+k*2.1;
  float w=sin(a+t*(.34+l*.05))*.55+sin(a*2.3-t*(.27-l*.03)+l*2.)*.28+sin(a*.47+t*.17+k)*.5;
  float d=(x-mouse.x)/170.;
  return w-mouse.z*exp(-d*d)*(1.1-l*.2)*sin(d*2.2+t*2.4);
}
void main(){
  vec2 q=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/scale;
  vec3 c=ground;
  for(int i=0;i<4;i++){
    if(top_[i]>9000.)continue;
    float k=float(i);
    for(int j=0;j<4;j++){
      float l=float(j),amp=tall[i]*(.42-l*.05)*(1.+rough*.35);
      float y=top_[i]-tall[i]*(1.65-l*.55)+crest(q.x,l,k)*amp,d=q.y-y;
      vec3 a=col[i*4+j];
      if(d<0.){ c*=1.-.2*exp(d/26.)*step(.5,l+k)*step(-70.,d); }   // the shade a ribbon throws on the one behind it
      if(j<3){
        float s=crest(q.x+6.,l,k)-crest(q.x-6.,l,k);
        float silk=sin((d*.012+q.x*.0016)+sin(q.x*.004+t*.22+l)*1.3)*.5+.5;
        a=mix(a,col[i*4+j+1],clamp(d/(tall[i]*1.7),0.,1.)*.55);
        a+=vec3(.16)*exp(-max(d,0.)/9.)+vec3(.09)*silk-s*1.6;
      } else a+=vec3(.1)*exp(-max(d,0.)/7.);
      c=mix(c,a,smoothstep(-.8,.8,d));
    }
  }
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
// four colors each: three ribbons from the back to the front, then the field itself
const SEAS = {
  dawn: ["#ffd46b", "#ff9a5c", "#ff5f7e", "#5b35e8"], violet: ["#ff8fc7", "#b06bff", "#7a4bff", "#5b35e8"], night: ["#19b9c9", "#2f7df0", "#3a35b8", "#17103a"],
  gold: ["#ff6f91", "#ff8b4a", "#ffa62b", "#ffc640"], paper: ["#8b6bff", "#c3a6ff", "#e6dbff", "#fbfaff"], paperDark: ["#5b35e8", "#3a2594", "#221852", "#0e0a1e"],
};
export function sea(root) {
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, dark = matchMedia("(prefers-color-scheme:dark)"), cv = document.createElement("canvas"); cv.className = "sea"; cv.setAttribute("aria-hidden", "true");
  const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" }); if (!gl) { root.classList.add("flat"); return () => {}; }
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { root.classList.add("flat"); return () => {}; }
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["size", "t", "rough", "scale", "ground", "mouse", "top_", "col", "tall"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  root.prepend(cv); root.classList.add("wet"); let W, H, scale = 1, marks = [], over = false, raf = 0, last = 0, oldY = scrollY, rough = 0, mx = 0, tx = 0, push = 0, slow = 0, quality = 1, stale = true;
  const measure = () => { stale = true; }, size = () => { stale = false; W = document.documentElement.clientWidth; H = innerHeight; scale = Math.min(devicePixelRatio || 1, 1.5) * quality; cv.width = Math.round(W * scale); cv.height = Math.round(H * scale); gl.viewport(0, 0, cv.width, cv.height); marks = [...root.querySelectorAll("[data-sea]")].map((e) => ({ y: e.getBoundingClientRect().top + scrollY, name: e.dataset.sea === "paper" && dark.matches ? "paperDark" : e.dataset.sea, tall: (e.dataset.tall ? +e.dataset.tall : 1) * Math.min(120, 46 + W * 0.05) })); };
  const listen = [["resize", measure], ["pointermove", (e) => { if (e.pointerType === "mouse") { push = Math.min(1, push + Math.abs(e.clientX - tx) / 260); tx = e.clientX; } }]]; for (const [n, f] of listen) addEventListener(n, f, { passive: true }); const eye = new ResizeObserver(measure); eye.observe(root); dark.addEventListener("change", measure);
  const draw = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (quality > 0.55 && dt > 0.03) { if (++slow > 50) { quality -= 0.2; slow = 0; stale = true; } } else slow = Math.max(0, slow - 1); // a slow computer gets a coarser picture, not a jerky page
    if (stale) size(); const y = scrollY; rough += (Math.min(1.6, Math.abs(y - oldY) / Math.max(dt, 0.008) / 1400) - rough) * Math.min(1, dt * 3); oldY = y; push *= Math.exp(-dt * 1.1); mx += (tx - mx) * Math.min(1, dt * 5);
    // the last field whose crest is above the window, and the ones that are inside it
    const seen = marks.filter((m, i) => m.y - y < H + m.tall * 2.6 && !(marks[i + 1] && marks[i + 1].y - y < -marks[i + 1].tall * 0.5)).slice(0, 4), tops = new Float32Array(4).fill(1e4), tall = new Float32Array(4), col = new Float32Array(48);
    seen.forEach((m, i) => { tops[i] = m.y - y; tall[i] = m.tall; (SEAS[m.name] ?? SEAS.violet).forEach((c, j) => col.set(rgb(c), i * 12 + j * 3)); });
    gl.uniform2f(u.size, cv.width, cv.height); gl.uniform1f(u.t, still ? 4 : now / 1000); gl.uniform1f(u.rough, still ? 0 : rough); gl.uniform1f(u.scale, scale); gl.uniform3fv(u.ground, rgb(dark.matches ? "#0e0a1e" : "#fbfaff")); gl.uniform3f(u.mouse, mx, 0, still ? 0 : push * 0.55); gl.uniform1fv(u.top_, tops); gl.uniform1fv(u.tall, tall); gl.uniform3fv(u.col, col); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now) => { if (over) return; raf = requestAnimationFrame(frame); if (!document.hidden) draw(now); }; measure(); raf = requestAnimationFrame(frame);
  return () => { over = true; cancelAnimationFrame(raf); eye.disconnect(); dark.removeEventListener("change", measure); for (const [n, f] of listen) removeEventListener(n, f); cv.remove(); root.classList.remove("wet"); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
}
