import { useEffect, useRef } from "react";
import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  type Intersection,
  Matrix4,
  type Mesh,
  OrthographicCamera,
  PCFShadowMap,
  PMREMGenerator,
  Raycaster,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { onIdle } from "@/lib/idle";
import { Bin } from "./kit";
import { buildBlueprint } from "./levels/blueprint";
import { buildLab } from "./levels/lab";
import { buildMarket } from "./levels/market";
import type { Level } from "./types";

// One fixed, transparent canvas over the page. Every element marked
// `data-plinth="<id>"` becomes a window into that chapter's plinth: the canvas
// is scissored to the element's rect each frame, so the 3D tracks scroll
// exactly while the page keeps its own layout and accessibility. Scrolling
// drives each plinth: it rises into place, the camera orbits around it, and a
// cloud of pixels assembles its props the first time it is seen.

const FACTORIES: Record<string, () => Level> = {
  market: buildMarket,
  rx: buildLab,
  lab: buildLab,
  towers: () => buildBlueprint("towers"),
  campus: () => buildBlueprint("campus"),
  codecell: () => buildBlueprint("codecell"),
  friends: () => buildBlueprint("friends"),
};

const PITCH = Math.atan(1 / Math.SQRT2); // true isometric, about 35.26 degrees

type Live = { level: Level; shadowDirty: boolean; dynamicShadows: boolean };

const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);


