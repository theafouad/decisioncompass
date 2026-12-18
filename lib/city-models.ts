import * as THREE from "three";

/**
 * Low-poly landmark models for the 3D budget map, one per sector / revenue source.
 * Each model fits a 1×1 footprint (x and z in −0.5…0.5), stands on y = 0, faces +z, and is ≈0.7–1.0 tall.
 * Geometries and materials are cached per scene so repeated instances are cheap.
 */
export type ModelKit = { make: (id: string) => THREE.Group; dispose: () => void };

const COL = {
  stone: "#f3efe6",
  sand: "#d9c9a3",
  white: "#f7f8fb",
  gold: "#d4a843",
  navy: "#17407a",
  blue: "#2f63b3",
  red: "#d64545",
  green: "#3f9d58",
  greenDark: "#2f7d45",
  trunk: "#8a5a3b",
  terracotta: "#c8643b",
  steel: "#8c9ab0",
  dark: "#1d2533",
  teal: "#0f9d8a",
  coral: "#e0715a",
  cash: "#5fa36d",
  smoke: "#dfe3ea",
};

export function createModelKit(): ModelKit {
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const geos: THREE.BufferGeometry[] = [];
  const mat = (hex: string) => {
    let m = mats.get(hex);
    if (!m) mats.set(hex, (m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, metalness: 0.05 })));
    return m;
  };
  const keep = <G extends THREE.BufferGeometry>(g: G) => (geos.push(g), g);
  const mesh = (g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(g, mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  // primitives positioned by their base (y = bottom)
  const box = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0) => mesh(keep(new THREE.BoxGeometry(w, h, d)), color, x, y + h / 2, z);
  const cyl = (rt: number, rb: number, h: number, color: string, x = 0, y = 0, z = 0, seg = 18) => mesh(keep(new THREE.CylinderGeometry(rt, rb, h, seg)), color, x, y + h / 2, z);
  const cone = (r: number, h: number, color: string, x = 0, y = 0, z = 0, seg = 18) => mesh(keep(new THREE.ConeGeometry(r, h, seg)), color, x, y + h / 2, z);
  const ball = (r: number, color: string, x = 0, y = 0, z = 0) => mesh(keep(new THREE.SphereGeometry(r, 18, 12)), color, x, y, z);
  /** Gable roof: a triangular prism spanning w (x) × d (z), ridge along x. */
  const roof = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0) => {
    const s = new THREE.Shape();
    s.moveTo(-d / 2, 0);
    s.lineTo(d / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    const g = keep(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }));
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    return mesh(g, color, x, y, z);
  };
  const extrude = (shape: THREE.Shape, depth: number, color: string, bevel = 0.015) => {
    const g = keep(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }));
    g.translate(0, 0, -depth / 2);
    return mesh(g, color);
  };
  const group = (...children: THREE.Object3D[]) => {
    const g = new THREE.Group();
    children.forEach((c) => g.add(c));
    return g;
  };

  const builders: Record<string, () => THREE.Group> = {
    // Government building: stepped podium, colonnade, pediment
    general: () => {
      const g = group(box(0.96, 0.06, 0.8, COL.stone), box(0.88, 0.06, 0.72, COL.stone, 0, 0.06), box(0.74, 0.42, 0.36, COL.white, 0, 0.12, -0.12));
      for (let i = 0; i < 6; i++) g.add(cyl(0.035, 0.04, 0.42, COL.white, -0.36 + i * 0.144, 0.12, 0.24, 12));
      g.add(box(0.9, 0.07, 0.7, COL.stone, 0, 0.54), roof(0.9, 0.18, 0.7, COL.sand, 0, 0.61));
      return g;
    },
    // Shield with a star
    order: () => {
      const s = new THREE.Shape();
      s.moveTo(-0.3, 0.82);
      s.lineTo(0.3, 0.82);
      s.lineTo(0.3, 0.45);
      s.quadraticCurveTo(0.28, 0.16, 0, 0.04);
      s.quadraticCurveTo(-0.28, 0.16, -0.3, 0.45);
      s.closePath();
      const shield = extrude(s, 0.1, COL.blue);
      const st = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.055 : 0.13;
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        if (i) st.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else st.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const star = extrude(st, 0.04, COL.gold, 0.008);
      star.position.set(0, 0.5, 0.075);
      return group(box(0.5, 0.06, 0.3, COL.stone), shield, star);
    },
    // Factory: hall with saw-tooth roof and two chimneys
    economic: () => {
      const g = group(box(0.7, 0.34, 0.6, COL.steel, -0.08, 0, 0.02));
      for (let i = 0; i < 3; i++) {
        const t = roof(0.2, 0.14, 0.6, COL.white, -0.32 + i * 0.235, 0.34, 0.02);
        g.add(t);
      }
      g.add(cyl(0.06, 0.07, 0.8, COL.white, 0.36, 0, -0.18), cyl(0.065, 0.065, 0.08, COL.red, 0.36, 0.62, -0.18));
      g.add(cyl(0.05, 0.06, 0.62, COL.white, 0.36, 0, 0.12), cyl(0.055, 0.055, 0.07, COL.red, 0.36, 0.46, 0.12));
      g.add(ball(0.07, COL.smoke, 0.38, 0.9, -0.18), ball(0.05, COL.smoke, 0.42, 0.99, -0.2));
      return g;
    },
    // Trees
    environment: () => {
      const g = new THREE.Group();
      const tree = (x: number, z: number, k: number) => {
        g.add(cyl(0.03, 0.04, 0.18 * k, COL.trunk, x, 0, z, 8));
        g.add(cone(0.2 * k, 0.36 * k, COL.green, x, 0.14 * k, z, 10));
        g.add(cone(0.15 * k, 0.28 * k, COL.greenDark, x, 0.34 * k, z, 10));
      };
      tree(-0.2, -0.14, 1.25);
      tree(0.24, -0.06, 1);
      tree(0, 0.26, 0.9);
      return g;
    },
    // Houses and an apartment block
    housing: () =>
      group(
        box(0.3, 0.24, 0.3, COL.white, -0.26, 0, 0.2),
        roof(0.34, 0.16, 0.34, COL.terracotta, -0.26, 0.24, 0.2),
        box(0.3, 0.24, 0.3, COL.white, 0.16, 0, 0.26),
        roof(0.34, 0.16, 0.34, COL.terracotta, 0.16, 0.24, 0.26),
        box(0.34, 0.78, 0.32, COL.stone, 0.1, 0, -0.2),
        box(0.36, 0.04, 0.34, COL.terracotta, 0.1, 0.78, -0.2),
      ),
    // Hospital with a red cross
    health: () =>
      group(
        box(0.82, 0.46, 0.6, COL.white),
        box(0.86, 0.04, 0.64, COL.steel, 0, 0.46),
        box(0.3, 0.2, 0.3, COL.white, 0, 0.5, -0.05),
        box(0.2, 0.06, 0.02, COL.red, 0, 0.24, 0.31),
        box(0.06, 0.2, 0.02, COL.red, 0, 0.17, 0.31),
        box(0.22, 0.02, 0.07, COL.red, 0, 0.7, -0.05),
        box(0.07, 0.02, 0.22, COL.red, 0, 0.7, -0.05),
      ),
    // Mosque: hall, dome, minaret
    culture: () => {
      const dome = mesh(keep(new THREE.SphereGeometry(0.24, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), COL.gold, -0.06, 0.34, 0);
      return group(
        box(0.6, 0.34, 0.6, COL.stone, -0.06, 0, 0),
        cyl(0.25, 0.25, 0.04, COL.stone, -0.06, 0.32, 0),
        dome,
        cyl(0.012, 0.012, 0.12, COL.gold, -0.06, 0.58, 0, 6),
        cyl(0.055, 0.065, 0.82, COL.white, 0.36, 0, -0.26, 12),
        cyl(0.085, 0.085, 0.04, COL.gold, 0.36, 0.6, -0.26, 12),
        cone(0.065, 0.16, COL.gold, 0.36, 0.82, -0.26, 12),
      );
    },
    // Graduation cap on a stack of books
    education: () => {
      const g = group(box(0.66, 0.09, 0.44, COL.red, 0, 0, 0), box(0.62, 0.09, 0.42, COL.blue, 0.02, 0.09, 0.01), box(0.6, 0.09, 0.4, COL.green, -0.01, 0.18, 0));
      g.children[1].rotation.y = 0.12;
      g.children[2].rotation.y = -0.08;
      const board = box(0.56, 0.03, 0.56, COL.dark, 0, 0.42);
      board.rotation.y = Math.PI / 4;
      g.add(cyl(0.16, 0.18, 0.16, COL.dark, 0, 0.27, 0), board, cyl(0.025, 0.025, 0.03, COL.gold, 0, 0.45, 0, 8));
      g.add(cyl(0.008, 0.008, 0.22, COL.gold, 0.3, 0.23, 0, 6), cyl(0.025, 0.01, 0.06, COL.gold, 0.3, 0.19, 0, 8));
      return g;
    },
    // Family under an umbrella
    social: () => {
      const person = (x: number, z: number, k: number, color: string) => [
        mesh(keep(new THREE.CapsuleGeometry(0.07 * k, 0.16 * k, 4, 10)), color, x, 0.15 * k, z),
        ball(0.06 * k, COL.stone, x, 0.34 * k, z),
      ];
      return group(
        cyl(0.015, 0.015, 0.82, COL.dark, 0.0, 0, -0.04, 8),
        cone(0.48, 0.2, COL.coral, 0, 0.74, -0.04, 10),
        ...person(-0.18, 0.08, 1.15, COL.navy),
        ...person(0.18, 0.06, 1.05, COL.teal),
        ...person(0.0, 0.22, 0.75, COL.gold),
      );
    },
    // Gear
    other: () => {
      const s = new THREE.Shape();
      const teeth = 9;
      for (let i = 0; i < teeth * 4; i++) {
        const a = (i / (teeth * 4)) * Math.PI * 2;
        const r = i % 4 < 2 ? 0.36 : 0.28;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i) s.lineTo(x, y);
        else s.moveTo(x, y);
      }
      const hole = new THREE.Path();
      hole.absarc(0, 0, 0.11, 0, Math.PI * 2, true);
      s.holes.push(hole);
      const gear = extrude(s, 0.12, COL.steel, 0.01);
      gear.position.y = 0.42;
      return group(box(0.4, 0.06, 0.26, COL.stone), gear);
    },
    // Revenue: coin stacks
    taxes: () => {
      const g = new THREE.Group();
      const stack = (x: number, z: number, n: number) => {
        for (let i = 0; i < n; i++) g.add(cyl(0.15, 0.15, 0.045, i % 2 ? COL.gold : "#e2bb5a", x, i * 0.05, z, 20));
      };
      stack(-0.2, -0.12, 16);
      stack(0.18, -0.16, 11);
      stack(0.0, 0.22, 6);
      return g;
    },
    // Revenue: banknote bundles
    "other-rev": () => {
      const g = new THREE.Group();
      const bundle = (x: number, y: number, z: number, r: number) => {
        const b = box(0.5, 0.1, 0.26, COL.cash, x, y, z);
        const band = box(0.08, 0.104, 0.264, COL.white, x, y - 0.002, z);
        b.rotation.y = band.rotation.y = r;
        g.add(b, band);
      };
      bundle(0, 0, -0.1, 0.1);
      bundle(0.02, 0.1, -0.08, -0.15);
      bundle(-0.02, 0.2, -0.1, 0.25);
      bundle(0.05, 0, 0.24, -0.3);
      return g;
    },
    // Revenue: gift box
    grants: () => {
      const bow = (r: number) => {
        const t = mesh(keep(new THREE.TorusGeometry(0.09, 0.025, 8, 16)), COL.gold, 0, 0.6, 0);
        t.rotation.set(0, r, 0);
        return t;
      };
      return group(
        box(0.58, 0.42, 0.58, COL.navy),
        box(0.62, 0.1, 0.62, COL.blue, 0, 0.42),
        box(0.1, 0.53, 0.64, COL.gold, 0, 0),
        box(0.64, 0.53, 0.1, COL.gold, 0, 0),
        bow(0),
        bow(Math.PI / 2),
      );
    },
  };

  return {
    make: (id) => (builders[id] ?? builders.other)(),
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
