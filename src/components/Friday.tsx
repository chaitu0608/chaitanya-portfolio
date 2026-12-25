import { useEffect, useRef } from "react";

/**
 * Friday: a small glass orb with a face that lives in the hero, above the time, and scrolls away
 * with it. She says hello, nudges visitors toward the ID card, and reacts when clicked, with a soft
 * glass-chime sound once the visitor has clicked her. She takes her colours from the hero's
 * --signal, so she follows its theme.
 */

const REPLIES = [
  "I’m Friday. Chaitu gave me the window seat.",
  "Grab the ID card. I’ll watch it swing.",
  "My pick? Countersign. Follow the money in circles.",
  "Look for the tiny pickup. That’s the family fruit business.",
  "You found all five. I owe you a mango.",
];

export function Friday() {
  const root = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    const orb = body.current;
    const eyes = face.current;
    const bub = bubble.current;
    const out = text.current;
    if (!el || !orb || !eyes || !bub || !out) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const SIZE = 40;

    const pos = { x: -100, y: -100 };
    const vel = { x: 0, y: 0 };
    let placed = false;
    const cursor = { x: 0, y: 0, seen: false, moved: performance.now() };
    let hovered = false;
    let bounce = 0;
    let nextBlink = performance.now() + 2500;
    let blinkUntil = 0;
    let raf = 0;
    let last = performance.now();
    let pokeCount = 0;
    let cardTouched = false;
    let welcomed = false;
    let lastScroll = window.scrollY;
    let scrollVel = 0;
    let scrolled = performance.now();

    /* ---------------- speech: one line at a time, typed out ---------------- */
    const queue: string[] = [];
    let typing = 0;
    let hideTimer = 0;
    let speaking = false;
    const say = (line: string, urgent = false) => {
      if (urgent) {
        queue.length = 0;
        window.clearInterval(typing);
        window.clearTimeout(hideTimer);
        speaking = false;
      }
      queue.push(line);
      if (!speaking) next(urgent);
    };
    const next = (urgent = false) => {
      const line = queue.shift();
      if (!line) {
        speaking = false;
        bub.dataset.show = "false";
        return;
      }
      speaking = true;
      bub.dataset.show = "true";
      if (urgent || reduce) {
        bub.dataset.thinking = "false";
        out.textContent = line;
        bub.setAttribute("aria-label", line);
        hideTimer = window.setTimeout(next, 2400 + line.length * 36);
        return;
      }
      bub.dataset.thinking = "true";
      out.textContent = "";
      bub.setAttribute("aria-label", line);
      let i = 0;
      // a beat to think (the dots), then the line types out with a soft blip
      hideTimer = window.setTimeout(() => {
        bub.dataset.thinking = "false";
        blip(0.022);
        typing = window.setInterval(
        () => {
          i++;
          out.textContent = line.slice(0, i);
          if (i >= line.length) {
            window.clearInterval(typing);
            hideTimer = window.setTimeout(next, 1500 + line.length * 40);
          }
        },
        32,
      );
      }, 480);
    };

    /* ---------------- sound: tiny synthesized blips, only once you've clicked her ---------------- */
    let audio: AudioContext | null = null;
    // a small glass chime: a sine with a quiet bell partial above it, struck and left to ring
    const chime = (freq: number, gain: number, at = 0) => {
      if (!audio) return;
      const now = audio.currentTime + at;
      const out = audio.createGain();
      out.gain.setValueAtTime(0.0001, now);
      out.gain.exponentialRampToValueAtTime(gain, now + 0.006);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      out.connect(audio.destination);
      for (const [mult, level] of [
        [1, 1],
        [2.76, 0.22],
        [5.4, 0.06],
      ]) {
        const osc = audio.createOscillator();
        const g = audio.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * mult, now);
        g.gain.value = level;
        osc.connect(g).connect(out);
        osc.start(now);
        osc.stop(now + 0.6);
      }
    };
    const NOTES = [784, 880, 988, 1175, 1319]; // G major pentatonic, so any two sound friendly
    const blip = (gain: number) => chime(NOTES[Math.floor(Math.random() * NOTES.length)], gain);
    const poke = () => {
      const k = Math.floor(Math.random() * 3);
      chime(NOTES[k], 0.05);
      chime(NOTES[k + 2], 0.04, 0.08);
    };
    const unlockAudio = () => {
      if (audio) return;
      const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audio = new Ctx();
    };

    /* ---------------- where home is: beside the ID card ---------------- */
    const anchor = document.querySelector<HTMLElement>("[data-friday-home]");
    let homeX = 40, homeY = 0;
    const measureHome = () => {
      const a = anchor;
      if (!a) { homeY = innerHeight - 40; return; }
      const r = a.getBoundingClientRect();
      homeX = r.left + r.width / 2;
      homeY = r.top + r.height / 2 + scrollY;
    };
    const layout = new ResizeObserver(measureHome);
    if (anchor) layout.observe(anchor.closest(".hero-grid") ?? anchor);
    if (anchor?.parentElement) layout.observe(anchor.parentElement);
    window.addEventListener("resize", measureHome);
    measureHome();

    /* ---------------- colours from the section in view ---------------- */
    let activeId = "hero";
    const adopt = (id: string) => {
      const sec = document.getElementById(id);
      if (!sec) return;
      const accent = getComputedStyle(sec).getPropertyValue("--signal").trim();
      if (accent) el.style.setProperty("--friday-accent", accent);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const id = e.target.id;
          if (id === activeId) continue;
          activeId = id;
          adopt(id);
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const id of ["hero", "about", "experience", "projects", "skills", "beyond", "contact"]) {
      const s = document.getElementById(id);
      if (s) io.observe(s);
    }
    adopt("hero");

    /* ---------------- input ---------------- */
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cursor.x = e.clientX;
      cursor.y = e.clientY;
      cursor.seen = true;
      cursor.moved = performance.now();
    };
    const onCardDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest(".fui-id-card")) cardTouched = true;
    };
    const onClick = () => {
      unlockAudio();
      poke();
      if (!reduce) {
        bounce = 1;
        const ring = orb.querySelector(".friday__ring");
        ring?.getAnimations().forEach(animation => animation.cancel());
        ring?.animate([
          { opacity: .8, transform: "scale(1)" },
          { opacity: 0, transform: "scale(1.85)" },
        ], { duration: 550, easing: "ease-out" });
      }
      say(REPLIES[pokeCount % REPLIES.length], true);
      pokeCount++;
    };
    const onEnter = () => (hovered = true);
    const onExit = () => (hovered = false);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onCardDown, { passive: true });
    orb.addEventListener("click", onClick);
    orb.addEventListener("pointerenter", onEnter);
    orb.addEventListener("pointerleave", onExit);

    /* ---------------- the welcome, once the intro has cleared ---------------- */
    const timers: number[] = [];
    const welcome = () => {
      if (welcomed) return;
      welcomed = true;
      timers.push(
        window.setTimeout(() => {
          if (!pokeCount) say("Hi, I’m Friday. Tap me!");
        }, 900),
        window.setTimeout(() => {
          if (!pokeCount && !cardTouched && !speaking) say("Psst, grab the card.");
        }, 20000),
      );
    };
    const w = window as Window & { __portfolioIntroSettled?: boolean; __portfolioIntroPreparing?: boolean };
    if (w.__portfolioIntroSettled || !document.querySelector(".swarm-loader")) welcome();
    window.addEventListener("portfolio-intro-settled", welcome);
    timers.push(window.setTimeout(welcome, 9000)); // the intro never says it's done: still greet

    /* ---------------- motion ---------------- */
    const tick = (now: number) => {
      // Floating in place needs only half the frames.
      if (placed && !hovered && !bounce && window.scrollY === lastScroll && Math.abs(scrollVel) < 5 && now - last < 28) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // scroll: how far down the page, and how fast it's moving
      const sy = window.scrollY;
      const delta = sy - lastScroll;
      const sv = delta / Math.max(dt, 1 / 240);
      lastScroll = sy;
      scrollVel += (sv - scrollVel) * Math.min(1, dt * 10);
      if (Math.abs(sv) > 20) scrolled = now;

      // she lives in the hero, above the time, and scrolls away with it
      const tx = homeX;
      const ty = homeY - sy;
      const offscreen = ty < -60 || ty > window.innerHeight + 60;
      // Carry scroll displacement directly. Spring only toward layout changes.
      if (placed) pos.y -= delta;
      if (!placed) {
        pos.x = tx;
        pos.y = ty;
        placed = true;
      }
      // home rides with the page exactly; following is a soft spring
      if (reduce || Math.hypot(tx - pos.x, ty - pos.y) < 2 || offscreen) {
        pos.x = tx;
        pos.y = ty;
        vel.x = vel.y = 0;
      } else {
        const k = 60;
        const c = 14;
        vel.x += ((tx - pos.x) * k - vel.x * c) * dt;
        vel.y += ((ty - pos.y) * k - vel.y * c) * dt;
        pos.x += vel.x * dt;
        pos.y += vel.y * dt;
      }

      const t = now / 1000;
      const float = reduce ? 0 : Math.sin(t * 1.8) * 2.4;
      bounce = Math.max(0, bounce - dt * 2.2);
      const hop = reduce ? 0 : -Math.abs(Math.sin(bounce * Math.PI * 2)) * 16 * bounce;
      const speed = Math.hypot(vel.x, vel.y);
      const stretch = reduce ? 0 : Math.min(0.16, speed / 2400);
      const angle = Math.atan2(vel.y, vel.x);
      const squash = bounce > 0 ? 1 + Math.sin(bounce * Math.PI * 4) * 0.1 * bounce : 1 + (reduce ? 0 : Math.sin(t * 1.8 + 1) * 0.02);
      const lean = reduce ? 0 : Math.max(-14, Math.min(14, vel.x / 40));
      const grow = hovered && !reduce ? 1.08 : 1;

      el.style.transform = `translate3d(${pos.x - SIZE / 2}px, ${pos.y - SIZE / 2 + float + hop}px, 0)`;
      orb.style.transform =
        `rotate(${angle}rad) scale(${(1 + stretch) * grow}, ${(1 - stretch * 0.7) * grow * squash}) rotate(${-angle}rad) rotate(${lean}deg)`;

      // bubble on whichever side has room
      const side = pos.x > window.innerWidth / 2 ? "left" : "right";
      const placement = pos.y < 175 ? "below" : "above";
      if (bub.dataset.placement !== placement) bub.dataset.placement = placement;
      const space = Math.floor(Math.max(pos.x, window.innerWidth - pos.x) - 42);
      const width = Math.min(230, space) + "px";
      if (bub.style.maxWidth !== width) bub.style.maxWidth = width;
      if (bub.dataset.side !== side) bub.dataset.side = side;

      // eyes look where you're scrolling; otherwise at the cursor
      const scrolling = Math.abs(scrollVel) > 160;
      const lookX = scrolling ? 0 : cursor.seen ? cursor.x - pos.x : 0;
      const lookY = scrolling ? Math.sign(scrollVel) * 200 : cursor.seen ? cursor.y - pos.y : 0;
      const d = Math.hypot(lookX, lookY) || 1;
      const reach = Math.min(1, d / 140);
      eyes.style.transform = `translate(${(lookX / d) * 4 * reach}px, ${(lookY / d) * 3 * reach}px)`;

      if (now > nextBlink) {
        blinkUntil = now + 140;
        nextBlink = now + 2600 + Math.random() * 3800;
      }
      const idle = now - Math.max(cursor.moved, scrolled);
      const mood =
        hovered || bounce > 0.2 ? "happy" : idle > 25000 ? "sleepy" : now < blinkUntil ? "blink" : "awake";
      if (el.dataset.mood !== mood) el.dataset.mood = mood;

      raf = requestAnimationFrame(tick);
    };
    let visible = true;

    const onVis = () => {
      cancelAnimationFrame(raf);
      if (visible && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    const homeObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      el.hidden = !visible;
      placed = false;
      onVis();
    }, { rootMargin: "90px" });
    homeObserver.observe(anchor ?? document.body);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelAnimationFrame(raf);
      homeObserver.disconnect();
      layout.disconnect();
      window.removeEventListener("resize", measureHome);
      io.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
      window.clearInterval(typing);
      window.clearTimeout(hideTimer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onCardDown);
      window.removeEventListener("portfolio-intro-settled", welcome);
      orb.removeEventListener("click", onClick);
      orb.removeEventListener("pointerenter", onEnter);
      orb.removeEventListener("pointerleave", onExit);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div ref={root} className="friday" data-mood="awake" data-mode="home">
      <div ref={bubble} className="friday__bubble" role="status" aria-live="polite" data-show="false" data-side="right">
        <span ref={text} />
        <span className="friday__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      <div
        ref={body}
        className="friday__body"
        role="button"
        tabIndex={0}
        aria-label="Friday, your guide. Show the next message."
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            (e.currentTarget as HTMLElement).click();
          }
        }}
      >
        <span className="friday__ring" />
        <span className="friday__glint" aria-hidden="true" />
        <div ref={face} className="friday__face">
          <i className="friday__eye" />
          <i className="friday__eye" />
          <b className="friday__mouth" />
          <em className="friday__cheek friday__cheek--l" />
          <em className="friday__cheek friday__cheek--r" />
        </div>
      </div>
    </div>
  );
}
