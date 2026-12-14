import {
  Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, TorusGeometry,
  type Material, type BufferGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function buildStudio(parent: Group, resources: { dispose(): void }[]) {
  const keep = <T extends { dispose(): void }>(item: T) => {
    resources.push(item);
    return item;
  };
  const finish = (color: number, metalness = 0.3) =>
    keep(new MeshStandardMaterial({ color, metalness, roughness: 0.48 }));
  const light = (color: number) => keep(new MeshBasicMaterial({ color, toneMapped: false }));
  const charcoal = finish(0x243037);
  const alloy = finish(0x536269, 0.65);
  const darkPanel = finish(0x303b3c);
  const black = finish(0x090f13);
  const mint = light(0x62b8ad);
  const amber = light(0xcfb488);
  const unit = keep(new RoundedBoxGeometry(1, 1, 1, 1, 0.08));
  function part(geo: BufferGeometry, mat: Material, x: number, y: number, z: number) {
    const mesh = new Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function box(mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = part(unit, mat, x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }
  function slats(mat: Material, count: number, origin: number[], size: number[], step: number[]) {
    const mesh = new InstancedMesh(unit, mat, count);
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, new Matrix4().makeScale(size[0], size[1], size[2])
        .setPosition(origin[0] + step[0] * i, origin[1] + step[1] * i, origin[2] + step[2] * i));
    }
    mesh.receiveShadow = true;
    parent.add(mesh);
  }

  // Pedestal cabinet, recessed pulls and a light strip below the worktop.
  box(charcoal, 0.51, 0.35, -0.01, 0.295, 0.65, 0.65).castShadow = true;
  box(charcoal, -0.48, 0.35, -0.01, 0.38, 0.65, 0.65).castShadow = true;
  for (const y of [0.155, 0.365, 0.575]) {
    box(darkPanel, 0.51, y, 0.322, 0.287, 0.198, 0.018);
    box(black, 0.51, y + 0.063, 0.334, 0.12, 0.012, 0.009);
    box(alloy, -0.48, y, 0.322, 0.365, 0.198, 0.018);
    box(black, -0.48, y + 0.063, 0.334, 0.14, 0.016, 0.009);
  }
  box(mint, 0, 0.704, 0.35, 1.32, 0.0015, 0.008);

  // Small-form-factor tower. The side panel reveals RAM, GPU and cooler.
  const x = 0.625;
  part(keep(new RoundedBoxGeometry(0.244, 0.433, 0.38, 2, 0.012)), charcoal, x, 0.967, -0.163).castShadow = true;
  box(black, x, 0.964, 0.029, 0.208, 0.39, 0.008);
  const ring = keep(new TorusGeometry(0.076, 0.003, 6, 48));
  for (const y of [0.87, 1.046]) {
    part(ring, mint, x, y, 0.037);
    const blades = new InstancedMesh(unit, alloy, 11);
    for (let i = 0; i < 11; i++) {
      const a = i * Math.PI * 2 / 11;
      blades.setMatrixAt(i, new Matrix4().makeRotationZ(a + 0.48)
        .multiply(new Matrix4().makeScale(0.056, 0.017, 0.002))
        .setPosition(x + Math.cos(a) * 0.044, y + Math.sin(a) * 0.044, 0.035));
    }
    parent.add(blades);
  }
  box(amber, x + 0.063, 1.143, 0.035, 0.042, 0.006, 0.005);
  box(black, 0.748, 0.976, -0.164, 0.004, 0.349, 0.322);
  slats(alloy, 15, [0.757, 0.918, -0.29], [0.012, 0.052, 0.009], [0, 0, 0.017]);
  slats(mint, 3, [0.757, 1.045, -0.121], [0.008, 0.112, 0.008], [0, 0, 0.018]);
  part(ring, amber, 0.757, 1.046, -0.23).rotation.y = Math.PI / 2;
  slats(black, 16, [0.625, 1.184, -0.301], [0.183, 0.002, 0.009], [0, 0, 0.017]);
}
