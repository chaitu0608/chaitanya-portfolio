import { useEffect, useRef, useState } from "react";
import "./LanyardCard.css";

const photoUrl = "/lanyard-portrait.jpg";

function artwork(back: boolean, photo?: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = 700;
  canvas.height = 1000;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#14201b";
  ctx.fillRect(0, 0, 700, 1000);

  if (back) {
    ctx.strokeStyle = "#638776";
    ctx.lineWidth = 3;
    ctx.strokeRect(38, 38, 624, 924);
    ctx.fillStyle = "#75dcab";
    ctx.font = "bold 42px monospace";
    ctx.fillText("CD / 0608", 75, 128);
    ctx.fillStyle = "#f5f6f2";
    ctx.font = "bold 58px Arial";
    ctx.fillText("chaitanya", 75, 360);
    ctx.fillText("dhamdhere", 75, 427);
    ctx.fillStyle = "#c5d5ca";
    ctx.font = "25px monospace";
    ["ENGINEER · BUILDER", "FREELANCER · STUDENT", "BUSINESS · EXPLORER"].forEach((line, i) => ctx.fillText(line, 75, 535 + i * 47));
    ctx.font = "22px monospace";
    ctx.fillText("KJ SOMAIYA COLLEGE", 75, 794);
    ctx.fillText("OF ENGINEERING", 75, 828);
    ctx.fillText("IDENTITY / chaitu0608", 75, 920);
    return canvas;
  }

  if (photo) {
    const scale = Math.max(700 / photo.width, 1000 / photo.height);
    const width = 700 / scale;
    const height = 1000 / scale;
    ctx.drawImage(photo, (photo.width - width) / 2, (photo.height - height) / 2, width, height, 0, 0, 700, 1000);
  }
  const shade = ctx.createLinearGradient(0, 300, 0, 1000);
  shade.addColorStop(0, "#07100b00");
  shade.addColorStop(0.6, "#07100b77");
  shade.addColorStop(1, "#07100bf2");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 300, 700, 700);
  ctx.fillStyle = "#75dcab";
  ctx.fillRect(38, 38, 70, 70);
  ctx.fillStyle = "#153323";
  ctx.font = "bold 31px monospace";
  ctx.fillText("CD", 50, 85);
  ctx.fillStyle = "#f7f8f5";
  ctx.font = "18px monospace";
  ctx.fillText("KJ SOMAIYA COLLEGE OF ENGINEERING", 122, 78);
  ctx.font = "bold 68px Arial";
  ctx.fillText("chaitanya", 42, 753);
  ctx.fillText("dhamdhere", 42, 826);
  ctx.font = "20px monospace";
  ctx.fillText("engineer · builder · freelancer", 45, 862);
  ctx.fillText("student · business · explorer", 45, 892);
  for (let i = 0, x = 45; i < 42; i++) {
    const width = i % 5 === 0 ? 8 : i % 3 === 0 ? 5 : 3;
    ctx.fillRect(x, 919, width, 36);
    x += width + (i % 4 === 0 ? 5 : 3);
  }
  ctx.font = "bold 25px monospace";
  ctx.fillText("chaitu0608", 474, 950);
  return canvas;
}

export function LanyardCard() {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "180px" });
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !host.current || !canvas.current) return;
    const element = canvas.current;
    const container = host.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stopped = false;
    let frame = 0;
    let resize: ResizeObserver | undefined;
    let removeListeners = () => {};
    let disposeScene: (() => void) | undefined;

    async function setup() {
      const THREE = await import("three");
      if (stopped) return;
      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: element, alpha: true, antialias: true, powerPreference: "low-power" });
      } catch {
        setFailed(true);
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30);
      camera.position.z = 8.2;
      const frontTexture = new THREE.CanvasTexture(artwork(false));
      const backTexture = new THREE.CanvasTexture(artwork(true));
      frontTexture.colorSpace = backTexture.colorSpace = THREE.SRGBColorSpace;
      const edge = new THREE.MeshStandardMaterial({ color: "#1a2420", metalness: 0.28, roughness: 0.42 });
      const front = new THREE.MeshStandardMaterial({ map: frontTexture, roughness: 0.6 });
      const back = new THREE.MeshStandardMaterial({ map: backTexture, roughness: 0.6 });
      const geometry = new THREE.BoxGeometry(2.3, 3.28, 0.055);
      const badge = new THREE.Mesh(geometry, [edge, edge, edge, edge, front, back]);
      badge.rotation.set(-0.08, 0.25, -0.03);
      scene.add(badge);
      scene.add(new THREE.AmbientLight("#ffffff", 2.3));
      const key = new THREE.DirectionalLight("#ffffff", 2);
      key.position.set(-3, 4, 6);
      scene.add(key);
      const rim = new THREE.DirectionalLight("#76e3ac", 1.7);
      rim.position.set(3, -2, -5);
      scene.add(rim);

      const size = () => {
        const width = container.clientWidth;
        const height = container.clientHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      resize = new ResizeObserver(size);
      resize.observe(container);
      size();

      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      let velocityX = 0;
      let velocityY = 0;
      const down = (event: PointerEvent) => {
        dragging = true;
        lastX = event.clientX;
        lastY = event.clientY;
        velocityX = velocityY = 0;
        element.setPointerCapture(event.pointerId);
        element.classList.add("dragging");
      };
      const move = (event: PointerEvent) => {
        if (!dragging) return;
        velocityX = (event.clientX - lastX) * 0.009;
        velocityY = (event.clientY - lastY) * 0.009;
        badge.rotation.y += velocityX;
        badge.rotation.x += velocityY;
        lastX = event.clientX;
        lastY = event.clientY;
      };
      const up = () => {
        dragging = false;
        element.classList.remove("dragging");
      };
      element.addEventListener("pointerdown", down);
      element.addEventListener("pointermove", move);
      element.addEventListener("pointerup", up);
      element.addEventListener("pointercancel", up);
      removeListeners = () => {
        element.removeEventListener("pointerdown", down);
        element.removeEventListener("pointermove", move);
        element.removeEventListener("pointerup", up);
        element.removeEventListener("pointercancel", up);
      };
      const render = () => {
        if (!dragging) {
          badge.rotation.y += (reducedMotion ? 0 : 0.0028) + velocityX;
          badge.rotation.x += velocityY;
          velocityX *= 0.94;
          velocityY *= 0.94;
        }
        renderer.render(scene, camera);
        frame = requestAnimationFrame(render);
      };
      render();

      const photo = new Image();
      photo.onload = () => {
        if (stopped) return;
        frontTexture.image = artwork(false, photo);
        frontTexture.needsUpdate = true;
      };
      photo.src = photoUrl;
      return () => {
        photo.onload = null;
        geometry.dispose();
        edge.dispose();
        front.dispose();
        back.dispose();
        frontTexture.dispose();
        backTexture.dispose();
        renderer.dispose();
      };
    }
    setup().then(dispose => {
      if (stopped) dispose?.();
      else disposeScene = dispose;
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      resize?.disconnect();
      removeListeners();
      disposeScene?.();
    };
  }, [visible]);

  return (
    <div className="lanyard-card-stage" ref={host} aria-label="Rotating 3D ID card for Chaitanya Dhamdhere; drag to rotate">
      {failed
        ? <div className="lanyard-card-fallback"><img src={photoUrl} alt="Chaitanya Dhamdhere" /><strong>chaitanya dhamdhere</strong><span>engineer · builder · freelancer · student · business · explorer</span></div>
        : <canvas ref={canvas} />}
    </div>
  );
}
