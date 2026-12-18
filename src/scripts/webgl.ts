export interface ShaderHandle {
  gl: WebGLRenderingContext;
  prog: WebGLProgram;
  uRes: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uMouse: WebGLUniformLocation | null;
  uProgress: WebGLUniformLocation | null;
}

const QUAD_VS = `
  attribute vec2 p;
  void main() { gl_Position = vec4(p, 0.0, 1.0); }
`;

export const HERO_FS = `
  precision highp float;
  uniform vec2 u_res;
  uniform float u_time;
  uniform vec2 u_mouse;

  mat2 rot(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c, -s, s, c);
  }

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xz) - t.x, p.y);
    return length(q) - t.y;
  }

  float sdRoundBox(vec3 p, vec3 b, float r) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
  }

  vec2 map(vec3 p) {
    float t = u_time * 0.55;
    vec3 q = p;
    q.xz *= rot(t * 0.45 + u_mouse.x * 0.9);
    q.yz *= rot(0.45 + sin(t * 0.6) * 0.25 - u_mouse.y * 0.65);
    float torus = sdTorus(q, vec2(0.88, 0.27));

    vec3 s1p = p - vec3(cos(t * 0.9) * 1.15, sin(t * 1.1) * 0.42, sin(t * 0.9) * 0.75);
    float s1 = length(s1p) - 0.34;

    vec3 s2p = p - vec3(-cos(t * 0.75) * 1.05, -sin(t * 0.85) * 0.36, cos(t * 0.7) * 0.6);
    s2p.xy *= rot(t * 0.6);
    float s2 = sdRoundBox(s2p, vec3(0.24, 0.24, 0.24), 0.14);

    float d = smin(torus, s1, 0.38);
    d = smin(d, s2, 0.32);

    float mat = smoothstep(0.45, -0.1, s1 - torus);
    return vec2(d, mat);
  }

  vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.0025, -0.0025);
    return normalize(
      e.xyy * map(p + e.xyy).x +
      e.yyx * map(p + e.yyx).x +
      e.yxy * map(p + e.yxy).x +
      e.xxx * map(p + e.xxx).x
    );
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);

    vec3 bg = mix(vec3(0.028, 0.055, 0.047), vec3(0.085, 0.165, 0.132), smoothstep(1.2, -0.4, length(uv - u_mouse * 0.22)));
    bg += vec3(0.18, 0.28, 0.12) * exp(-length(uv - vec2(0.35, -0.25) - u_mouse * 0.18) * 2.4) * 0.38;

    vec3 ro = vec3(0.0, 0.0, 3.25);
    vec3 rd = normalize(vec3(uv, -1.45));

    float dist = 0.0;
    float hit = 0.0;
    float matMix = 0.0;
    for (int i = 0; i < 48; i++) {
      vec3 p = ro + rd * dist;
      vec2 res = map(p);
      if (res.x < 0.0025) { hit = 1.0; matMix = res.y; break; }
      dist += res.x * 0.92;
      if (dist > 6.5) break;
    }

    vec3 col = bg;
    if (hit > 0.5) {
      vec3 p = ro + rd * dist;
      vec3 n = calcNormal(p);
      vec3 v = -rd;

      vec3 l1 = normalize(vec3(1.6 + u_mouse.x, 1.8 - u_mouse.y, 2.2));
      vec3 l2 = normalize(vec3(-2.0, -0.8, 1.4));
      float diff1 = max(dot(n, l1), 0.0);
      float diff2 = max(dot(n, l2), 0.0);
      float spec1 = pow(max(dot(reflect(-l1, n), v), 0.0), 42.0);
      float spec2 = pow(max(dot(reflect(-l2, n), v), 0.0), 18.0);
      float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.4);

      vec3 baseDark = vec3(0.08, 0.17, 0.14);
      vec3 baseLime = vec3(0.76, 0.94, 0.36);
      vec3 albedo = mix(baseDark, baseLime, matMix);

      col = albedo * (0.24 + diff1 * 0.82 + diff2 * 0.32);
      col += vec3(0.95, 1.0, 0.92) * spec1 * 0.85;
      col += vec3(0.55, 0.92, 0.68) * spec2 * 0.35;
      col += mix(vec3(0.45, 0.82, 0.64), vec3(0.84, 0.98, 0.44), matMix) * fresnel * 0.9;
    }

    col *= 1.0 - dot(uv, uv) * 0.24;
    col = pow(max(col, 0.0), vec3(0.92));
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const MORPH_FS = `
  precision mediump float;
  uniform vec2 u_res;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform float u_progress;

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res;
    float t = u_time * 0.55;
    vec2 p = uv * 2.0 - 1.0;
    p.x *= u_res.x / max(1.0, u_res.y);

    // Liquid wave domain warping + scroll/peel cloth fold
    float peel = u_progress;
    vec2 warp = p;
    warp.x += sin(p.y * 3.1 + t * 1.4 + peel * 4.5) * (0.09 + peel * 0.14);
    warp.y += cos(p.x * 2.7 - t * 1.15 - peel * 3.8) * (0.08 + peel * 0.12);

    // Cursor liquid ripple
    float md = length(p - vec2(u_mouse.x * 1.2, -u_mouse.y * 0.9));
    float ripple = sin(md * 14.0 - t * 4.2) * exp(-md * 2.6) * 0.12;
    warp += normalize(p - vec2(u_mouse.x * 1.2, -u_mouse.y * 0.9) + 0.001) * ripple;

    float w1 = sin(warp.x * 2.4 + t + sin(warp.y * 2.1 - t * 0.8));
    float w2 = cos(warp.y * 2.6 - t * 0.9 + sin(warp.x * 1.9 + t * 0.7));
    float flow = (w1 + w2) * 0.5;

    // Diagonal cloth-peel fold ridge (dark crease + bright luminous crest)
    float diag = (uv.x * 0.85 + uv.y * 0.55) - (0.35 + peel * 0.55);
    float foldCrest = exp(-diag * diag * 28.0) * peel;
    float foldCrease = exp(-(diag + 0.14) * (diag + 0.14) * 32.0) * peel;

    vec3 cDeep = vec3(0.026, 0.056, 0.046);
    vec3 cMid  = vec3(0.095, 0.275, 0.205);
    vec3 cAqua = vec3(0.18, 0.48, 0.36);
    vec3 cLime = vec3(0.82, 0.97, 0.41);

    vec3 col = mix(cDeep, cMid, smoothstep(-0.75, 0.75, flow));
    col = mix(col, cAqua, smoothstep(0.35, 0.95, w1 * w2) * 0.45);
    col -= vec3(0.04, 0.08, 0.06) * foldCrease * 0.9;
    col += mix(cAqua, cLime, 0.65) * foldCrest * 0.42;

    float glow = exp(-md * 1.85);
    col += cLime * glow * (0.24 + peel * 0.18);
    col *= 1.0 - length(uv - 0.5) * 0.36;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const TUNNEL_FS = `
  precision mediump float;
  uniform vec2 u_res;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform float u_progress;

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
    uv -= u_mouse * 0.08;

    float r = max(0.06, length(uv));
    float angle = atan(uv.y, uv.x);

    // Camera flies smoothly forward with scroll progress + subtle idle drift
    float z = 1.4 / r - (u_progress * 9.5 + u_time * 0.32);
    float twist = angle + z * 0.14 + u_progress * 0.85;

    // Luminous architectural tunnel rings & ribs
    float ring = smoothstep(0.92, 0.99, abs(sin(z * 3.14159)));
    float rib = smoothstep(0.94, 0.995, abs(sin(twist * 6.0)));
    float grid = max(ring * 0.85, rib * 0.55);

    float depthFade = smoothstep(0.06, 0.45, r) * smoothstep(1.35, 0.28, r);
    vec3 bg = vec3(0.024, 0.048, 0.04);
    vec3 emerald = vec3(0.14, 0.44, 0.32);
    vec3 lime = vec3(0.83, 0.97, 0.42);

    vec3 col = bg;
    col += mix(emerald, lime, smoothstep(0.25, 0.9, u_progress)) * grid * depthFade * 0.95;

    // Central luminous portal core
    float core = exp(-r * (4.2 - u_progress * 1.6));
    col += mix(emerald, lime, 0.55) * core * (0.42 + u_progress * 0.35);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
}

export function initShaderCanvas(canvas: HTMLCanvasElement, fsSrc: string): ShaderHandle | null {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance"
  });
  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, QUAD_VS);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(prog);

  return {
    gl,
    prog,
    uRes: gl.getUniformLocation(prog, "u_res"),
    uTime: gl.getUniformLocation(prog, "u_time"),
    uMouse: gl.getUniformLocation(prog, "u_mouse"),
    uProgress: gl.getUniformLocation(prog, "u_progress")
  };
}

export function syncCanvasSize(canvas: HTMLCanvasElement, container: HTMLElement, maxDpr = 1.5) {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const rect = container.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { w, h };
}

const REFRACTION_FS = `
  precision mediump float;
  uniform vec2 u_res;
  uniform sampler2D u_image;
  uniform vec2 u_fold;

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res;
    uv.y = 1.0 - uv.y;
    float distance = uv.x + (1.0 - uv.y) * 0.22 - u_fold.x;
    float envelope = exp(-distance * distance * 11.5);
    float ripple = sin(distance * 14.5) * envelope;
    float bend = u_fold.y * ripple;
    vec2 sampleAt = uv + vec2(bend * 0.045, -bend * 0.077);
    vec2 fringe = vec2(0.0032, -0.0016) * bend;
    vec3 color = vec3(
      texture2D(u_image, sampleAt + fringe).r,
      texture2D(u_image, sampleAt).g,
      texture2D(u_image, sampleAt - fringe).b
    );
    float light = cos(distance * 14.5) * envelope * u_fold.y;
    color = color * (1.0 + min(light, 0.0) * 0.17) + max(light, 0.0) * 0.12;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function initPreviewRefraction(canvas: HTMLCanvasElement, image: HTMLImageElement, signal: AbortSignal) {
  const shader = initShaderCanvas(canvas, REFRACTION_FS);
  if (!shader) return null;
  const { gl, prog, uRes } = shader;
  const texture = gl.createTexture();
  if (!texture) return null;
  const foldUniform = gl.getUniformLocation(prog, "u_fold");
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(prog, "u_image"), 0);

  let source = "";
  let previousCrest = -1;
  let previousStrength = -1;
  let uploadFailed = false;
  signal.addEventListener("abort", () => {
    gl.deleteTexture(texture);
    gl.deleteProgram(prog);
  }, { once: true });

  return {
    draw(width: number, height: number, crest: number, strength: number) {
      if (gl.isContextLost() || uploadFailed || !image.complete || !image.naturalWidth) return false;
      const currentSource = image.currentSrc;
      const sourceChanged = source !== currentSource;
      if (sourceChanged) {
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        } catch {
          uploadFailed = true;
          return false;
        }
        source = currentSource;
      }
      const ratio = Math.min(0.9, 1200 / width);
      const w = Math.max(1, Math.round(width * ratio));
      const h = Math.max(1, Math.round(height * ratio));
      const resized = canvas.width !== w || canvas.height !== h;
      if (resized) {
        canvas.width = w;
        canvas.height = h;
      }
      if (sourceChanged || resized) {
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uRes, w, h);
      }
      if (sourceChanged || resized || Math.abs(crest - previousCrest) > 0.001 || Math.abs(strength - previousStrength) > 0.002) {
        gl.uniform2f(foldUniform, crest, strength);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        previousCrest = crest;
        previousStrength = strength;
      }
      return true;
    }
  };
}
