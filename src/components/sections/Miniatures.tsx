// Transparent Blender renders sized for high-density screens.
export function FruitCrate() {
  return (
    <img className="fruit-crate" src="/studio/mini-fruit.webp" alt=""
      width={440} height={350} loading="lazy" decoding="async" />
  );
}

export function Laptop() {
  return (
    <img className="life-laptop" src="/studio/mini-laptop.webp" alt=""
      width={380} height={320} loading="lazy" decoding="async" />
  );
}

export function EventPass() {
  return (
    <img className="life-pass" src="/studio/mini-pass.webp" alt=""
      width={260} height={390} loading="lazy" decoding="async" />
  );
}
