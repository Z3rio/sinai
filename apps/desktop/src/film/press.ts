// Prints the pictures of a film and moves them. A picture is a linocut with two inks in it: its red
// channel the black block, its green the red one. The shader gives them their colours, lets parts of
// them live, and prints one picture over the next.

/** A colour as the shader takes it: red, green and blue from 0 to 1. */
export type Colour = readonly number[];

/** The paper and the inks of a scene, and how dark it is at the edges. */
export interface Tone {
  paper: Colour;
  ink: Colour;
  ember: Colour;
  dusk: number;
}

/** A part that moves: what it does, where (x, y, width, height), how much and how fast. */
export type Spot = readonly [
  kind: number,
  x: number,
  y: number,
  width: number,
  height: number,
  much: number,
  speed: number,
];

type Four = readonly [number, number, number, number];

/** One picture as it stands at a moment. */
export interface Shown {
  art: string;
  /** Where the camera is: x, y, how near, and how far it has moved in. */
  cam: Four;
  spots?: readonly Spot[] | undefined;
  /** Light from a point: x, y, how strong, and 1 for red. */
  rays?: Four | undefined;
  /** Things in the air: their kind, how many, how fast, how large. */
  bits?: Four | undefined;
  /** The point the second block turns round, 1 where it is a night's stars; and how far it has turned. */
  spin?: readonly [x: number, y: number, night: number] | undefined;
  turned: number;
}

export interface Frame {
  time: number;
  a: Shown;
  /** Printed over `a`, as far as `mix`. */
  b: Shown | null;
  mix: number;
  /** How: 0 pressed over it, 1 inked over first, 2 cut away first. */
  cut: number;
  tone: Tone;
  /** How dark the foot is, for the words to be read on. */
  foot: number;
}

