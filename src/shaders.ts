import { glyphs } from './geometry';

export const pointsVertex = `#version 300 es
precision highp float;

layout(location = 0) in vec3 position;
layout(location = 1) in vec2 normalXZ;
layout(location = 2) in vec3 materialStartTone;
layout(location = 3) in vec3 color;

uniform vec2 grid;
uniform vec2 extent;
uniform vec2 rotation;
uniform float time;
flat out vec4 cell;

void main() {
  float kind = materialStartTone.x;
  float age = time - materialStartTone.y;
  if (age < 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec3 p = position;
  vec2 n = normalXZ;
  if (kind > 0.0 && kind < 8.0) {
    mat2 spin = mat2(rotation.x, -rotation.y, rotation.y, rotation.x);
    p.xz = spin * p.xz;
    n = spin * n;
  }

  p.y -= 1.35;
  float cameraY = 0.984 * p.y - 0.178 * p.z;
  float depth = 6.8 - 0.984 * p.z - 0.178 * p.y;
  vec2 projected = (770.0 / depth) * vec2(p.x, cameraY) + vec2(0.0, 18.0);
  vec2 index = floor((projected / extent + 0.5) * grid);
  gl_Position = vec4((index + 0.5) * 2.0 / grid - 1.0, (depth - 7.0) / 6.0, 1.0);
  gl_PointSize = 1.0;

  float tone = materialStartTone.z;
  float direct = max(0.0, dot(n, vec2(-0.66, 0.75)));
  float facing = max(0.0, n.y);
  float light = 0.38 + 0.61 * direct + 0.14 * facing;
  float pattern = fract(sin(dot(position, vec3(12.9898, 78.233, 36.732))) * 43758.5453);
  vec3 ink = color * tone * light * 1.22;
  float glyph = floor(clamp(light * tone * 13.0 + pattern * 7.0, 0.0, 25.0));

  if (kind == 0.0) {
    float foreground = 1.0 - smoothstep(1.02, 2.6, p.z);
    float pool = exp(-1.5 * dot(p.xz, p.xz));
    float bands = 0.80 + 0.20 * cos(index.y * 2.4 + p.x * 0.24);
    float snowPool = exp(-0.63 * dot(p.xz, p.xz));
    ink = color * (0.57 + 0.37 * snowPool) * (0.55 + 0.45 * tone) * foreground * bands;
    glyph = pattern < 0.72 ? 0.0 : floor(pattern * (2.0 + 3.7 * pool));
  } else if (kind == 3.0) {
    ink = color * (0.26 + 0.74 * tone) * (0.52 + 0.55 * direct);
    glyph = 1.0 + floor(pattern * 14.0);
  } else if (kind == 4.0) {
    ink = color * tone * (0.56 + 0.38 * direct);
    glyph = floor(pattern * 10.0);
  } else if (kind == 5.0) {
    float highlight = pow(direct, 9.0) * tone;
    ink = ink * 1.38 + vec3(0.23, 0.085, 0.062) * highlight;
    glyph = 6.0 + floor(pattern * 18.0);
  } else if (kind == 6.0) {
    float phase = tone * 155.0;
    float twinkle = 0.48 + 0.52 * pow(0.5 + 0.5 * sin(time * (1.5 + tone * 3.0) + phase), 3.0);
    ink = mix(color, vec3(1.0, 0.94, 0.69), pattern * 0.73) * (0.26 + 0.74 * twinkle);
    glyph = 7.0 + floor(pattern * 18.0);
  } else if (kind == 7.0) {
    ink = color * tone * (0.44 + direct * 0.55 + (1.0 - length(n)) * 0.42);
    glyph = floor(4.0 + pattern * 19.0);
  } else if (kind == 8.0) {
    ink = mix(color, vec3(1.0, 0.97, 0.72), 0.6 * pattern) * (0.82 + 0.18 * tone);
    glyph = 7.0 + floor(pattern * 18.0);
  }

  if (kind >= 1.0 && kind <= 3.0) {
    float edge = 1.0 - smoothstep(0.035, 0.31, age);
    ink = mix(ink, vec3(0.93, 0.98, 0.97) * (0.88 + pattern * 0.12), edge);
    if (edge > 0.45) glyph = pattern > 0.26 ? 11.0 : 10.0;
  }

  cell = vec4(ink, (glyph + 1.0 + (kind == 0.0 ? 32.0 : 0.0)) / 255.0);
}
`;

export const pointsFragment = `#version 300 es
precision highp float;
flat in vec4 cell;
out vec4 pixel;
void main() { pixel = cell; }
`;

