import { createGeometry, glyphs, stride } from './geometry';
import { pointsFragment, pointsVertex, screenFragment, screenVertex } from './shaders';

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const result = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const error = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(error ?? 'Shader compilation failed');
      }
      gl.attachShader(result, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(result) ?? 'Shader linking failed');
    }
    return result;
  } catch (error) {
    gl.deleteProgram(result);
    throw error;
  }
}

function makeAtlas() {
  const tileWidth = 24;
  const tileHeight = 40;
  const bitmap = document.createElement('canvas');
  bitmap.width = tileWidth * glyphs.length;
  bitmap.height = tileHeight;
  const context = bitmap.getContext('2d')!;
  context.fillStyle = '#000';
  context.fillRect(0, 0, bitmap.width, bitmap.height);
  context.fillStyle = '#fff';
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.font = '700 37px Menlo, Consolas, monospace';
  for (let i = 0; i < glyphs.length; i++) {
    context.fillText(glyphs[i], (i + 0.5) * tileWidth, 31);
  }
  return bitmap;
}

function texture(gl: WebGL2RenderingContext, filter: number) {
  const result = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, result);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return result;
}

export function startScene(canvas: HTMLCanvasElement, reportError: (error: Error | null) => void) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) throw new Error('WebGL 2 is unavailable.');
  const geometry = createGeometry();
  const start = performance.now();
  let frame = 0;
  let release: (() => void) | undefined;

  function initialize() {
    if (!gl) return;
    const points = program(gl, pointsVertex, pointsFragment);
    let screen: WebGLProgram;
    try {
      screen = program(gl, screenVertex, screenFragment);
    } catch (error) {
      gl.deleteProgram(points);
      throw error;
    }
    const vertices = gl.createBuffer();
    const vao = gl.createVertexArray();
    const buffer = gl.createFramebuffer();
    const depth = gl.createRenderbuffer();
    gl.activeTexture(gl.TEXTURE1);
    const atlas = texture(gl, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, makeAtlas());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0);
    const data = texture(gl, gl.NEAREST);

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);
    for (const [index, size, offset] of [[0, 3, 0], [1, 2, 3], [2, 3, 5], [3, 3, 8]]) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride * 4, offset * 4);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, data, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.disable(gl.DITHER);

    const pointTime = gl.getUniformLocation(points, 'time');
    const rotation = gl.getUniformLocation(points, 'rotation');
    const pointGrid = gl.getUniformLocation(points, 'grid');
    const pointExtent = gl.getUniformLocation(points, 'extent');
    const screenTime = gl.getUniformLocation(screen, 'time');
    const screenGrid = gl.getUniformLocation(screen, 'grid');
    const screenExtent = gl.getUniformLocation(screen, 'extent');
    gl.useProgram(screen);
    gl.uniform1i(gl.getUniformLocation(screen, 'cells'), 0);
    gl.uniform1i(gl.getUniformLocation(screen, 'atlas'), 1);
    const maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));

    let columns = 0;
    let rows = 0;
    let cssWidth = 0;
    let cssHeight = 0;
    let pixelRatio = 0;
    release = () => {
      gl.deleteBuffer(vertices);
      gl.deleteVertexArray(vao);
      gl.deleteFramebuffer(buffer);
      gl.deleteRenderbuffer(depth);
      gl.deleteTexture(data);
      gl.deleteTexture(atlas);
      gl.deleteProgram(points);
      gl.deleteProgram(screen);
    };

    function render(now: number) {
      if (!gl || gl.isContextLost()) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2.5, maxSize / Math.max(width, height, 1));
      if (width !== cssWidth || height !== cssHeight || ratio !== pixelRatio) {
        cssWidth = width;
        cssHeight = height;
        pixelRatio = ratio;
        canvas.width = Math.max(1, Math.round(width * ratio));
        canvas.height = Math.max(1, Math.round(height * ratio));
        const scale = Math.max(0.01, Math.min(height / 482, width / 327));
        const extentX = width / scale;
        const extentY = height / scale;
        columns = Math.max(1, Math.min(maxSize, Math.round(extentX / 2.20)));
        rows = Math.max(1, Math.min(maxSize, Math.round(extentY / 3.48)));
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, columns, rows);
        gl.useProgram(points);
        gl.uniform2f(pointGrid, columns, rows);
        gl.uniform2f(pointExtent, extentX, extentY);
        gl.useProgram(screen);
        gl.uniform2f(screenGrid, columns, rows);
        gl.uniform2f(screenExtent, extentX, extentY);
      }

      const time = (now - start) / 1000;
      const angle = (time % 20) * (Math.PI / 10);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.viewport(0, 0, columns, rows);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(points);
      gl.uniform1f(pointTime, time);
      gl.uniform2f(rotation, Math.cos(angle), Math.sin(angle));
      gl.drawArrays(gl.POINTS, 0, geometry.length / stride);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(screen);
      gl.uniform1f(screenTime, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
  }

  function lose(event: Event) {
    event.preventDefault();
    cancelAnimationFrame(frame);
    release = undefined;
    reportError(new Error('The graphics context was interrupted.'));
  }

  function restore() {
    try {
      initialize();
      reportError(null);
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)));
    }
  }

  initialize();
  canvas.addEventListener('webglcontextlost', lose);
  canvas.addEventListener('webglcontextrestored', restore);
  return () => {
    cancelAnimationFrame(frame);
    canvas.removeEventListener('webglcontextlost', lose);
    canvas.removeEventListener('webglcontextrestored', restore);
    release?.();
  };
}
