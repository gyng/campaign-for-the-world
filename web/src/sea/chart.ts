import { water } from "./tasks.ts";
// Names and marks over the picture, on a sheet of glass of their own. It also knows what lies under a finger.
import { raiders } from "../data/tracks.ts";
import { draw, PIXELS } from "../render/face.ts";
import { paintTrack, trackSign } from "../render/tracks.ts";
import { shipCounter } from "./faces.ts";
import { nameOf, SEA_LOOK, SIDE_LINES, TAGS } from "../data/narrows.ts";
import type { Bridge } from "./bridge.ts";
import type { Contact, Ship } from "./day.ts";
import { curve, LIFT } from "./view.ts";
import { KM } from "./water.ts";

export type Hit =
  | { kind: "fix" }
  | { kind: "ship"; id: number }
  | { kind: "course" }
  | { kind: "screen" }
  | { kind: "flight"; id: number }
  | { kind: "contact"; contact: Contact }
  | { kind: "deck" }
  | null;
type Box = { x: number; y: number; w: number; h: number };
const FACE = '"Geist Digits", Geist, system-ui, sans-serif';
const MAP = '"Libre Caslon Text", Georgia, serif';
const EDGE = { left: 22, right: 22, top: 74 };
/** Ships' names all show from this near, in units. Further off only of those that are hit or asked for. */
const NAMES = 17;
const GRIP = 17;

export class Chart {
  private ctx: CanvasRenderingContext2D;
  private bridge: Bridge;
  private spots: { hit: Exclude<Hit, null>; x: number; y: number; r: number; box?: Box }[] = [];
  private taken: Box[] = [];
  private low = 0;
  private canvas: HTMLCanvasElement;
  /** Where the pointer is, for the line from a squadron to it. */
  pointer: [number, number] | null = null;

