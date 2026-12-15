// Procedural sky, layered value noise and a tilted gravitational lens.
export function sky(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!;
  let seed = 732;
  function rnd() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const grid = Float32Array.from({ length: 65536 }, rnd);
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = (i + j * 256) & 65535;
    x -= i;
    y -= j;
    x *= x * (3 - 2 * x);
    y *= y * (3 - 2 * y);
    return (
      (grid[k] * (1 - x) + grid[(k + 1) & 65535] * x) * (1 - y) +
      (grid[(k + 256) & 65535] * (1 - x) + grid[(k + 257) & 65535] * x) * y
    );
  }
  function mist(x: number, y: number) {
    let f = 0;
    for (let a = 0.53; a > 0.004; a *= 0.53) {
      f += a * noise(x, y);
      x = x * 2.09 + 53;
      y = y * 2.05 + 11;
    }
    return f;
  }
  function glow(x: number, y: number, r: number, color: string) {
    const h = g.createRadialGradient(x, y, 0, x, y, r);
    h.addColorStop(0, color);
    h.addColorStop(1, "transparent");
    g.fillStyle = h;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  let last = "";
  const cache = new Map<string, ImageData>();
  function paint() {
    const w = innerWidth,
      h = innerHeight,
      m = w < 760;
    const home = document.body.dataset.view === "home";
    const key = [w, h, home].join();
    if (last === key) return;
    last = key;
    seed = 6512;
    const ratio = Math.min(devicePixelRatio, 1.5, (home ? 1370 : 850) / w);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    const width = canvas.width,
      height = canvas.height;
    const cached = cache.get(key);
    if (cached) {
      g.putImageData(cached, 0, 0);
      return;
    }
    const cx = home ? (m ? 0.54 : 0.708) * width : 1.09 * width,
      cy = home ? (m ? 0.242 : 0.433) * height : height * 0.6;
    const radius = home
      ? m
        ? Math.min(width * 0.156, height * 0.087)
        : Math.min(width * 0.113, height * 0.187)
      : width * 0.14;
    const img = g.createImageData(width, height),
      p = img.data;
    for (let y = 0, k = 0; y < height; y++)
      for (let x = 0; x < width; x++, k += 4) {
        let u = (x - cx) / radius,
          v = (y - cy) / radius;
        const xx = u * 0.945 - v * 0.327,
          yy = v * 0.945 + u * 0.327;
        const a = noise(u * 0.59 + 34, v * 0.69 + 45),
          b = mist(u * 0.79 + 19 + a, v * 0.86 + 43 + a);
        const cloud = Math.pow(Math.max(0, b - 0.27), 2.7);
        const band = Math.exp(
          -Math.abs(yy + 0.38 * Math.sin(xx * 1.65) + a * 2 - 1) * 0.95,
        );
        const n = cloud * (0.38 + band * 3.2) * (home ? 1 : 0.62);
        const pink = noise(u * 0.7 + 38, v * 0.6 + 41);
        const grain = rnd() * 4;
        const r = Math.hypot(u, v);
        const halo = Math.exp(-Math.abs(r - 1) * 1.6) * (0.36 + b);
        let red = 6 + grain + n * (62 + 290 * pink) + halo * 120,
          green = 8 + grain + n * 102 + halo * 43,
          blue = 26 + grain + n * (570 - 160 * pink) + halo * 151;
        if (home) {
          // A hot equatorial strip and two lensed arcs, with dust streaks.
          const orbit = Math.hypot(xx, yy / (yy < 0 ? 1.04 : 0.96));
          const dr = orbit - 1;
          const disk = Math.abs(yy - 0.085 + 0.09 * Math.min(1, xx * xx));
          const near = Math.max(0, 1 - Math.abs(xx) * 0.29);
          const rays =
            noise(6 + xx * 0.91, 112 + (disk * 93) / (1 + Math.abs(xx))) *
              0.65 +
            noise(xx * 0.5 + 17, disk * 219 + 16) * 0.35;
          const streak = (0.36 + rays * rays * 2.1) * near ** 1.35;
          const arc =
            (0.61 + 0.65 * noise(orbit * 91, Math.atan2(yy, xx) * 3)) *
            (yy < 0 ? 1 : 0.53);
          let energy =
            arc *
            (Math.exp(-Math.abs(dr) * 24) * 1.7 +
              Math.exp(-Math.abs(dr) * 5) * 0.64);
          if (dr < 0) {
            const fade = Math.exp(dr * 7);
            red = 3 + red * 0.28 * fade;
            green = 2 + green * 0.18 * fade;
            blue = 13 + blue * 0.31 * fade;
            energy *= Math.exp(dr * 14);
          }
          energy +=
            streak *
            (2.55 * Math.exp(-disk * 24) + 0.91 * Math.exp(-disk * 5.4));
          const hot = energy * Math.max(0.5, 1 - 0.14 * xx);
          red += hot * 305;
          green += hot * 92 + hot * hot * 42;
          blue += hot * 49 + hot * hot * 33;
        }
        p[k] = red;
        p[k + 1] = green;
        p[k + 2] = blue;
        p[k + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < (width * height) / 440; i++) {
      const x = rnd() * width,
        y = rnd() * height,
        z = rnd() ** 8;
      if (home && Math.hypot(x - cx, y - cy) < radius * 1.02) continue;
      g.fillStyle = "rgba(215,226,255," + (0.2 + 0.68 * rnd()) + ")";
      const size = 0.44 + z * 1.55;
      g.fillRect(x, y, size, size);
      if (z > 0.9) {
        glow(x, y, 10, "#678aff69");
        if (z > 0.988) {
          g.fillRect(x - 6, y, 13, 0.85);
          g.fillRect(x, y - 6, 0.85, 13);
        }
      }
    }
    if (home) {
      g.save();
      g.translate(cx, cy);
      g.rotate(-0.333);
      g.scale(radius, radius);
      for (let i = 0; i < 170; i++) {
        const a = 1.08 + Math.pow(rnd(), 2) * 2.35;
        g.beginPath();
        g.ellipse(
          0,
          0,
          a,
          a * 0.125,
          0,
          0.05 + rnd() * 0.45,
          Math.PI - rnd() * 0.5,
        );
        g.lineWidth = 0.001 + rnd() * 0.006;
        g.strokeStyle = "rgba(255,133,68," + rnd() * 0.18 + ")";
        g.stroke();
      }
      for (let i = 0; i < 1150; i++) {
        const x = (rnd() - 0.5) * 6.7,
          y = (rnd() - 0.5) * rnd() * 0.98;
        if (Math.abs(x) < 0.95) continue;
        g.fillStyle = "rgba(255,165,99," + rnd() * 0.85 + ")";
        g.fillRect(x, y, rnd() * 0.026, 0.005);
      }
      g.restore();
    }
    g.globalCompositeOperation = "source-over";
    if (home && !m) {
      // Foreground crescent and a distant moon.
      for (const [x, y, r] of [
        [0.875, 0.675, 0.32],
        [0.565, 0.206, 0.114],
      ]) {
        const a = width * x,
          b = height * y,
          l = radius * r;
        glow(a, b, l * 1.7, "#b469fd77");
        const grad = g.createRadialGradient(
          a + 0.24 * l,
          b + 0.2 * l,
          0.25 * l,
          a + 0.12 * l,
          b + 0.14 * l,
          l * 1.22,
        );
        ["#070820", "#151439", "#513971", "#ed907e", "#fff0cb"].forEach(
          (color, i) => grad.addColorStop([0, 0.64, 0.85, 0.95, 1][i], color),
        );
        g.fillStyle = grad;
        g.beginPath();
        g.arc(a, b, l, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (cache.size >= 2) cache.clear();
    cache.set(key, g.getImageData(0, 0, width, height));
  }
  paint();
  let timeout = 0;
  addEventListener("resize", () => {
    clearTimeout(timeout);
    timeout = window.setTimeout(paint, 110);
  });
  return paint;
}