export function PlinthWorld() {
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvasEl = document.createElement("canvas");
    canvasEl.className = "plinth-world";
    canvasEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvasEl);

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      canvasEl.remove();
      return; // The static chapter images stay visible.
    }
    const root = document.documentElement;
    root.dataset.plinthWorld = "on";
    // A full-screen layer: 1.5x is visually indistinguishable on these
    // isometric scenes and fills about half the pixels of 2x.
    let dpr = Math.min(1.5, window.devicePixelRatio);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const shared = new Bin();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env: Texture = shared.add(pmrem.fromScene(room, 0.04)).texture;
    room.dispose();
    pmrem.dispose();

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
    const live = new Map<string, Live>();

    const light = (level: Level) => {
      const scene = level.scene;
      scene.environment = env;
      scene.environmentIntensity = 0.32;
      scene.add(new HemisphereLight(0xf4f7fb, 0x3a3631, 0.75));
      const key = new DirectionalLight(0xeef3ff, 2.1);
      key.position.set(1.4, 3.2, 0.9);
      key.castShadow = true;
      key.shadow.mapSize.set(1536, 1536);
      Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.5, far: 8 });
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.012;
      key.shadow.radius = 3;
      scene.add(key);
      const fill = new DirectionalLight(0xffe2c2, 0.45);
      fill.position.set(-2, 1.2, 1.6);
      scene.add(fill);
      // Cool rim from behind: separates the obsidian plinth from the dark page.
      const rimLight = new DirectionalLight(0xcfe0ff, 1.1);
      rimLight.position.set(-0.8, 2.2, -3);
      scene.add(rimLight);
    };

    const ensure = (id: string): Live | null => {
      const existing = live.get(id);
      if (existing) return existing;
      const factory = FACTORIES[id];
      if (!factory) return null;
      const level = factory();
      level.wake?.(request);
      light(level);
      const entry: Live = { level, shadowDirty: true, dynamicShadows: id === "market" };
      live.set(id, entry);
      return entry;
    };

    // Camera framing for one anchor: orbit by scroll progress, fit the plinth.
    const frame = (entry: Live, rect: DOMRect, progress: number) => {
      const { level } = entry;
      const aspect = rect.width / rect.height;
      const r = level.radius;
      const half = Math.max(0.84 * r, (1.36 * r) / aspect);
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      const orbit = reduced ? 0 : (progress - 0.5) * 0.9;
      const az = Math.PI / 4 + orbit;
      const pitch = PITCH + (reduced ? 0 : (0.5 - progress) * 0.12);
      const target = new Vector3(0, level.focusY, 0);
      camera.position.set(
        target.x + Math.sin(az) * Math.cos(pitch) * 10,
        target.y + Math.sin(pitch) * 10,
        target.z + Math.cos(az) * Math.cos(pitch) * 10,
      );
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      // Arrival: the plinth rises and settles as its chapter scrolls in.
      const arrive = reduced ? 1 : ease(Math.min(1, progress / 0.32));
      level.scene.position.y = -0.55 * (1 - arrive);
      level.scene.scale.setScalar(0.86 + 0.14 * arrive);
    };

    const progressOf = (rect: DOMRect) => {
      const h = window.innerHeight;
      return Math.min(1, Math.max(0, (h - rect.top) / (h + rect.height)));
    };

    // --- Render loop ---------------------------------------------------------------
    let raf = 0;
    let lastScroll = -1;
    let lastTime = 0;
    let slow = 0;

    const anchors = () => Array.from(document.querySelectorAll<HTMLElement>("[data-plinth]"));

    const tick = (now: number) => {
      raf = 0;
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const visible: { el: HTMLElement; rect: DOMRect; entry: Live }[] = [];
      for (const el of anchors()) {
        const rect = el.getBoundingClientRect();
        // Build a plinth a screen before it arrives.
        if (rect.bottom < -vh || rect.top > vh * 2 || rect.width < 4) continue;
        const entry = ensure(el.dataset.plinth ?? "");
        if (!entry) continue;
        if (rect.bottom > 0 && rect.top < vh) visible.push({ el, rect, entry });
      }
      let animating = false;
      const dt = lastTime ? now - lastTime : 16;
      lastTime = now;
      for (const { rect, entry } of visible) {
        if (entry.level.update?.(now, dt)) {
          animating = true;
          if (entry.dynamicShadows) entry.shadowDirty = true;
        }
      }
      // An empty full-screen layer still costs a composite every scroll frame.
      const show = visible.length ? "" : "hidden";
      if (canvasEl.style.visibility !== show) canvasEl.style.visibility = show;
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.setScissorTest(true);
      for (const { rect, entry } of visible) {
        const x = Math.max(0, rect.left);
        const y = Math.max(0, vh - rect.bottom);
        renderer.setViewport(rect.left, vh - rect.bottom, rect.width, rect.height);
        renderer.setScissor(x, y, Math.min(vw, rect.right) - x, Math.min(vh, vh - rect.top) - y);
        frame(entry, rect, progressOf(rect));
        if (entry.shadowDirty) {
          renderer.shadowMap.needsUpdate = true;
          entry.shadowDirty = false;
        }
        renderer.render(entry.level.scene, camera);
      }
      // Adaptive resolution: step the pixel ratio down on sustained slow frames.
      if (visible.length && dt > 24) slow++;
      else slow = Math.max(0, slow - 1);
      if (slow > 45 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25);
        renderer.setPixelRatio(dpr);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        slow = 0;
      }
      const scrolled = window.scrollY !== lastScroll;
      lastScroll = window.scrollY;
      if (visible.length && (animating || scrolled)) request();
      else lastTime = 0;
    };
    function request() {
      if (!raf) raf = requestAnimationFrame(tick);
    }

    const onResize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      request();
    };
    onResize();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", request, { passive: true });
    // Chapters change which plinth an anchor shows (tabs, scrubbers).
    // Watch only the chapters that hold anchors, not every DOM change on the page.
    const mutations = new MutationObserver(request);
    const hosts = new Set(anchors().map((el) => el.closest("section") ?? document.body));
    for (const host of hosts) {
      mutations.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-plinth"] });
    }

    // Build and compile every level in idle time, one per slot, so no level
    // is built or has its shaders compiled in the frame it scrolls into view.
    const idle = (fn: () => void) => onIdle(fn, 3000);
    let cancelled = false;
    const queue = Object.keys(FACTORIES);
    const warm = () => {
      if (cancelled) return;
      const id = queue.shift();
      if (!id) return;
      const entry = ensure(id);
      if (!entry) return void idle(warm);
      renderer
        .compileAsync(entry.level.scene, camera)
        .catch(() => undefined)
        .finally(() => idle(warm));
    };
    idle(warm);

    // --- Picking ---------------------------------------------------------------------
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const pick = (event: MouseEvent): { el: HTMLElement; entry: Live; hit: Intersection | null } | null => {
      const el = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-plinth]");
      if (!el) return null;
      const entry = live.get(el.dataset.plinth ?? "");
      if (!entry) return null;
      const rect = el.getBoundingClientRect();
      frame(entry, rect, progressOf(rect));
      entry.level.scene.updateMatrixWorld(true);
      ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(entry.level.pickables, true)[0] ?? null;
      return { el, entry, hit };
    };

    let hoverEl: HTMLElement | null = null;
    const onMove = (event: PointerEvent) => {
      const tip = tipRef.current;
      const res = pick(event);
      const info = res?.entry.level.hover?.(res.hit) ?? null;
      if (hoverEl && hoverEl !== res?.el) hoverEl.style.cursor = "";
      hoverEl = res?.el ?? null;
      if (hoverEl) hoverEl.style.cursor = info?.cursor ?? "";
      if (!tip) return;
      if (info?.label) {
        tip.textContent = info.label;
        tip.style.transform = `translate(${event.clientX + 14}px, ${event.clientY + 16}px)`;
        tip.dataset.show = "true";
      } else {
        tip.dataset.show = "false";
      }
    };
    const onClick = (event: MouseEvent) => {
      const res = pick(event);
      if (!res?.hit || !res.entry.level.click) return;
      // The 3D object takes the click; the chapter's own control does not.
      event.preventDefault();
      event.stopPropagation();
      res.entry.level.click(res.hit);
      request();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("click", onClick, true);

    request();

    if (import.meta.env.DEV) {
      (window as Window & { __plinths?: unknown }).__plinths = {
        level: (id: string) => live.get(id)?.level,
        pick: (x: number, y: number) => {
          const el = document.elementFromPoint(x, y);
          const res = el ? pick({ target: el, clientX: x, clientY: y } as unknown as MouseEvent) : null;
          return res?.hit ? { object: res.hit.object.name || res.hit.object.type, instanceId: res.hit.instanceId } : null;
        },
        info: () => ({ ...renderer.info.render, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, levels: [...live.keys()], dpr }),
      };
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", request);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("click", onClick, true);
      mutations.disconnect();
      for (const { level } of live.values()) level.dispose();
      live.clear();
      shared.dispose();
      renderer.dispose();
      canvasEl.remove();
      delete root.dataset.plinthWorld;
    };
  }, []);

  return <div ref={tipRef} className="plinth-tip" data-show="false" aria-hidden="true" />;
}