const SPOTS = 6;
const FRAGMENT = `#version 300 es
precision highp float;
#define SPOTS ${SPOTS}
uniform vec2 res; uniform float time, mixp, dusk, aspect, foot; uniform int cut;
uniform sampler2D A, B;
uniform vec4 camA, camB;            // x, y, zoom, how far it has moved in
uniform vec4 whereA[SPOTS], whereB[SPOTS]; // x, y, rx, ry
uniform vec4 howA[SPOTS], howB[SPOTS];     // kind, amount, speed, phase
uniform vec4 raysA, raysB;          // x, y, strength, in red (1)
uniform vec4 bitsA, bitsB;          // kind, how many, speed, size
uniform vec4 spinA, spinB;          // x, y, how far the red block has turned round there, over a night (1)
uniform vec3 paper, ink, ember;
out vec4 color;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }

vec2 view(vec2 p, vec4 cam) {
  float screen = res.x / res.y;
  vec2 span = vec2(min(1., screen / aspect), min(1., aspect / screen)) / cam.z;
  vec2 c = clamp(cam.xy, span * .5, 1. - span * .5);
  // What is near stands at the edges, and passes faster than what is far as we move in.
  float near = dot(p, p) * 2.2;
  return c + p * span * (1. - near * .07 * cam.w);
}

// One stroke of the gouge in each cell of a drifting grid.
float strokes(vec2 q, float grid, vec2 drift, float many, float size, float slant) {
  float s = 0.;
  for (int k = 0; k < 2; k++) {
    float g = grid * (1. + float(k) * .7);
    vec2 u = q * g + drift * (1. + float(k) * .4) + float(k) * 17.3, id = floor(u), f = fract(u) - .5;
    float h = hash(id + 3.1);
    f -= (vec2(hash(id), hash(id + 9.7)) - .5) * .5;
    float a = slant + (h - .5) * 1.6; f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f;
    float len = size * (.5 + h), wide = len * .24 * max(0., 1. - pow(abs(f.x) / len, 2.));
    s = max(s, step(hash(id + 5.5), many) * step(abs(f.y), wide));
  }
  return s;
}

vec2 print(sampler2D T, vec2 p, vec4 cam, vec4 where[SPOTS], vec4 how[SPOTS], vec4 rays, vec4 bits, vec4 spin, out vec2 glow) {
  vec2 q = view(p, cam);
  vec2 flat_ = vec2(q.x * aspect, q.y);
  float jump = floor(time * 8.);
  // Every pull of a block sits a hair differently: eight pulls a second.
  float grains = 0.;
  vec2 at = q + (vec2(noise(flat_ * 13. + jump * 3.7), noise(flat_ * 13. + jump * 5.1 + 40.)) - .5) * .0021;
  for (int i = 0; i < SPOTS; i++) {
    vec4 h = how[i]; if (h.x < .5) continue;
    vec2 d = (q - where[i].xy) / where[i].zw; float w = exp(-dot(d, d) * 1.6), t = time * h.z + h.w;
    if (h.x < 1.5) at += w * h.y * vec2(sin(t + q.y * 5.), .45 * cos(t * .77 + q.x * 5.));              // sways
    else if (h.x < 2.5) at -= (q - where[i].xy) * w * h.y * (.5 + .5 * sin(t));                          // swells
    else if (h.x < 3.5) at += w * h.y * (vec2(noise(flat_ * 9. + vec2(0, t * 3.)), noise(flat_ * 7. + vec2(9., t * 3.6))) - .5) * vec2(1., 1.7); // burns
    else if (h.x > 4.5) grains = max(grains, strokes(flat_, 34., vec2(sin(t) * .1, -floor(t * 12.) / 12. * 9.), h.y * step(.35, w), .34, 1.5)); // falls
    else at += w * h.y * (vec2(noise(vec2(flat_.x * 2.6 - t, flat_.y * 5.)), noise(vec2(flat_.x * 3.1 - t * 1.2, flat_.y * 4. + 8.))) - .5) * vec2(1.6, .8); // wind
  }
  vec4 c = texture(T, at);
  vec2 lit = at;
  if (spin.z != 0.) {
    vec2 d = (at - spin.xy) * vec2(aspect, 1.); float co = cos(spin.z), si = sin(spin.z);
    vec2 from = spin.xy + vec2(co * d.x - si * d.y, si * d.x + co * d.y) / vec2(aspect, 1.);
    c.g = texture(T, from).g * step(length(d), spin.w > .5 ? 1. : .42);
    c.g *= step(abs(from.x - .5), .5) * step(abs(from.y - .5), .5); // beyond the drawing there is nothing, not its edge drawn out
    float stood = smoothstep(.0, .03, textureLod(T, at, 2.5).g); // no trace of where it stood
    if (spin.w > .5) { c.r = max(c.r, stood); c.g *= step(.5, c.r); lit = from; } // behind what is cut out in white
    else c.r *= 1. - stood;
  }
  float e = clamp(fwidth(at.x) * float(textureSize(T, 0).x) * .6, .05, .5);
  float black = smoothstep(.5 - e, .5 + e, c.r), red = smoothstep(.5 - e, .5 + e, c.g);
  black = max(black * (1. - red), grains);
  glow = vec2(textureLod(T, lit, 5.5).g, 1. - textureLod(T, at, 6.).r);
  if (rays.z > 0.) {
    vec2 v = (q - rays.xy) * vec2(aspect, 1.); float r = length(v), a = atan(v.y, v.x) * 15.9, t = floor(time * 12.) / 12.;
    float s = 0.;
    for (int k = 0; k < 2; k++) {
      float n = floor(a * (1. + float(k) * .6) + float(k) * 5.), h = hash(vec2(n, float(k) + 2.));
      float along = r * (2.2 + h * 2.) - t * (.35 + h * .5) + h * 9.;
      float thin = abs(fract(a * (1. + float(k) * .6)) - .5) * 2.;
      s = max(s, step(thin, .62 * sin(3.1416 * fract(along)) * (.4 + h * .6)) * step(hash(vec2(n, floor(along))), rays.z * exp(-r * 2.1) * 1.3));
    }
    s *= smoothstep(.02, .09, r);
    if (rays.w > .5) { red = max(red, s); black *= 1. - s; } else black *= 1. - s * (1. - red);
  }
  if (bits.x > .5) {
    float t = floor(time * 12.) / 12. * bits.z;
    if (bits.x < 1.5) black *= 1. - strokes(flat_, 9., vec2(sin(t * .7) * .4, t), bits.y, bits.w, 1.2);                   // motes of light, rising
    else if (bits.x < 2.5) black = abs(black - strokes(flat_, 5., vec2(-t * 1.3, -t + sin(t * 2.) * .3), bits.y, bits.w, .6)); // leaves, blown
    else if (bits.x < 3.5) black = abs(black - strokes(flat_ * vec2(.6, 1.6), 9., vec2(-t * 2.4, sin(t) * .15), bits.y, bits.w, 0.)); // dust, driven
    else if (bits.x < 4.5) { float s = strokes(flat_, 11., vec2(sin(t) * .5, t * 1.6), bits.y, bits.w, 1.4); red = max(red, s); black *= 1. - s; } // sparks
    else {                                                                                                                         // rain, driven aslant
      vec2 u = vec2((flat_.x + flat_.y * .42) * 38., flat_.y * 2.2 - t); float n = floor(u.x), h = hash(vec2(n, 3.7));
      float along = u.y * (.7 + h * .6) + h * 9., f = fract(along) / bits.w; // each swells and tapers, as the gouge cuts it
      black *= 1. - step(hash(vec2(n, floor(along))), bits.y) * step(f, 1.) * step(abs(fract(u.x) - .5), (.14 + h * .2) * sin(3.1416 * f));
    }
  }
  return vec2(black, red);
}

void main() {
  vec2 p = gl_FragCoord.xy / res - .5; p.y = -p.y;
  vec2 ga, gb, m = print(A, p, camA, whereA, howA, raysA, bitsA, spinA, ga), g = ga;
  if (mixp > 0.) {
    vec2 n = print(B, p, camB, whereB, howB, raysB, bitsB, spinB, gb);
    vec2 s = vec2(p.x * res.x / res.y, p.y);
    float o = fbm(s * 3.4 + 11.) * .62 + fbm(s * vec2(14., 3.) + 5.) * .16 + (p.x + .5) * .22;
    o = clamp((o - .22) / .56, 0., 1.);
    if (cut == 1) {               // inked over, then cut out again
      float a = smoothstep(o - .03, o + .03, mixp * 2.12 - .03), b = smoothstep(o - .03, o + .03, mixp * 2.12 - 1.09);
      m = mix(mix(m, vec2(1, 0), a), n, b); g = mix(ga * (1. - a), gb, b);
    } else if (cut == 2) {        // cut away to white, then inked
      float a = smoothstep(o - .03, o + .03, mixp * 2.12 - .03), b = smoothstep(o - .03, o + .03, mixp * 2.12 - 1.09);
      m = mix(mix(m, vec2(0), a), n, b); g = mix(mix(ga, vec2(0, 1), a), gb, b);
    } else {                      // the next block pressed over this one
      float a = smoothstep(o - .02, o + .02, mixp * 1.06 - .03), rim = smoothstep(.05, .0, abs(mixp * 1.06 - .03 - o)) * step(.001, mixp) * step(mixp, .999);
      m = mix(m, n, a); m.x = max(m.x, rim * .9 * (1. - m.y)); g = mix(ga, gb, a);
    }
  }
  vec2 s = gl_FragCoord.xy;
  float worn = smoothstep(.80, .97, noise(s * .55 / max(1., res.y / 900.) + floor(time * 8.) * 13.)) * .10 + fbm(s / res.y * 9.) * .05;
  vec3 light = paper * (1. - .05 * noise(s * .7)) * (.86 + .22 * g.y);
  vec3 dark_ = mix(ink, paper, worn * .55) + paper * g.y * .035;
  vec3 c = mix(light, dark_, m.x);
  c = mix(c, ember * (.94 + .12 * noise(s * .3)), m.y) + ember * g.x * .30 * (1. - m.y);
  float edge = dot(p * vec2(1., 1.05), p * vec2(1., 1.05));
  c *= 1. - edge * (.55 + .5 * dusk);
  c = mix(c, ink * .62, smoothstep(.06, .36, p.y) * foot);
  color = vec4(c, 1.);
}`;
const VERTEX = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

