/**
 * A butterfly about the table (docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 1; owner, 2026-11-28: "stuff still looks
 * really stiff and lifeless"). It flutters from spot to spot on a wandering path (the stage picks the spots: a block
 * top, a basket rim, a waypoint in the air, now and then Mama's nose), comes down to land, rests with its wings slowly
 * opening and closing, and is off again; a startle sends it up and away at once. Two wing fans flap about the body:
 * unlit pastel, deeper toward the body (vertex colours), with a slightly deeper rim.
 */
import * as THREE from 'three';

/** Wing colours per world, each standing out from its room: the root, the middle, the rim. */
const WINGS: [number, number, number][] = [
  [0x2f6fd8, 0xc4e2ff, 0x5a92ec],   // 1 Sunny Bakery (warm wood): sky blue
  [0xe0407e, 0xffc8dc, 0xf06c9e],   // 2 Orchard Picnic (green): pink
  [0xe8900c, 0xfff0a8, 0xf6b632],   // 3 Rainy Tea Room (grey blue): butter
  [0x14a684, 0xc8fff0, 0x3cc9a6],   // 4 Starlight Sweet Shop (night): mint
  [0x7f4ee0, 0xe8dcff, 0x9f78ee],   // 5 Snowy Cocoa Cabin (red, brown): lilac
];
/** its size: the wings span about 0.75 units (a kitten is 0.5 to 1 tall) */
const SIZE = 1.5;
/** outline points of one wing */
const SEG = 28;
/** fastest flight, units a second (a startle: half as fast again) */
const SPEED = 2.3;

