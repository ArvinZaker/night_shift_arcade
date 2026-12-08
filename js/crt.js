// Shows a game's canvas through crt-lottes, the public domain CRT shader by
// Timothy Lottes used in emulators (vendor/crt-lottes.glsl, unchanged).
(function (root) {
  'use strict';

  const A = root.Arcade = root.Arcade || { games: {} };
  const LINES = [480, 240]; // the "tube" resolution the picture is shown at
  let source = null;
  let loading = null;

  // Settings strength (0 to 100) turned into the shader's parameters.
  function params(strength) {
    const s = strength / 100;
    return {
      hardScan: -4 - 6 * s,
      hardPix: -3,
      warpX: 0.015 + 0.035 * s,
      warpY: 0.022 + 0.045 * s,
      maskDark: 1 - 0.5 * s,
      maskLight: 1 + 0.5 * s,
      scaleInLinearGamma: 1,
      shadowMask: 3,
      brightBoost: 1 + 0.2 * s,
      hardBloomPix: -1.5,
      hardBloomScan: -2,
      bloomAmount: 0.15,
      shape: 2
    };
  }

  // Where a point on the curved glass lands in the flat picture. Same maths as
  // Warp() in the shader, so taps hit what they appear to hit. u and v are 0 to 1.
  function warp(u, v, strength) {
    const { warpX, warpY } = params(strength);
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    return [(x * (1 + y * y * warpX)) * 0.5 + 0.5, (y * (1 + x * x * warpY)) * 0.5 + 0.5];
  }

  function load() {
    if (!loading) {
      loading = root.fetch('vendor/crt-lottes.glsl')
        .then(response => (response.ok ? response.text() : Promise.reject(new Error('shader'))))
        .then(text => { source = text; })
        .catch(() => {});
    }
    return loading;
  }

  function compile(gl, type, text) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  }

  // Returns a screen that can draw `picture`, or null if this browser cannot.
  function screen() {
    if (!source) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'tube';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return null;

    const vertex = compile(gl, gl.VERTEX_SHADER, `#define VERTEX\n${source}`);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, `#define FRAGMENT\n#define PARAMETER_UNIFORM\n${source}`);
    if (!vertex || !fragment) return null;
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    // One rectangle covering the canvas: position and texture corner per point.
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1]), gl.STATIC_DRAW);
    [['VertexCoord', 0], ['TexCoord', 8]].forEach(([name, offset]) => {
      const at = gl.getAttribLocation(program, name);
      if (at < 0) return;
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 16, offset);
    });

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    const uniform = name => gl.getUniformLocation(program, name);
    gl.uniformMatrix4fv(uniform('MVPMatrix'), false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    gl.uniform2f(uniform('TextureSize'), ...LINES);
    gl.uniform2f(uniform('InputSize'), ...LINES);

    return {
      canvas,
      draw(picture, strength) {
        const ratio = root.devicePixelRatio || 1;
        const width = Math.min(1600, Math.max(480, Math.round(picture.clientWidth * ratio)));
        const height = Math.round(width * 0.75);
        if (canvas.width !== width) {
          canvas.width = width;
          canvas.height = height;
        }
        gl.viewport(0, 0, width, height);
        gl.uniform2f(uniform('OutputSize'), width, height);
        for (const [name, value] of Object.entries(params(strength))) gl.uniform1f(uniform(name), value);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      destroy() {
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        canvas.remove();
      }
    };
  }

  // Whole-screen curve for the desktop. The desktop is ordinary page content, so
  // the shader cannot read it; instead the page is bent by an SVG displacement
  // map that uses the same curve as the shader (Warp() in crt-lottes).
  const SCALE = 0.1; // share of the screen size the map may move a pixel by
  let lastStrength = 50;
  const map = root.document ? root.document.getElementById('crt-map') : null;

  function drawMap(strength) {
    const width = root.innerWidth;
    const height = root.innerHeight;
    const { warpX, warpY } = params(strength);
    const scale = SCALE * Math.max(width, height);
    // A quarter of the screen size is enough: the map changes slowly.
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width / 4);
    canvas.height = Math.ceil(height / 4);
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(canvas.width, canvas.height);
    for (let j = 0; j < canvas.height; j++) {
      for (let i = 0; i < canvas.width; i++) {
        const x = ((i + 0.5) / canvas.width) * 2 - 1;
        const y = ((j + 0.5) / canvas.height) * 2 - 1;
        const dx = x * y * y * warpX * width / 2; // pixels
        const dy = y * x * x * warpY * height / 2;
        const at = (j * canvas.width + i) * 4;
        image.data[at] = Math.round(255 * (0.5 + dx / (2 * scale)));
        image.data[at + 1] = Math.round(255 * (0.5 + dy / (2 * scale)));
        image.data[at + 2] = 128;
        image.data[at + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    return { url: canvas.toDataURL(), width, height, scale };
  }

  // Sets the desktop curve for the given strength (0 to 100).
  function warpScreen(strength) {
    lastStrength = strength;
    if (!map) return;
    const next = drawMap(strength);
    const filter = root.document.getElementById('crt-warp');
    const image = root.document.getElementById('crt-map');
    const displace = filter && filter.querySelector('feDisplacementMap');
    image.setAttribute('href', next.url);
    image.setAttribute('width', next.width);
    image.setAttribute('height', next.height);
    displace.setAttribute('scale', String(2 * next.scale));
  }

  if (map) root.addEventListener('resize', () => warpScreen(lastStrength));

  A.crt = { load, screen, warp, params, warpScreen };

  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
