type Point = { x: number; y: number };
type Stop = Point & { right: number; width: number; color: string; at: number };

// Measure only on layout changes. Each wrapped line gets its own pen pass.
function measureStops(range: number) {
  const stops: Stop[] = [];
  const text = document.createRange();
  for (const el of document.querySelectorAll<HTMLElement>("main .heading-sketch, main .ink-note, #contact .ct-mail > a")) {
    const finish = el.matches(".ct-mail > a");
    const note = el.classList.contains("ink-note");
    const color = getComputedStyle(el).getPropertyValue(note ? "--accent" : "--ink").trim();
    text.selectNodeContents(el);
    const boxes = note ? Array.from(text.getClientRects()) : [el.getBoundingClientRect()];
    for (const box of boxes) {
      if (!box.width || !box.height) continue;
      if (finish) {
        const y = box.bottom + scrollY + 6;
        stops.push({ x: box.left, right: box.right, y, width: 2, color, at: y });
        continue;
      }
      const y = box.top + scrollY + box.height * (note ? .8 : .76);
      const last = stops[stops.length - 1];
      if (last && Math.abs(y - last.y) < 4) {
        last.right = Math.max(last.right, box.right);
        continue;
      }
      stops.push({ x: box.left, y, right: box.right, width: Math.max(6, box.height * .31), color, at: y });
    }
  }
  if (stops.length < 2) return [];
  const first = stops[0];
  const last = stops[stops.length - 1];
  // Compress only the edges so the first and last marks are reachable.
  const center = innerHeight * .49;
  const pad = Math.min(90, range * .06);
  for (const stop of stops) {
    const fraction = (stop.y - first.y) / (last.y - first.y);
    const natural = Math.max(pad, Math.min(range - pad, stop.y - center));
    stop.at = natural * .85 + (pad + fraction * (range - 2 * pad)) * .15;
  }
  first.at = pad;
  last.at = range - pad;
  return stops;
}

export function createScrollInk(svg: SVGSVGElement) {
  const group = svg.querySelector("g")!;
  const tip = svg.querySelector("text")!;
  const segments: { path: SVGPathElement; start: number; end: number; points: Point[]; progress: number }[] = [];
  let previous = -1;
  let lastLayout = "";
  let lastRange = 0;

  function add(d: string, start: number, end: number, color: string, width: number, opacity: number) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", String(width));
    path.setAttribute("opacity", String(opacity));
    path.setAttribute("pathLength", "1");
    path.setAttribute("stroke-dasharray", "1 1");
    group.append(path);
    segments.push({ path, start, end, points: [], progress: -1 });
  }

  function measure(range: number) {
    const stops = measureStops(range);
    if (JSON.stringify(stops) === lastLayout && range === lastRange) return;
    lastLayout = JSON.stringify(stops);
    lastRange = range;
    group.replaceChildren();
    segments.length = 0;
    previous = -1;
    const margin = Math.max(7, Math.min(...stops.map(stop => stop.x)) * .55);
    let end = 0;
    stops.forEach(({ x, right, y, width, color, at }, i) => {
      const before = stops[i - 1];
      const after = stops[i + 1];
      const start = before ? at - Math.min(92, (at - before.at) * .34) : 0;
      if (before) {
        const gap = y - before.y;
        const bend = Math.min(85, gap * .44);
        const rail = gap < 60 ? x : margin;
        add(`M${before.right} ${before.y} C${before.right + 22} ${before.y + bend} ${rail} ${before.y + bend * .3} ${rail} ${before.y + bend}
          L${rail} ${y - bend} Q${rail} ${y} ${x} ${y}`,
          end, start, color, 1.15, .31);
      }
      end = after ? at + Math.min(92, (after.at - at) * .34) : range;
      add(`M${x} ${y} Q${(x + right) / 2} ${y + 3} ${right} ${y - 1}`, start, end, color, width, .23);
    });
    // Sample off the scroll path so a frame never needs an SVG geometry read.
    for (const { path, points } of segments) {
      const length = path.getTotalLength();
      const steps = Math.max(8, Math.ceil(length / 14));
      for (let i = 0; i <= steps; i++) {
        const { x, y } = path.getPointAtLength(length * i / steps);
        points.push({ x, y });
      }
    }
  }

  function draw(position: number) {
    if (position === previous || !segments.length) return;
    previous = position;
    group.setAttribute("transform", `translate(0 ${-position})`);
    for (const segment of segments) {
      const { path, start, end, points } = segment;
      const t = Math.min(1, Math.max(0, (position - start) / (end - start)));
      if (t !== segment.progress) {
        segment.progress = t;
        path.style.strokeDashoffset = String(1 - t);
        path.style.visibility = t ? "visible" : "hidden";
      }
      if (position < start || position > end) continue;
      const sample = t * (points.length - 1);
      const index = Math.min(Math.floor(sample), points.length - 2);
      const from = points[index];
      const to = points[index + 1];
      const x = from.x + (to.x - from.x) * (sample - index);
      const y = from.y + (to.y - from.y) * (sample - index);
      tip.setAttribute("transform", `translate(${x} ${y - position})`);

    }
  }
  return { measure, draw };
}
