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
  for (let i = 0; i < 4000; i++)
    stars.push((random() - 0.5) * 360, (random() - 0.5) * 240, -random() * 200);
  geometry.setAttribute("position", new Float32BufferAttribute(stars, 3));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      density: { value: renderer.getPixelRatio() },
      progress: { value: 0 },
    },
    vertexShader: `
      uniform float density;
      varying float shine;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        shine = fract(position.x * 4.17);
        gl_Position = projectionMatrix*p;
        gl_PointSize = density * clamp(120. / -p.z, 1.3, 4.) * (.8 + shine);
      }`,
    fragmentShader: `
      varying float shine;
      uniform float progress;
      // Warm ramp down the page: copper amber, amber gold, soft gold, champagne.
      vec3 heat(float t){
        vec3 c = mix(vec3(.87,.55,.23), vec3(.94,.7,.32), smoothstep(0.,.34,t));
        c = mix(c, vec3(.95,.78,.47), smoothstep(.34,.68,t));
        return mix(c, vec3(.97,.88,.71), smoothstep(.68,1.,t));
      }
      void main(){
        float r = length(gl_PointCoord - .5);
        float a = (1. - smoothstep(.08,.5,r)) * (.5 + .5*shine);
        // Each star takes the page's heat colour; brighter ones run hotter, a few burn near white.
        vec3 base = heat(progress);
        vec3 tint = mix(base * .8, mix(base, vec3(1.), .35), shine);
        tint = mix(tint, vec3(1.,.93,.86), step(.94,shine));
        gl_FragColor = vec4(tint, a);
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
    draw(progress: number) {
      camera.position.set(
        10 * Math.sin(progress * 6),
        -progress * 36,
        26 - progress * 80,
      );
      field.rotation.z = progress * 0.4;
      material.uniforms.progress.value = progress;
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
