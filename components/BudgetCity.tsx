"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createModelKit } from "@/lib/city-models";
import { squarify } from "@/lib/treemap";

export type CityItem = { id: string; value: number; label: string; valueLabel: string; shareLabel: string };

const PLOT = { w: 16, d: 10 };
const GAP = 0.14;
const BASE_H = 0.34; // slab under each sector
const CELL = 2.5; // target size of one landmark cell; big tiles get a small grid of landmarks
// Sequential navy ramp (light → deep) for magnitude; gold is reserved for the selection.
const RAMP = ["#c9d8ef", "#9db8e0", "#6f94cc", "#4673b5", "#285699", "#17407a", "#0f2e5a"];
const GOLD = new THREE.Color("#d4a843");

type Block = { id: string; group: THREE.Group; slab: THREE.Mesh; top: number; base: THREE.Color; label: HTMLDivElement; lift: number; target: number; grow: number; share: number; lw: number; lh: number };

/**
 * A 3D treemap: each tile's footprint is proportional to its value (honest area encoding), and a
 * landmark model on it says what the sector is (repeated on a grid on larger tiles, like a small city). Drag to orbit, scroll to zoom,
 * click a block to select it.
 */
export function BudgetCity({ items, selected, onSelect, lang, height = 540 }: { items: CityItem[]; selected: string | null; onSelect: (id: string) => void; lang: "ar" | "en"; height?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const api = useRef<{ setSelected: (id: string | null) => void } | null>(null);
  const selectRef = useRef(onSelect);
  const selectedRef = useRef(selected);
  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  const key = items.map((i) => `${i.id}:${i.value}:${i.label}`).join("|");

  useEffect(() => {
    const el = host.current!;
    const ov = overlay.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const width = () => el.clientWidth || 800;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(width(), height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width() / height, 0.1, 200);
    // Fit the whole plot (any rotation) in view: farther away on narrow frames.
    const fitDistance = () => Math.min(64, Math.max(20, 44 / (width() / height)));
    camera.position.set(lang === "ar" ? 7 : -7, 13.5, 15).setLength(fitDistance());

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 10;
    controls.maxDistance = 70;
    controls.maxPolarAngle = Math.PI * 0.42;
    controls.minPolarAngle = Math.PI * 0.08;
    controls.enablePan = false;
    controls.target.set(0, 0, 0);
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.35;
    controls.addEventListener("start", () => (controls.autoRotate = false));

    scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe6f2, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-8, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 60 });
    sun.shadow.radius = 4;
    scene.add(sun);

    // Platform
    const plate = new THREE.Mesh(new RoundedBoxGeometry(PLOT.w + 1.2, 0.3, PLOT.d + 1.2, 4, 0.25), new THREE.MeshStandardMaterial({ color: 0xf1f4f9, roughness: 0.9 }));
    plate.position.y = -0.15;
    plate.receiveShadow = true;
    scene.add(plate);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.ShadowMaterial({ opacity: 0.08 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.31;
    ground.receiveShadow = true;
    scene.add(ground);

    // Blocks
    const total = items.reduce((a, i) => a + i.value, 0);
    const rects = squarify(items, { x: -PLOT.w / 2, y: -PLOT.d / 2, w: PLOT.w, h: PLOT.d });
    const sorted = [...items].sort((a, b) => a.value - b.value);
    const kit = createModelKit();
    const blocks: Block[] = rects.map((r, k) => {
      const rank = sorted.findIndex((s) => s.id === r.id) / Math.max(1, sorted.length - 1);
      const base = new THREE.Color(RAMP[Math.round(rank * (RAMP.length - 1))]);
      const w = Math.max(0.08, r.w - GAP);
      const d = Math.max(0.08, r.h - GAP);
      const group = new THREE.Group();
      group.position.set(r.x + r.w / 2, 0, r.y + r.h / 2);
      group.userData.id = r.id;
      const slabGeo = new RoundedBoxGeometry(w, BASE_H, d, 3, Math.min(0.1, w / 4, d / 4));
      slabGeo.translate(0, BASE_H / 2, 0);
      const slab = new THREE.Mesh(slabGeo, new THREE.MeshStandardMaterial({ color: base.clone(), roughness: 0.55, metalness: 0.05 }));
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
      // landmark grid: more landmarks on bigger tiles, each scaled to its cell
      const cols = Math.max(1, Math.min(3, Math.round(w / CELL)));
      const rows = Math.max(1, Math.min(3, Math.round(d / CELL)));
      const cw = w / cols;
      const cd = d / rows;
      const sc = Math.min(cw, cd) * 0.8;
      let top = BASE_H;
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const m = kit.make(r.id);
          m.scale.setScalar(sc);
          m.position.set(-w / 2 + cw * (i + 0.5), BASE_H, -d / 2 + cd * (j + 0.5));
          group.add(m);
          top = Math.max(top, new THREE.Box3().setFromObject(m).max.y);
        }
      group.scale.y = reduced ? 1 : 0.001;
      scene.add(group);
      const label = document.createElement("div");
      const share = r.value / total;
      label.className = "city-label";
      label.innerHTML = `<b></b><span></span>`;
      (label.firstChild as HTMLElement).textContent = r.label;
      (label.lastChild as HTMLElement).textContent = `${r.valueLabel} · ${r.shareLabel}`;
      label.style.display = "none";
      ov.appendChild(label);
      return { id: r.id, group, slab, top, base, label, lift: 0, target: 0, grow: reduced ? 1 : -k * 0.06, share, lw: 0, lh: 0 };
    });

    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let hover: string | null = null;
    let downAt = { x: 0, y: 0 };
    const pick = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camera);
      let o: THREE.Object3D | null = ray.intersectObjects(blocks.map((b) => b.group), true)[0]?.object ?? null;
      while (o && o.userData.id === undefined) o = o.parent;
      return (o?.userData.id as string | undefined) ?? null;
    };
    const onMove = (e: PointerEvent) => {
      hover = pick(e);
      renderer.domElement.style.cursor = hover ? "pointer" : "grab";
    };
    const onDown = (e: PointerEvent) => (downAt = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return; // a drag, not a click
      const id = pick(e);
      if (id) selectRef.current(id);
    };
    const onLeave = () => (hover = null);
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("pointerleave", onLeave);

    const setSelected = (id: string | null) => {
      selectedRef.current = id;
    };
    api.current = { setSelected };

    const v = new THREE.Vector3();
    // Labels: the selected/hovered block first, then by size; a label that would overlap one already
    // placed is hidden (the list beside the map and the hover state still name every block).
    const order = [...blocks].sort((a, b) => b.share - a.share);
    let raf = 0;
    const tick = () => {
      controls.update();
      const W = width();
      for (const b of blocks) {
        if (b.grow < 1) b.grow = Math.min(1, b.grow + 0.045);
        const g = Math.max(0, b.grow);
        const eased = 1 - Math.pow(1 - g, 3);
        const sel = selectedRef.current === b.id;
        b.target = sel ? 0.6 : hover === b.id ? 0.22 : 0;
        b.lift += (b.target - b.lift) * 0.15;
        b.group.scale.y = Math.max(0.001, eased);
        b.group.position.y = b.lift;
        const mat = b.slab.material as THREE.MeshStandardMaterial;
        const want = sel ? GOLD : hover === b.id ? b.base.clone().lerp(new THREE.Color("#ffffff"), 0.25) : b.base;
        mat.color.lerp(want, 0.2);
      }
      const placed: [number, number, number, number][] = [];
      const prio = order.filter((b) => selectedRef.current === b.id || hover === b.id).concat(order.filter((b) => selectedRef.current !== b.id && hover !== b.id));
      for (const b of prio) {
        const active = selectedRef.current === b.id || hover === b.id;
        const g = Math.max(0, b.grow);
        const eased = 1 - Math.pow(1 - g, 3);
        v.set(b.group.position.x, b.top * eased + b.lift + 0.12, b.group.position.z).project(camera);
        const x = ((v.x + 1) / 2) * W;
        const y = ((1 - v.y) / 2) * height;
        let show = v.z < 1 && g > 0.6 && (active || b.share >= 0.025);
        if (show) {
          if (!b.lw) {
            b.label.style.display = "block";
            b.lw = b.label.offsetWidth || 120;
            b.lh = b.label.offsetHeight || 34;
          }
          const box: [number, number, number, number] = [x - b.lw / 2 - 4, y - b.lh - 4, x + b.lw / 2 + 4, y + 2];
          const hit = placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1]);
          if (hit && !active) show = false;
          else placed.push(box);
        }
        b.label.style.display = show ? "block" : "none";
        if (show) b.label.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
        b.label.classList.toggle("is-active", active);
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    const ro = new ResizeObserver(() => {
      camera.aspect = width() / height;
      camera.updateProjectionMatrix();
      camera.position.setLength(fitDistance());
      renderer.setSize(width(), height);
    });
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointerleave", onLeave);
      for (const b of blocks) {
        b.slab.geometry.dispose();
        (b.slab.material as THREE.Material).dispose();
      }
      kit.dispose();
      plate.geometry.dispose();
      (plate.material as THREE.Material).dispose();
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      ov.replaceChildren();
      api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, height, lang]);

  useEffect(() => {
    selectedRef.current = selected;
    api.current?.setSelected(selected);
  }, [selected]);

  return (
    <div className="relative overflow-hidden rounded-xl" style={{ height }} dir="ltr">
      <div ref={host} className="absolute inset-0" />
      <div ref={overlay} className="pointer-events-none absolute inset-0" dir={lang === "ar" ? "rtl" : "ltr"} />
    </div>
  );
}
