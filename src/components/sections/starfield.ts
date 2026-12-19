import {
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  PerspectiveCamera,
  ShaderMaterial,
  Scene,
  WebGLRenderer,
} from "three";

// One draw call. The camera moves on scroll and rests when the reader stops.
export function createStarfield(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
  });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  const scene = new Scene();
  const camera = new PerspectiveCamera(60, 1, 1, 240);
  const geometry = new BufferGeometry();
  let seed = 608;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const stars = [];
  for (let i = 0; i < 5600; i++)
    stars.push((random() - 0.5) * 360, (random() - 0.5) * 240, -random() * 200);
  geometry.setAttribute("position", new Float32BufferAttribute(stars, 3));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      density: { value: renderer.getPixelRatio() },
      tint: { value: [1, 0.2, 0.25] },
      speed: { value: 0 },
      travel: { value: 0 },
    },
    vertexShader: `
      uniform float density, speed, travel;
      varying float shine, stretch, visibility;
      varying vec2 axis;
      void main(){
        vec3 star = position;
        // Wrap at the far plane so density stays even throughout the flight.
        star.z = -mod(-star.z - travel * 310. + 400., 200.) - 3.;
        vec4 p = modelViewMatrix * vec4(star,1.);
        shine = fract(position.x * 4.17);
        visibility = smoothstep(3., 14., -p.z) * (1. - smoothstep(175., 203., -p.z));
        axis = normalize(vec2(p.x, -p.y) + vec2(.0001));
        stretch = 1. + speed * (1. + 4. * shine) * (1. - smoothstep(10., 130., -p.z));
        gl_Position = projectionMatrix * p;
        gl_PointSize = density * clamp(145. / -p.z, 1.4, 4.5) * (.8 + shine) * stretch;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float shine, stretch, visibility;
      varying vec2 axis;
      void main(){
        vec2 uv = gl_PointCoord - .5;
        float r = length(vec2(dot(uv,axis), dot(uv,vec2(-axis.y,axis.x)) * stretch));
        float a = (1. - smoothstep(.06,.5,r)) * (.42 + .58 * shine) * visibility;
        vec3 color = mix(tint, vec3(1.), .23 * shine + .65 * step(.95,shine));
        gl_FragColor = vec4(color,a);
      }`,
  });
  const field = new Points(geometry, material);
  scene.add(field);
  return {
    resize(w: number, h: number) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    draw(progress: number, tint: number[], speed: number) {
      camera.position.set(
        18 * Math.sin(progress * 8),
        12 * Math.cos(progress * 7),
        0,
      );
      field.rotation.z = progress * 1.15;
      material.uniforms.travel.value = progress;
      material.uniforms.speed.value = speed;
      material.uniforms.tint.value = tint;
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
