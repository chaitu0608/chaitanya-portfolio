/** public/studio/spin-*.avif: one full turn as 48 poses, eight across. Made by scripts/studio/pack.mjs. */
const POSES = 48, ACROSS = 8;

/**
 * Press an object and drag to turn it, with a mouse or a sideways finger. The sheet of poses loads on first touch,
 * is drawn to a canvas over the picture, and goes away once the object is facing forward again.
 */
export function cursorSpin(stage: HTMLElement, name: string, handOver: () => void) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // Prints live in a rail that swipes sideways, so a finger never turns the objects there.
  const touch = !stage.closest(".prints");
  if (touch) stage.dataset.touch = "";
  let sheet: HTMLImageElement | undefined, canvas: HTMLCanvasElement | undefined;
  let at = 0, to = 0, drawn = -1, frame = 0, last = 0, held = false, ready = false, start = 0, x = 0, moved = false;

  async function load() {
    if (sheet) return;
    sheet = new Image();
    sheet.src = `/studio/spin-${name}.avif`;
    try { await sheet.decode(); ready = true; show(); } catch { sheet = undefined; }
  }
  function show() {
    if (!ready || canvas || (!held && at === to)) return;
    canvas = document.createElement("canvas");
    canvas.width = sheet!.naturalWidth / ACROSS;
    canvas.height = sheet!.naturalHeight / (POSES / ACROSS);
    canvas.setAttribute("aria-hidden", "true");
    drawn = -1;
    draw();
    stage.append(canvas);
    stage.dataset.held = "";
    handOver();
  }
  function draw() {
    const pose = ((Math.round(at) % POSES) + POSES) % POSES;
    if (!canvas || pose === drawn) return;
    drawn = pose;
    const { width: w, height: h } = canvas, ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sheet!, pose % ACROSS * w, Math.floor(pose / ACROSS) * h, w, h, 0, 0, w, h);
  }
  function step(time: number) {
    frame = 0;
    const dt = Math.min(50, time - last);
    last = time;
    at += (to - at) * (1 - Math.exp(-dt / (held ? 70 : 210)));
    if (Math.abs(to - at) < .3) at = to;
    draw();
    if (at !== to) return run();
    if (!held && canvas) {
      canvas.remove();
      canvas = undefined;
      at = to = 0;
      delete stage.dataset.held;
    }
  }
  function run() { if (!frame) { last ||= performance.now(); frame = requestAnimationFrame(step); } }
  function grab(e: PointerEvent) { x = e.clientX; held = true; last = performance.now(); }
  function free() {
    if (!held) return;
    held = false;
    to = Math.round(to / POSES) * POSES; // the short way back to the front
    last = performance.now();
    run();
  }
  function turn(dx: number) {
    // A sweep across the object is about one turn, and never twitchier than that on the small ones.
    to += dx / Math.max(200, stage.clientWidth) * POSES;
    show();
    run();
  }
  const move = (e: PointerEvent) => {
    if (!held) return;
    if (!moved) {
      if (Math.abs(e.clientX - start) < (e.pointerType === "mouse" ? 3 : 7)) return;
      moved = true;
      stage.setPointerCapture(e.pointerId);
      load();
    }
    turn(e.clientX - x);
    x = e.clientX;
  };
  const down = (e: PointerEvent) => {
    moved = false;
    if (e.button || !e.isPrimary || still.matches || (e.pointerType !== "mouse" && !touch)) return;
    start = e.clientX;
    grab(e);
  };
  const lost = (event: PointerEvent) => { if (event.target === stage) free(); };
  const leave = () => { if (!moved) free(); };
  const drag = (e: Event) => e.preventDefault(); // the browser would lift the picture off the page
  // A hand that turned the object didn't mean to press what it sits on.
  const click = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } };
  stage.addEventListener("dragstart", drag);
  stage.addEventListener("pointermove", move);
  stage.addEventListener("pointerleave", leave);
  stage.addEventListener("pointerdown", down);
  stage.addEventListener("pointerup", free);
  stage.addEventListener("pointercancel", free);
  stage.addEventListener("lostpointercapture", lost);
  stage.addEventListener("click", click, true);
  return () => {
    cancelAnimationFrame(frame);
    canvas?.remove();
    delete stage.dataset.held;
    stage.removeEventListener("dragstart", drag);
    stage.removeEventListener("pointermove", move);
    stage.removeEventListener("pointerleave", leave);
    stage.removeEventListener("pointerdown", down);
    stage.removeEventListener("pointerup", free);
    stage.removeEventListener("pointercancel", free);
    stage.removeEventListener("lostpointercapture", lost);
    stage.removeEventListener("click", click, true);
  };
}