/** An OKLCH colour for the shader. */
export function oklch(light: number, chroma: number, hue: number): Colour {
  const turn = (hue * Math.PI) / 180;
  const [a, b] = [chroma * Math.cos(turn), chroma * Math.sin(turn)];
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((part) => {
    const v = Math.min(1, Math.max(0, part));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  });
}

export class Press {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly places = new Map<string, WebGLUniformLocation | null>();
  private readonly textures = new Map<string, WebGLTexture>();
  private aspect = 1.5;
  /** How fine it is drawn, for a device that cannot keep up. */
  fine = 1;

  /** Throws where the device cannot draw. */
  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (gl === null) throw new Error("This device cannot draw the pictures.");
    this.gl = gl;
    this.program = gl.createProgram();
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(kind);
      if (shader === null) throw new Error("This device cannot draw the pictures.");
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(this.program) ?? "The pictures could not be drawn.");
    }
    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL's own `useProgram`, not a hook
    gl.useProgram(this.program);
    gl.bindVertexArray(gl.createVertexArray());
  }

  has(name: string): boolean {
    return this.textures.has(name);
  }

  add(name: string, picture: ImageBitmap): void {
    const { gl } = this;
    this.drop(name);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    // Two channels are all a picture has, and half the memory.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    }
    const texture = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture;
    this.textures.set(name, texture);
    this.aspect = picture.width / picture.height;
  }

  /** Forgets every picture not in `names`. */
  keepOnly(names: ReadonlySet<string>): void {
    for (const name of this.textures.keys()) if (!names.has(name)) this.drop(name);
  }

  private drop(name: string) {
    this.gl.deleteTexture(this.textures.get(name) ?? null);
    this.textures.delete(name);
  }

  private at(name: string) {
    let place = this.places.get(name);
    if (place === undefined) {
      place = this.gl.getUniformLocation(this.program, name);
      this.places.set(name, place);
    }
    return place;
  }

  draw({ time, a, b, mix, cut, tone, foot }: Frame): void {
    const { gl, canvas } = this;
    const scale = Math.min(devicePixelRatio || 1, 2) * this.fine;
    const width = Math.max(1, Math.round(canvas.clientWidth * scale));
    const height = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(this.at("res"), width, height);
    gl.uniform1f(this.at("time"), time);
    gl.uniform1f(this.at("aspect"), this.aspect);
    gl.uniform1f(this.at("mixp"), b === null ? 0 : mix);
    gl.uniform1i(this.at("cut"), cut);
    gl.uniform1f(this.at("foot"), foot);
    gl.uniform3fv(this.at("paper"), tone.paper);
    gl.uniform3fv(this.at("ink"), tone.ink);
    gl.uniform3fv(this.at("ember"), tone.ember);
    gl.uniform1f(this.at("dusk"), tone.dusk);
    const none: Four = [0, 0, 0, 0];
    for (const [side, one, unit] of [
      ["A", a, 0],
      ["B", b ?? a, 1],
    ] as const) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.get(one.art) ?? null);
      gl.uniform1i(this.at(side), unit);
      gl.uniform4fv(this.at(`cam${side}`), one.cam);
      const where = new Float32Array(SPOTS * 4).fill(1);
      const how = new Float32Array(SPOTS * 4);
      for (const [i, spot] of (one.spots ?? []).slice(0, SPOTS).entries()) {
        const [kind, x, y, wide, high, much, speed] = spot;
        where.set([x, y, wide, high], i * 4);
        how.set([kind, much, speed, i * 1.9], i * 4);
      }
      gl.uniform4fv(this.at(`where${side}`), where);
      gl.uniform4fv(this.at(`how${side}`), how);
      const [x, y, night] = one.spin ?? [0, 0, 0];
      gl.uniform4fv(this.at(`spin${side}`), [x, y, one.turned, night]);
      gl.uniform4fv(this.at(`rays${side}`), one.rays ?? none);
      gl.uniform4fv(this.at(`bits${side}`), one.bits ?? none);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
