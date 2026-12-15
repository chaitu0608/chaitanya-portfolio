import { MeshBasicMaterial, type Texture, Vector3 } from "three";

// The room's light is baked in Cycles (build_room.py --bake), so its surfaces
// draw unlit from an atlas. The torch is added on top in the shader: a soft
// warm cone that brightens whatever the cursor points at, with no real light.

export const torchUniforms = {
  uTorchPos: { value: new Vector3() },
  uTorchDir: { value: new Vector3(0, 0, -1) },
  uTorchStrength: { value: 0.0 },
};

export function bakedMaterial(map: Texture) {
  const m = new MeshBasicMaterial({ map, toneMapped: false });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, torchUniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTorchWorld;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvTorchWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vTorchWorld;
uniform vec3 uTorchPos;
uniform vec3 uTorchDir;
uniform float uTorchStrength;`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
diffuseColor.rgb *= 1.3; // the atlas is saved a touch dark to keep highlights
{
  vec3 L = vTorchWorld - uTorchPos;
  float d = length(L);
  float cone = smoothstep(0.93, 0.995, dot(L / d, uTorchDir));
  float fall = 1.0 / (1.0 + 0.35 * d * d);
  // Warm, and stronger on dark surfaces so the beam reads without blowing out.
  vec3 warm = vec3(1.0, 0.78, 0.55);
  diffuseColor.rgb += diffuseColor.rgb * warm * cone * fall * uTorchStrength * 2.2
    + warm * cone * fall * uTorchStrength * 0.035;
}`,
      );
  };
  m.customProgramCacheKey = () => "baked-torch";
  return m;
}