/** One wing (the left: out along +x, forward along +z): a fan from the body through a middle ring to the outline. */
function wingGeometry(): THREE.BufferGeometry {
  // a forewing lobe forward and out, a smaller hindwing lobe back and out
  const r = (a: number) => 0.3 * Math.max(0.12, 0.95 * Math.exp(-(((a - 0.45) / 0.6) ** 2)) + 0.68 * Math.exp(-(((a + 0.85) / 0.42) ** 2)));
  const pos: number[] = [0, 0, 0];
  for (let i = 0; i <= SEG; i++) {
    const a = -1.45 + (2.85 * i) / SEG;
    const R = r(a);
    pos.push(Math.cos(a) * R * 0.55, 0, Math.sin(a) * R * 0.55, Math.cos(a) * R, 0, Math.sin(a) * R);
  }
  const idx: number[] = [];
  for (let i = 0; i < SEG; i++) {
    const m0 = 1 + 2 * i, o0 = m0 + 1, m1 = m0 + 2, o1 = m0 + 3;
    idx.push(0, m0, m1, m0, o0, o1, m0, o1, m1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(idx);
  return g;
}

export class Butterfly {
  readonly object3d = new THREE.Group();
  /** where it is (the body), world units */
  readonly pos = new THREE.Vector3(-4, 3.5, 1);
  readonly target = new THREE.Vector3(-3, 3, 0);
  /** what it is headed for or resting on: 'air', 'cell', 'rim', 'mama' */
  kind = 'air';
  /** the cell (x * 256 + y) or the lane it rests on, for kind 'cell' and 'rim' */
  ref = -1;
  resting = false;
  restAt = 0;
  /** true when it wants a new spot (a waypoint reached, or its rest is over) */
  free = true;
  private restFor = 0;
  private vel = new THREE.Vector3();
  private far = 0;
  private yaw = 0;
  private phase = 0;
  private startledAt = -10;
  /** the heading it turns to once it has landed (NaN: it keeps its own) */
  private face = NaN;
  private readonly body = new THREE.Group();
  private readonly wingL: THREE.Mesh;
  private readonly wingR: THREE.Mesh;
  private readonly colors: THREE.BufferAttribute;
  private readonly d = new THREE.Vector3();

  constructor() {
    const geo = wingGeometry();
    this.colors = geo.getAttribute('color') as THREE.BufferAttribute;
    const wingMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.wingL = new THREE.Mesh(geo, wingMat);
    this.wingR = new THREE.Mesh(geo, wingMat);
    this.wingR.scale.x = -1;
    const dark = new THREE.MeshBasicMaterial({ color: 0x4a3046 });
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), dark);
    thorax.scale.set(1, 1, 3.4);
    thorax.position.z = -0.02;
    this.body.add(this.wingL, this.wingR, thorax);
    // two feelers with round tips
    for (const sx of [1, -1]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 4), dark);
      f.position.set(0.025 * sx, 0.035, 0.13);
      f.rotation.set(1.05, 0, -0.35 * sx);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 4), dark);
      tip.position.set(0, 0.065, 0);
      f.add(tip);
      this.body.add(f);
    }
    for (const m of [this.wingL, this.wingR, thorax]) m.frustumCulled = false;
    this.object3d.add(this.body);
    this.object3d.scale.setScalar(SIZE);
    this.setWorld(1);
  }

  setWorld(world: number): void {
    const [a, b, c] = WINGS[(world - 1) % WINGS.length].map((h) => new THREE.Color(h));
    const col = this.colors;
    col.setXYZ(0, a.r, a.g, a.b);
    for (let i = 1; i < col.count; i += 2) {
      col.setXYZ(i, b.r, b.g, b.b);
      col.setXYZ(i + 1, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }

  /** Fly to (x, y, z) and rest there `rest` seconds (0: a waypoint, on at once), turning to `face` once landed. */
  goTo(p: THREE.Vector3, kind: string, ref: number, rest: number, face = NaN): void {
    this.face = face;
    this.target.copy(p);
    this.kind = kind;
    this.ref = ref;
    this.restFor = rest;
    this.resting = false;
    this.free = false;
  }

  /** Up and away at once (a kitten came for its block, a sneeze, a finger). */
  startle(t: number): void {
    if (t - this.startledAt < 0.3) return;
    this.startledAt = t;
    const a = Math.random() * Math.PI * 2;
    this.target.set(this.pos.x + Math.cos(a) * 2.5, this.pos.y + 2.2 + Math.random(), this.pos.z + Math.sin(a) * 2.5);
    this.kind = 'air';
    this.ref = -1;
    this.restFor = 0;
    this.resting = false;
    this.free = false;
    this.vel.y = Math.max(this.vel.y, 1.6);
  }

  /** The spot moves (Mama breathes): a butterfly resting there moves with it. */
  follow(p: THREE.Vector3): void {
    this.target.copy(p);
    if (this.resting) this.pos.copy(p);
  }

  update(t: number, dt: number): void {
    dt = Math.min(dt, 0.05);
    const d = this.d.subVectors(this.target, this.pos);
    const dist = d.length();
    if (this.resting) {
      if (t - this.restAt >= this.restFor) this.free = true;
    } else {
      const fast = t - this.startledAt < 1.2 ? 1.5 : 1;
      const sp = Math.min(SPEED * fast, 0.35 + dist * 1.3);
      d.multiplyScalar(sp / Math.max(dist, 1e-4));
      this.vel.lerp(d, Math.min(1, dt * 3));
      this.pos.addScaledVector(this.vel, dt);
      if (dist < 0.04 || (dist < 0.1 && this.vel.length() < 0.45)) {
        this.pos.copy(this.target);
        this.vel.set(0, 0, 0);
        if (this.restFor > 0) {
          this.resting = true;
          this.restAt = t;
        } else this.free = true;
      }
    }
    // a wandering path: weaving and bobbing, higher between spots, all of it fading out as it comes down to land
    this.far += (Math.min(1, dist / 1.6) - this.far) * Math.min(1, dt * 2);
    const k = Math.min(this.far, dist / 1.6);   // no lag on the way down: it lands where it means to
    this.object3d.position.set(
      this.pos.x + k * 0.3 * Math.sin(t * 2.9),
      this.pos.y + k * (0.7 + 0.18 * Math.sin(t * 5.3)),
      this.pos.z + k * 0.3 * Math.cos(t * 2.3),
    );
    // heading: along the flight; at rest it keeps the last one
    const sp2 = this.vel.x * this.vel.x + this.vel.z * this.vel.z;
    if (this.resting && this.face === this.face) {
      let da = this.face - this.yaw;
      da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
      this.yaw += da * Math.min(1, dt * 6);
    } else if (sp2 > 0.09) {
      let da = Math.atan2(this.vel.x, this.vel.z) - this.yaw;
      da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
      this.yaw += da * Math.min(1, dt * 5);
    }
    // wings: fast beats with short glides in flight; at rest spread to bask (seen from above), lifting slowly now and then
    let open: number;
    if (this.resting) {
      const u = t - this.restAt;
      const lift = Math.max(0, Math.sin(u * 2.4 - 0.6)) ** 2;
      // on Mama's nose they lift only a little (higher, they would hide her eyes)
      open = 0.25 + (this.kind === 'mama' ? 0.3 : 0.6) * lift;
    } else {
      this.phase += dt * Math.PI * 2 * (t - this.startledAt < 1.2 ? 11 : 8.5);
      const glide = Math.sin(t * 2.1) > 0.86 && t - this.startledAt > 1.2;
      open = glide ? 0.35 : 0.2 + 1.1 * (0.5 + 0.5 * Math.sin(this.phase));
    }
    this.wingL.rotation.z = open;
    this.wingR.rotation.z = -open;
    this.body.rotation.set(this.resting ? 0 : -0.35 * Math.min(1, Math.sqrt(sp2) / SPEED), this.yaw, 0, 'YXZ');
  }
}
