import { MediaImage } from "@/components/MediaImage";
// Transparent Blender renders sized for high-density screens.
export function FruitTruck() {
  return (
    <MediaImage pixels={520} className="fruit-truck" src="/studio/mini-delivery.webp" alt="A delivery truck carrying crates of mangoes and strawberries"
      width={760} height={520} loading="lazy" decoding="async" />
  );
}

export function Laptop() {
  return (
    <MediaImage pixels={420} className="life-laptop" src="/studio/mini-whynot.webp" alt=""
      width={620} height={496} loading="lazy" decoding="async" />
  );
}

const scenes: Record<string, string> = {
  OviGuide: "mini-ovi",
  "RxGPT – HireX": "mini-hirex",
  "Jio Platforms Limited": "mini-jio",
  "KJSCE CodeCell": "codecell",
  "Fresh@Home": "mini-mango",
  "K.J. Somaiya College of Engineering": "mini-class",
};

export function WorkScene({ name, expanded, controls, onToggle }: {
  name: string; expanded: boolean; controls: string; onToggle: () => void;
}) {
  const scene = scenes[name];
  if (!scene) return null;
  return (
    <button type="button" className="work-scene" aria-expanded={expanded}
      aria-controls={controls} aria-label={`Details for ${name}`} onClick={onToggle}>
      <span className="scene-object">
        <MediaImage pixels={400} width="320" height="240" src={`/studio/${scene}.webp`} loading="lazy" decoding="async" alt="" />
        {scene === "codecell" && <span className="theatre-screen" />}
      </span>
      <span className="scene-toggle" aria-hidden="true">{expanded ? "−" : "+"}</span>
    </button>
  );
}
