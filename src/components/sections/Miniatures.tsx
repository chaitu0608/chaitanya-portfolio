import { Turn } from "./Turn";

export function FruitPickup() {
  return <Turn name="pickup" alt="A teal modular pickup carrying crates of mangoes and a cool box" />;
}

export function Laptop() {
  return <Turn name="whynot" />;
}

const scenes: Record<string, string> = {
  OviGuide: "ovi",
  "RxGPT – HireX": "hirex",
  "Jio Platforms Limited": "jio",
  "KJSCE CodeCell": "codecell",
  "Fresh@Home": "mango",
  "K.J. Somaiya College of Engineering": "campus",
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
        <Turn name={scene} />
      </span>
      <span className="scene-toggle" aria-hidden="true">{expanded ? "−" : "+"}</span>
    </button>
  );
}