export const screenVertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const screenFragment = `#version 300 es
precision highp float;

in vec2 uv;
out vec4 pixel;
uniform sampler2D cells;
uniform sampler2D atlas;
uniform vec2 grid;
uniform vec2 extent;
uniform float time;

float hash(vec2 p) {
  vec3 q = fract(p.xyx * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float snow(vec2 p, float pitch, float speed, float seed, float size) {
  vec2 v = p + vec2(0.31 * time + sin(time * 0.34 + seed) * 2.8, speed * time);
  v /= pitch;
  vec2 id = floor(v);
  float chance = hash(id + seed);
  vec2 offset = vec2(hash(id + seed + 12.3), hash(id + seed - 47.1));
  vec2 center = 0.18 + 0.64 * offset;
  float radius = (0.49 + 0.51 * chance) * size;
  float d = length((fract(v) - center) * pitch);
  float core = 1.0 - smoothstep(radius * 0.37, radius + 0.29, d);
  float halo = (1.0 - smoothstep(radius * 0.36, radius * 2.2, d)) * 0.14;
  return (core + halo) * (0.15 + 0.58 * chance) * step(0.29, chance);
}

float ray(vec2 p, vec2 direction, float reach, float width) {
  float along = dot(p, direction);
  float across = abs(dot(p, vec2(-direction.y, direction.x)));
  float taper = max(0.0, 1.0 - along / reach);
  return (1.0 - smoothstep(0.02, width * (0.45 + taper * 0.55), across))
    * taper * step(0.0, along);
}

void main() {
  vec2 p = (uv - 0.5) * extent;
  float sky = smoothstep(-240.0, 210.0, p.y);
  vec3 bg = mix(vec3(0.014, 0.027, 0.037), vec3(0.034, 0.051, 0.084), sky);
  bg *= 1.0 - 0.14 * smoothstep(145.0, 455.0, abs(p.x));
  float flakes = snow(p, 22.0, 4.0, 11.4, 0.58);
  flakes += snow(p, 27.0, 9.1, 36.2, 0.93);
  flakes += 0.83 * snow(p, 45.0, 17.5, 94.0, 1.18);
  bg += flakes * vec3(0.86, 0.90, 0.97);

  vec2 coordinate = uv * grid;
  vec4 cell = texelFetch(cells, ivec2(coordinate), 0);
  float glyph = floor(cell.a * 255.0 + 0.5) - 1.0;
  bool ground = glyph >= 32.0;
  if (ground) glyph -= 32.0;
  vec2 local = fract(coordinate);
  float coverage = texture(atlas, vec2((glyph + local.x) / ${glyphs.length}.0, local.y)).r;
  if (ground && glyph == 0.0) {
    float dotDistance = length((local - vec2(0.5, 0.39)) * vec2(1.0, 1.48));
    coverage = 0.82 * (1.0 - smoothstep(0.10, 0.39, dotDistance));
  }
  float inkCoverage = pow(coverage, ground ? 0.66 : 0.58);
  vec3 ink = cell.rgb * (ground ? 1.21 : 1.12);
  vec3 rgb = glyph < 0.0 ? bg : mix(bg - flakes * vec3(0.67, 0.74, 0.86), ink, inkCoverage);

  vec2 star = p - vec2(0.0, 162.7);
  float d = length(star);
  float glow = 0.36 * exp(-d * 0.16) + 0.11 * exp(-d * 0.061);
  float rays = ray(star, vec2(0.0, 1.0), 44.0, 0.70) * 0.52;
  rays += ray(star, vec2(0.0, -1.0), 25.0, 0.62) * 0.31;
  rays += ray(star, vec2(1.0, 0.0), 35.0, 0.52) * 0.34;
  rays += ray(star, vec2(-1.0, 0.0), 35.0, 0.52) * 0.34;
  rays += ray(star, vec2(0.49, 0.872), 43.0, 0.62) * 0.50;
  rays += ray(star, vec2(-0.49, 0.872), 43.0, 0.62) * 0.50;
  rays += ray(star, vec2(0.56, -0.828), 29.0, 0.57) * 0.25;
  rays += ray(star, vec2(-0.56, -0.828), 29.0, 0.57) * 0.25;
  rgb += (glow + rays) * vec3(1.0, 0.77, 0.24)
    * smoothstep(9.54, 9.98, time) * (0.92 + 0.08 * sin(time * 2.3));
  pixel = vec4(rgb, 1.0);
}
`;