  constructor(canvas: HTMLCanvasElement, bridge: Bridge) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    this.bridge = bridge;
    const fit = () => {
      const k = Math.min(devicePixelRatio, 2);
      canvas.width = innerWidth * k;
      canvas.height = innerHeight * k;
    };
    fit();
    addEventListener("resize", fit);
  }
  at(x: number, y: number, touch: boolean): Hit {
    let [best, near]: [Hit, number] = [null, Infinity];
    for (const s of this.spots) {
      const { box } = s;
      if (box && x > box.x - 3 && x < box.x + box.w + 3 && y > box.y - 3 && y < box.y + box.h + 3)
        return s.hit;
      const d = Math.hypot(x - s.x, y - s.y) - s.r - (touch ? 12 : 4);
      if (d < 0 && d < near) [best, near] = [s.hit, d];
    }
    return best;
  }
  private put(x: number, y: number, lift = 0) {
    return this.bridge.view.camera.screen(x * KM, lift, y * KM);
  }

  draw() {
    const { ctx, canvas, bridge } = this;
    const k = canvas.width / innerWidth;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    this.spots = [];
    this.taken = [];
    if (bridge.menu) return;
    // Leave the panel clear as its rows change.
    this.low = innerHeight - 24;
    for (const item of document.querySelectorAll(
      ".sea-top > *, .sea-news, .sea-orders, .sea-ask, #strip, #mini",
    )) {
      const { x, y, width, height } = item.getBoundingClientRect();
      if (!height) continue;
      if (item.id === "strip") this.low = y - 18;
      this.taken.push({ x: x - 5, y: y - 5, w: width + 10, h: height + 10 });
    }
    const { distance } = bridge.view.camera;
    this.places(distance);
    if (!bridge.day.hud.over) this.grips();
    // The convoy itself stays free of tags.
    this.convoy = this.hold();
    if (this.convoy) this.taken.push(this.convoy);
    const { day, battle } = bridge;
    for (const s of day.ships)
      if (day.crew(s.id).water) {
        const [x, y] = this.put(s.x, s.y);
        this.tag(x, y, water(day, s.id), TAGS.ours, { kind: "ship", id: s.id }, true);
      }
    if (
      battle.signal &&
      day.passage[7] &&
      (day.hud.tick <= day.passage[7] || bridge.mine.some((f) => f.stand === "queued" || f.stand === "air"))
    ) {
      const [x, y] = this.put(day.passage[8], day.passage[9]);
      this.tag(x, y, battle.signal.mark, TAGS.ours, { kind: "fix" }, true);
    }
    this.contacts();
    this.flights();
    this.ships(distance);
    this.drawn();
  }
  private convoy: Box | null = null;
  /** The part of the screen that the ships of the convoy lie on, unless they fill most of it. */
  private hold(): Box | null {
    const { day, view } = this.bridge;
    const lead = day.lead.id;
    let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const s of day.ships) {
      if (s.group !== lead || s.fate !== "sails") continue;
      const [x, y, on] = view.camera.screen(s.x * KM, 0, s.y * KM);
      if (on) [l, t, r, b] = [Math.min(l, x), Math.min(t, y), Math.max(r, x), Math.max(b, y)];
    }
    if (r < l || r - l > innerWidth * 0.8 || b - t > innerHeight * 0.55) return null;
    return { x: l - 6, y: t - 6, w: r - l + 12, h: b - t + 12 };
  }
  private font(size: number, weight = 560, face = FACE) {
    this.ctx.font = `${weight} ${size}px ${face}`;
  }
  private free(b: Box) {
    return !this.taken.some((o) => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h);
  }
  private halo(text: string, x: number, y: number, colour: string, wide = 3) {
    const { ctx } = this;
    ctx.lineJoin = "round";
    ctx.lineWidth = wide;
    ctx.strokeStyle = "rgb(12 20 24 / 0.72)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
  }
  private places(far: number) {
    const { ctx } = this;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.font(far > 130 ? 13 : 15, 400, MAP);
    for (const { name, at } of this.bridge.day.catalog.places) {
      const [x, y, on] = this.put(...at);
      if (!on || x < 0 || x > innerWidth || y < 0 || y > innerHeight) continue;
      this.halo(name, x, y - 12, "#fff4dc");
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, 7);
      ctx.fill();
    }
    const [x, y, on] = this.put(...this.bridge.day.catalog.goal);
    if (on) {
      ctx.strokeStyle = SEA_LOOK.turn;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, 7);
      ctx.stroke();
      this.halo(this.bridge.battle.goal, x, y + 20, SEA_LOOK.turn);
    }
    if (far > 160) return;
    this.font(13, 400, `italic ${MAP}`.slice(7));
    for (const c of this.bridge.day.catalog.coasts.filter((o) => o.shoal)) {
      const n = c.points.length;
      const [mx, my] = c.points.reduce(([a, b], [p, q]) => [a + p / n, b + q / n], [0, 0]);
      const [sx, sy, seen] = this.put(mx, my);
      if (seen) this.halo(c.name, sx, sy, "#cfe9e2", 2);
    }
  }
  /** The head of the convoy to draw its course from, and the shield that is the screen. */
  private grips() {
    const { ctx, bridge } = this;
    const { day, pencil, view } = bridge;
    const g = day.lead;
    if (!g || g.side !== 0) return;
    const [gx, gy] = day.now(g, 0.0072);
    const w = view.pixel;
    // Far enough ahead that a finger does not lie on the ships.
    if (bridge.battle.course) {
      const lead = Math.max(1.9, (w * 46) / KM);
      const [x, y] = this.put(gx + g.wx * lead, gy + g.wy * lead);
      const [bx, by] = this.put(gx + g.wx * (lead + 1), gy + g.wy * (lead + 1));
      this.knob(x, y, pencil?.kind === "course" ? SEA_LOOK.turn : SEA_LOOK.course);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(by - y, bx - x));
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(6, 0);
      ctx.lineTo(-4, 6);
      ctx.lineTo(-1, 0);
      ctx.closePath();
      ctx.fillStyle = "#1b1a15";
      ctx.fill();
      ctx.restore();
      this.spots.push({ hit: { kind: "course" }, x, y, r: GRIP });
    }

    const held = pencil?.kind === "screen" ? pencil : null;
    const [sx, sy] = held ? held.way : [g.sx, g.sy];
    const tight = held ? held.tight : g.tight;
    const ring = day.catalog.ring;
    const [mx, my] = day.now({ x: g.mx, y: g.my, wx: g.wx, wy: g.wy }, 0.0072);
    // The part of the ring that the destroyers stand on.
    const wide = Math.PI * (1 - tight) + tight * 0.24 * g.seats * 0.5;
    const angle = Math.atan2(sy, sx);
    ctx.lineWidth = held ? 4 : 2;
    ctx.strokeStyle = SEA_LOOK.screen;
    ctx.globalAlpha = held ? 0.95 : 0.5;
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = angle - wide + (i / 96) * wide * 2;
      const [px, py] = this.put(mx + Math.cos(a) * ring * 1.13, my + Math.sin(a) * ring * 1.13);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    const out = Math.max(ring * 1.13, (w * 74) / KM);
    // All round there is no side to it, so it waits astern of the way that the ships take.
    const [hx, hy] = tight > 0.05 || held ? [sx, sy] : [g.wy, -g.wx];
    const [px, at] = this.put(mx + hx * out, my + hy * out);
    let py = at;
    if (!held && at > 0 && at < innerHeight / 2) {
      for (const b of this.taken) {
        if (px + GRIP > b.x && px - GRIP < b.x + b.w && py + GRIP > b.y && py - GRIP < b.y + b.h)
          py = b.y + b.h + GRIP;
      }
    }
    this.knob(px, py, SEA_LOOK.screen);
    ctx.save();
    ctx.translate(px - 8, py - 8);
    ctx.fillStyle = "#1b1a15";
    ctx.fill(new Path2D("M8 1.5l5.5 2.2v4.4c0 3.4-2.3 5.4-5.5 6.6C4.8 13.5 2.5 11.5 2.5 8.1V3.700z"));
    ctx.restore();
    this.spots.push({ hit: { kind: "screen" }, x: px, y: py, r: GRIP });
  }
  private knob(x: number, y: number, colour: string) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(x, y, GRIP - 2, 0, 7);
    ctx.fillStyle = colour;
    ctx.shadowColor = "rgb(0 0 0 / 0.5)";
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgb(27 26 21 / 0.75)";
    ctx.stroke();
    this.taken.push({ x: x - GRIP, y: y - GRIP, w: GRIP * 2, h: GRIP * 2 });
  }
  private contacts() {
    const { ctx, bridge } = this;
    const { day } = bridge;
    const g = day.lead;
    const all = day.contacts.toSorted((a, b) => near(a, g) - near(b, g));
    const told = new Set<number>();
    for (const c of all) {
      if (told.has(c.id)) continue;
      // Boats are many and small. One tag for those that lie together.
      const [x, y] = this.put(c.x, c.y, c.sort === "raid" ? Math.max(c.high, 0) * LIFT : 0);
      const threat = !c.harmless;
      const colour = c.level < 2 && c.sort !== "submarine" ? TAGS.vague : TAGS.theirs;
      if (c.wide > 0.3 && c.level > 0) this.round(c.x, c.y, c.wide, c.sort === "submarine");
      if (c.level < 1 && c.sort === "raid") this.wedge(c, g.mx, g.my);
      const far = near(c, g);
      let boats = 1;
      if (c.sort === "boat")
        for (const o of all) {
          const with_ =
            o !== c && o.sort === "boat" && !told.has(o.id) && Math.hypot(o.x - c.x, o.y - c.y) < 2.5;
          if (!with_) continue;
          told.add(o.id);
          boats++;
        }
      const name =
        boats > 1 && c.level > 2
          ? `${boats} torpedo boats`
          : c.harmless && c.level > 2
            ? `${c.count} fighters`
            : nameOf(day, c);
      const on = day.flights.filter((f) => f.side === 0 && f.task === "raid" && f.a === c.of).length;
      const text = `${name}${c.sort === "raid" && threat ? `  ${Math.round(far)} km` : ""}`;
      this.tag(x, y, text, colour, { kind: "contact", contact: c }, threat, on);
    }
    ctx.globalAlpha = 1;
  }
  /** A mark with words. Out of view it waits at the edge and points there. */
  private tag(
    x: number,
    y: number,
    text: string,
    colour: string,
    hit: Exclude<Hit, null>,
    strong: boolean,
    on = 0,
  ) {
    const { ctx } = this;
    const wide = innerWidth - EDGE.left - EDGE.right;
    const low = this.low;
    const inside = x > EDGE.left && x < innerWidth - EDGE.right && y > EDGE.top && y < low;
    let [px, py] = [x, y];
    const [cx, cy] = [innerWidth / 2, (EDGE.top + low) / 2];
    if (!inside) {
      const [dx, dy] = [x - cx, y - cy];
      const k = Math.min(
        wide / 2 / Math.max(Math.abs(dx), 1),
        (low - EDGE.top) / 2 / Math.max(Math.abs(dy), 1),
      );
      [px, py] = [cx + dx * k, cy + dy * k];
    }
    this.font(12.5, 600);
    const { day, settings } = this.bridge;
    const c = hit.kind === "contact" && hit.contact.level > 2 ? hit.contact : null;
    const sign =
      c?.sort === "raid"
        ? trackSign(
            { symbol: "plane", craft: raiders.planes[day.catalog.aircraft[c.row].name] },
            settings.signs,
            "hostile",
          )
        : c && (c.sort === "boat" || c.sort === "submarine")
          ? trackSign(
              { symbol: "ships", craft: raiders.ships[day.catalog.sent[c.row].name] },
              settings.signs,
              "hostile",
            )
          : null;
    const extra = sign ? (sign.frame || sign.width === 100 ? 21 : 36) : 0;
    const w = ctx.measureText(text).width + 16 + on * 9 + extra;
    const h = 22;
    const room = (at: number) => Math.min(Math.max(at, 8), innerWidth - w - 8);
    // Near by the tag keeps clear of the aircraft themselves.
    const lift =
      this.bridge.view.camera.distance < 50 && hit.kind === "contact" && hit.contact.sort === "raid"
        ? 74
        : 28;
    let box: Box = {
      x: room(inside ? px + 16 : px - w / 2),
      y: inside ? py - lift : py - (dyUp(y, cy) ? -10 : h + 10),
      w,
      h,
    };
    const { convoy } = this;
    const down = [0, 25, -25, 50, -50, 75].map((off) => box.y + off);
    if (convoy) down.push(convoy.y - h - 2, convoy.y + convoy.h + 2);
    for (let y = EDGE.top; y + h < low; y += 25) down.push(y);
    let placed = false;
    for (const y of down) {
      const b = { ...box, y };
      if (y >= 4 && y + h < low && this.free(b)) {
        placed = true;
        box = b;
        break;
      }
    }
    if (!placed && this.bridge.battle.individual) return;
    this.taken.push(box);
    ctx.globalAlpha = strong ? 1 : 0.6;
    if (inside) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, 7);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + 8, py - 8);
      ctx.lineTo(Math.max(box.x + 4, Math.min(px + 14, box.x + w)), box.y + h);
      ctx.stroke();
    } else {
      const a = Math.atan2(y - cy, x - cx);
      ctx.save();
      if (hit.kind === "fix" || hit.kind === "ship") {
        px = Math.max(box.x + 12, Math.min(box.x + w - 12, px));
        py = box.y - 9;
      }
      ctx.translate(px, py);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(0, -7);
      ctx.closePath();
      ctx.fillStyle = hit.kind === "fix" ? SEA_LOOK.turn : strong ? TAGS.bad : colour;
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, w, h, 4);
    ctx.fillStyle = colour;
    ctx.fill();
    const aimed = this.bridge.chosen.size > 0 && hit.kind === "contact" && hit.contact.sort === "raid";
    ctx.lineWidth = aimed ? 2 : 1;
    ctx.strokeStyle = aimed ? SEA_LOOK.turn : "rgb(255 244 220 / 0.35)";
    ctx.stroke();
    ctx.fillStyle = TAGS.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    if (sign) {
      ctx.save();
      ctx.translate(box.x + 5 + extra / 2, box.y + h / 2);
      const scale = (extra - 3) / sign.box.w;
      ctx.scale(scale, scale);
      ctx.translate(-128, -sign.box.y - sign.box.h / 2);
      ctx.strokeStyle = TAGS.ink;
      paintTrack(ctx, sign);
      ctx.restore();
    }
    ctx.fillText(text, box.x + 8 + extra, box.y + h / 2 + 0.5);
    // One dot for each squadron that flies against them.
    for (let i = 0; i < on; i++) {
      ctx.beginPath();
      ctx.arc(box.x + w - 9 - i * 9, box.y + h / 2, 3, 0, 7);
      ctx.fillStyle = SIDE_LINES[0];
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.spots.push({ hit, x: px, y: py, r: 13, box });
  }
  private round(x: number, y: number, r: number, sub: boolean) {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const [px, py] = this.put(x + Math.cos(a) * r, y + Math.sin(a) * r);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.fillStyle = sub ? "rgb(255 106 72 / 0.12)" : "rgb(111 180 234 / 0.1)";
    ctx.fill();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = sub ? SEA_LOOK.danger : SIDE_LINES[1];
    ctx.stroke();
    ctx.setLineDash([]);
  }
  private wedge(c: Contact, mx: number, my: number) {
    const { ctx } = this;
    const [dx, dy] = [c.x - mx, c.y - my];
    const far = Math.hypot(dx, dy) || 1;
    const half = Math.max(0.09, c.wide / far);
    const a = Math.atan2(dy, dx);
    const [x0, y0] = this.put(mx, my);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (const s of [-1, 1]) {
      const [px, py] = this.put(
        mx + Math.cos(a + half * s) * far * 1.2,
        my + Math.sin(a + half * s) * far * 1.2,
      );
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "rgb(111 180 234 / 0.13)";
    ctx.fill();
  }
  private flights() {
    const { ctx, bridge } = this;
    const { day, view, chosen } = bridge;
    for (const f of bridge.mine) {
      if (f.stand !== "air") continue;
      const [wx, wy, wz] = view.above(f, f.speed / 1000);
      const [x, y, on] = view.camera.screen(wx, wy, wz);
      if (!on || x < -40 || x > innerWidth + 40 || y < -40 || y > innerHeight + 40) continue;
      const picked = chosen.has(f.id);
      const text = day.catalog.squadrons[f.id].name;
      this.font(11.5, 650);
      const w = ctx.measureText(text).width + 12;
      let box = { x: x - w / 2, y: y + 14, w, h: 17 };
      const { convoy } = this;
      const over =
        convoy && x > convoy.x && x < convoy.x + convoy.w && y > convoy.y && y < convoy.y + convoy.h;
      if (convoy && !this.free(box)) {
        // Out to the nearer side of the convoy.
        const left = x < convoy.x + convoy.w / 2;
        box = { ...box, x: left ? convoy.x - w - 2 : convoy.x + convoy.w + 2, y: y - 8 };
      }
      if (picked) {
        ctx.beginPath();
        ctx.arc(x, y, 20, 0, 7);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = SEA_LOOK.turn;
        ctx.stroke();
      }
      if (
        !bridge.battle.carriers &&
        (box.y < 2 || box.x < 2 || box.x + w > innerWidth - 2 || box.y + box.h > this.low)
      )
        continue;
      if ((this.free(box) && !over) || picked) {
        this.taken.push(box);
        ctx.beginPath();
        ctx.roundRect(box.x, box.y, w, 17, 3);
        ctx.fillStyle = picked ? SEA_LOOK.turn : TAGS.ours;
        ctx.fill();
        ctx.fillStyle = picked ? "#1b1a15" : TAGS.ink;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, box.x + w / 2, box.y + 9);
      }
      if (bridge.battle.carriers) this.spots.push({ hit: { kind: "flight", id: f.id }, x, y, r: 20, box });
    }
    if (!chosen.size) return;
    for (const d of day.decks) {
      const [x, y] = this.put(d.x, d.y);
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, 7);
      ctx.lineWidth = 2;
      ctx.strokeStyle = d.shut ? TAGS.bad : SEA_LOOK.turn;
      ctx.stroke();
      this.spots.push({ hit: { kind: "deck" }, x, y, r: 18 });
    }
  }
  private mini = new Map<number, { key: string; canvas: HTMLCanvasElement }>();
  private ships(far: number) {
    const { ctx, bridge } = this;
    const { day, view } = bridge;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const pointed = this.pointer ? view.under(...this.pointer) : -1;
    const asked = bridge.clock < bridge.asked.until ? bridge.asked.ship : -1;
    // Give the ship under the pointer first choice of space.
    const priority = (s: Ship) =>
      s.id === pointed ? 3 : s.id === asked ? 2 : s.fire > 0 || s.flood > 0 || s.fate === "behind" ? 1 : 0;
    for (const s of day.ships.toSorted((a, b) => priority(b) - priority(a))) {
      if (s.fate === "sunk" || s.fate === "left") continue;
      const show = priority(s) > 0;
      if (!show && far > NAMES) continue;
      const [sx, sz] = view.spot(s);
      const [x, y, on] = view.camera.screen(sx, 0, sz);
      if (!on || x < 0 || x > innerWidth || y < 0 || y > innerHeight) continue;
      const name = day.catalog.ships[s.id].name;

      this.font(11, 480);
      const w = show ? 34 : ctx.measureText(name).width;
      const b = { x: x - w / 2, y: y + 13, w, h: show ? 34 : 13 };
      const blocked = () =>
        b.x < 0 ||
        b.y < 0 ||
        b.x + w > innerWidth ||
        b.y + b.h > innerHeight ||
        this.taken.some(
          (o) => o !== this.convoy && b.x < o.x + o.w && o.x < b.x + w && b.y < o.y + o.h && o.y < b.y + b.h,
        );
      if (blocked()) {
        if (!show) continue;
        b.y = y - 47;
        if (blocked()) {
          b.y = y - 17;
          b.x = x + 18;
          if (blocked()) b.x = x - 52;
          if (blocked()) continue;
        }
      }
      this.taken.push(b);
      if (!show) {
        this.halo(name, x, b.y, "#fff4dc", 2.5);
        continue;
      }
      const { face } = shipCounter(bridge, s);
      const key = Object.values(face).join();
      let cached = this.mini.get(s.id);
      if (cached?.key !== key) {
        const canvas = cached?.canvas ?? document.createElement("canvas");
        canvas.width = canvas.height = 68;
        const pen = canvas.getContext("2d")!;
        pen.scale(68 / PIXELS, 68 / PIXELS);
        draw(pen, face);
        cached = { key, canvas };
        this.mini.set(s.id, cached);
      }
      ctx.drawImage(cached.canvas, b.x, b.y, w, b.h);
      if (bridge.battle.individual) this.spots.push({ hit: { kind: "ship", id: s.id }, x, y, r: 8, box: b });
    }
  }
  /** Where the smoke would lie. */
  private wall([x, y]: [number, number]) {
    const { ctx, bridge } = this;
    const g = bridge.day.lead;
    const at = bridge.view.camera.ground(x, y);
    if (!at) return;
    const [dx, dy] = [at.x / KM - g.mx, at.z / KM - g.my];
    const far = Math.hypot(dx, dy) || 1;
    const [wx, wy] = [dx / far, dy / far];
    const out = bridge.day.catalog.ring * 0.8;
    ctx.beginPath();
    for (const s of [-3, 3]) {
      const [px, py] = this.put(g.mx + wx * out - wy * s, g.my + wy * out + wx * s);
      if (s < 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineWidth = 12;
    ctx.strokeStyle = "rgb(225 225 220 / 0.55)";
    ctx.stroke();
  }
  /** What the pencil draws now, and the lines from picked squadrons to the pointer. */
  private drawn() {
    const { ctx, bridge, pointer } = this;
    const { pencil, chosen, day, view } = bridge;
    ctx.lineCap = ctx.lineJoin = "round";
    if (pencil?.kind === "course" && pencil.points.length) {
      const g = day.lead;
      const way = curve([
        [g.x, g.y],
        ...pencil.points.filter((_, i) => i % 3 === 0 || i === pencil.points.length - 1),
      ]);
      ctx.beginPath();
      way.forEach(([x, y], i) => {
        const [px, py] = this.put(x, y);
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      });
      ctx.lineWidth = 4;
      ctx.strokeStyle = SEA_LOOK.turn;
      ctx.stroke();
    }
    if (bridge.smoking && pointer) this.wall(pointer);
    if (!chosen.size || !pointer) return;
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = SEA_LOOK.turn;
    for (const id of chosen) {
      const f = day.flights.find((o) => o.id === id);
      if (!f) continue;
      const deck = day.decks[f.deck];
      const [x, y] =
        f.stand === "air"
          ? view.camera.screen(...view.above(f, f.speed / 1000))
          : this.put(deck?.x ?? f.x, deck?.y ?? f.y);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(...pointer);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}
const near = (c: { x: number; y: number }, g: { mx: number; my: number }) =>
  Math.hypot(c.x - g.mx, c.y - g.my);
const dyUp = (y: number, middle: number) => y < middle;
