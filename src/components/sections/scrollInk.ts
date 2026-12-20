type Point = { x: number; y: number };
type Stop = Point & { right: number; width: number; color: string; at: number; role?: boolean };

// Measure only on layout changes. Each wrapped line gets its own pen pass.
function measureStops(range: number) {
  const stops: Stop[] = [];
  const text = document.createRange();
  for (const el of document.querySelectorAll<HTMLElement>("main .heading-sketch, main .ink-note, #experience .xp-dot, #contact .ct-mail > a")) {
    const finish = el.matches(".ct-mail > a");
    const note = el.classList.contains("ink-note");
    const color = getComputedStyle(el).getPropertyValue(note ? "--accent" : "--ink").trim();
    text.selectNodeContents(el);
    const boxes = note ? Array.from(text.getClientRects()) : [el.getBoundingClientRect()];
    for (const box of boxes) {
      if (!box.width || !box.height) continue;
      if (el.classList.contains("xp-dot")) {
        const x = box.left + box.width / 2;
        const y = box.top + scrollY + box.height / 2;
        stops.push({ x, right: x, y, width: 1.5, color, at: y, role: true });
        continue;
      }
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
  const tip = svg.querySelector<SVGGElement>(".pen-tip")!;
  const orbit = svg.querySelector<SVGGElement>(".pen-orbit")!;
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
    stops.forEach(({ x, right, y, width, color, at, role }, i) => {
      const before = stops[i - 1];
      const after = stops[i + 1];
      const start = before ? at - Math.min(92, (at - before.at) * .34) : 0;
      if (before && role) {
        const mid = (before.y + y) / 2;
        add(`M${before.right} ${before.y} C${before.right} ${mid} ${x} ${mid} ${x} ${y}`,
          end, start, color, 1.4, .55);
      } else if (before?.role) {
        const bend = (y - before.y) * .42;
        add(`M${before.right} ${before.y} C${before.right} ${before.y + bend} ${margin} ${y - bend} ${x} ${y}`,
          end, start, color, 1.3, .4);
      } else if (before) {
        const gap = y - before.y;
        const bend = Math.min(85, gap * .44);
        const rail = gap < 60 ? x : margin;
        const radius = gap > 320 ? Math.min(30, rail * .6) : 0;
        const middle = before.y + gap * .54;
        const arc = radius
          ? `Q${rail - radius} ${middle - 90} ${rail} ${middle}
             c${radius * 1.65} ${radius * 2} ${radius * 1.65} ${-radius * 2} 0 0
             Q${rail - radius} ${middle + 90} ${rail} ${y - bend}`
          : `L${rail} ${y - bend}`;
        add(`M${before.right} ${before.y} C${before.right + 22} ${before.y + bend} ${rail} ${before.y + bend * .3} ${rail} ${before.y + bend}
          ${arc} Q${rail} ${y} ${x} ${y}`,
          end, start, color, 1.15, .31);
      }
      end = after ? at + Math.min(92, (after.at - at) * .34) : range;
      if (role) {
        // A small orbit starts and ends on the same timeline marker.
        const radius = innerWidth < 761 ? 6 : 9;
        add(`M${x} ${y} a${radius} ${radius} 0 1 0 ${-2 * radius} 0 a${radius} ${radius} 0 1 0 ${2 * radius} 0`,
          start, end, color, width, .52);
        return;
      }
      add(`M${x} ${y} Q${(x + right) / 2} ${y + 3} ${right} ${y - 1}`, start, end, color, width, .23);
    });
    // Sample off the scroll path so a frame never needs an SVG geometry read.
    for (const { path, points } of segments) {
      const length = path.getTotalLength();
      const steps = Math.max(24, Math.ceil(length / 12));
      for (let i = 0; i <= steps; i++) {
        const { x, y } = path.getPointAtLength(length * i / steps);
        points.push({ x, y });
      }
    }
  }

  function draw(position: number) {
    if (position === previous || !segments.length) return;
    previous = position;
    tip.style.visibility = position < 2 ? "hidden" : "visible";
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
      orbit.setAttribute("transform", `rotate(${position * .35})`);
      tip.setAttribute("transform", `translate(${x} ${y - position})`);

    }
  }
  return { measure, draw };
}
