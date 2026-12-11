type Agent = {
  x: number;
  y: number;
  startX: number;
  startY: number;
  previousX: number;
  previousY: number;
  phase: number;
  delay: number;
  scale: number;
  color: string;
  name: string;
};

const COLORS = [
  "#0D99FF",
  "#A259FF",
  "#0ACF83",
  "#F24E1E",
  "#FF7262",
  "#FFC700",
  "#14AE5C",
  "#E8467C",
];
const NAMES = ["Ada", "Linus", "Grace", "Alan", "Radia", "Guido", "Hedy", "Tim"];
const BLANK_MS = 240;
const SWARM_MS = 2_250;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
const easeOut = (value: number) => 1 - Math.pow(1 - value, 3);

function lowPowerAgentCount(width: number) {
  const cores = navigator.hardwareConcurrency || 8;
  if (cores <= 4) return width < 600 ? 9 : 12;
  return width < 600 ? 12 : 18;
}

export function startSwarmLoader(host: HTMLElement, onComplete: () => void) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(canvas);

  const context = canvas.getContext("2d", { alpha: true, desynchronized: true });
  if (!context) {
    onComplete();
    return () => canvas.remove();
  }

  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let lastFrame = performance.now();
  let frame = 0;
  let disposed = false;
  let completed = false;
  const startedAt = performance.now();
  const agents: Agent[] = [];

  host.style.background = "#0a0a0a";

  const resize = () => {
    const oldWidth = width;
    const oldHeight = height;
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    if (oldWidth && oldHeight) {
      const scaleX = width / oldWidth;
      const scaleY = height / oldHeight;
      for (const agent of agents) {
        agent.x *= scaleX;
        agent.y *= scaleY;
        agent.startX *= scaleX;
        agent.startY *= scaleY;
        agent.previousX *= scaleX;
        agent.previousY *= scaleY;
      }
    }
  };

  resize();

  const count = lowPowerAgentCount(width);
  for (let index = 0; index < count; index += 1) {
    const edge = index % 4;
    const startX = edge === 0 ? -24 : edge === 1 ? width + 24 : Math.random() * width;
    const startY = edge === 2 ? -24 : edge === 3 ? height + 24 : Math.random() * height;
    agents.push({
      x: startX,
      y: startY,
      startX,
      startY,
      previousX: startX,
      previousY: startY,
      phase: index * 2.399,
      delay: (index % 6) * 0.035,
      scale: 0.78 + Math.random() * 0.22,
      color: COLORS[index % COLORS.length],
      name: NAMES[index % NAMES.length],
    });
  }

  const drawCursor = (agent: Agent) => {
    const dx = agent.x - agent.previousX;
    const dy = agent.y - agent.previousY;
    const angle = Math.atan2(dy, dx) - Math.PI / 4;

    context.save();
    context.translate(agent.x, agent.y);
    context.rotate(angle);
    context.scale(agent.scale, agent.scale);
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(1, 17);
    context.lineTo(5, 12);
    context.lineTo(9, 20);
    context.lineTo(12, 18);
    context.lineTo(8, 10);
    context.lineTo(15, 9);
    context.closePath();
    context.fillStyle = agent.color;
    context.strokeStyle = "#f4f4f5";
    context.lineWidth = 1.15;
    context.fill();
    context.stroke();
    context.restore();

    if (agent.phase % 4.798 < 2.4) {
      const labelX = agent.x + 12;
      const labelY = agent.y + 10;
      context.font = "600 9px system-ui, sans-serif";
      const labelWidth = context.measureText(agent.name).width + 9;
      context.fillStyle = agent.color;
      context.fillRect(labelX, labelY, labelWidth, 15);
      context.fillStyle = "#0a0a0a";
      context.fillText(agent.name, labelX + 4, labelY + 10.5);
    }
  };

  const reveal = () => {
    if (completed || disposed) return;
    completed = true;
    window.cancelAnimationFrame(frame);
    onComplete();
  };

  const render = (now: number) => {
    if (disposed || completed) return;

    const elapsed = now - startedAt;
    if (elapsed < BLANK_MS) {
      frame = window.requestAnimationFrame(render);
      return;
    }

    const runningTime = elapsed - BLANK_MS;
    if (runningTime >= SWARM_MS) {
      reveal();
      return;
    }

    const delta = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    const progress = clamp(runningTime / SWARM_MS, 0, 1);
    const gather = easeOut(clamp(progress / 0.72, 0, 1));
    const radius = Math.min(width, height) * (0.2 - gather * 0.145);
    const centerX = width * 0.5;
    const centerY = height * 0.48;
    const follow = 1 - Math.exp(-delta * 5.5);

    context.fillStyle = "rgba(10,10,10,0.16)";
    context.fillRect(0, 0, width, height);

    for (const agent of agents) {
      const entry = easeOut(clamp(progress * 2.8 - agent.delay, 0, 1));
      const angle = agent.phase + progress * Math.PI * 1.9;
      const drift = Math.sin(now * 0.0018 + agent.phase) * 4;
      const targetX = centerX + Math.cos(angle) * radius + drift;
      const targetY = centerY + Math.sin(angle) * radius * 0.7 - drift * 0.35;
      const destinationX = agent.startX + (targetX - agent.startX) * entry;
      const destinationY = agent.startY + (targetY - agent.startY) * entry;

      agent.previousX = agent.x;
      agent.previousY = agent.y;
      agent.x += (destinationX - agent.x) * follow;
      agent.y += (destinationY - agent.y) * follow;
      drawCursor(agent);
    }

    frame = window.requestAnimationFrame(render);
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      window.cancelAnimationFrame(frame);
      return;
    }
    lastFrame = performance.now();
    frame = window.requestAnimationFrame(render);
  };

  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  frame = window.requestAnimationFrame(render);

  return () => {
    disposed = true;
    window.cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    canvas.remove();
  };
}
