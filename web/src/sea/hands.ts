// Fingers and mouse on the sea: move the map, draw a course, drag the shield, send squadrons.
import type { Bridge, Point } from "./bridge.ts";
import type { Chart, Hit } from "./chart.ts";
import { KM } from "./water.ts";

/** Pixels before a press becomes a drag. */
const [SLOP, FAT] = [5, 11];
/** How far from the ring the shield is pulled for the destroyers to stand as close together as they can. */
const TIGHT = 0.8;

export class Hands {
  private bridge: Bridge;
  private chart: Chart;
  private down = new Map<number, { x: number; y: number }>();
  private start: { x: number; y: number; hit: Hit; touch: boolean } | null = null;
  private moved = false;
  private pinch = 0;

  constructor(el: HTMLElement, bridge: Bridge, chart: Chart) {
    [this.bridge, this.chart] = [bridge, chart];
    el.addEventListener("pointerdown", (e) => this.press(e, el));
    el.addEventListener("pointermove", (e) => this.move(e, el));
    el.addEventListener("pointerup", (e) => this.lift(e));
    el.addEventListener("pointercancel", (e) => this.drop(e));
    el.addEventListener("pointerleave", () => (chart.pointer = null));
    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.zoom(Math.exp(e.deltaY * 0.0012), e.clientX, e.clientY);
      },
      { passive: false },
    );
    el.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      bridge.clear();
    });
    addEventListener("keydown", (e) => this.key(e));
  }
  private sea(x: number, y: number): Point | null {
    const p = this.bridge.view.camera.ground(x, y);
    return p ? [p.x / KM, p.z / KM] : null;
  }
  private zoom(by: number, x: number, y: number) {
    const { view } = this.bridge;
    this.bridge.follow = false;
    view.camera.zoom(by, view.camera.ground(x, y));
    this.bridge.touch();
  }
  private press(e: PointerEvent, el: HTMLElement) {
    if (this.bridge.menu || e.button > 0) return;
    el.setPointerCapture(e.pointerId);
    this.down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const touch = e.pointerType === "touch";
    if (this.down.size === 2) {
      // The second finger makes it a pinch, whatever the first one began.
      this.bridge.pencil = null;
      this.start = null;
      this.pinch = this.apart();
      return;
    }
    this.moved = false;
    this.start = { x: e.clientX, y: e.clientY, hit: this.chart.at(e.clientX, e.clientY, touch), touch };
  }
  private apart() {
    const [a, b] = [...this.down.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  private move(e: PointerEvent, el: HTMLElement) {
    const { bridge, chart, start } = this;
    const was = this.down.get(e.pointerId);
    if (e.pointerType !== "touch") {
      chart.pointer = [e.clientX, e.clientY];
      const hit = was ? null : chart.at(e.clientX, e.clientY, false);
      const cursor = hit
        ? hit.kind === "course" || hit.kind === "screen"
          ? "grab"
          : "pointer"
        : bridge.chosen.size || bridge.smoking
          ? "crosshair"
          : "";
      if (el.style.cursor !== cursor) el.style.cursor = cursor;
    }
    if (!was) return;
    this.down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.down.size === 2) {
      const [a, b] = [...this.down.values()];
      const now = this.apart();
      this.zoom(this.pinch / Math.max(now, 1), (a.x + b.x) / 2, (a.y + b.y) / 2);
      this.pinch = now;
      return;
    }
    if (!start) return;
    if (!this.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < (start.touch ? FAT : SLOP))
      return;
    this.moved = true;
    const at = this.sea(e.clientX, e.clientY);
    if (!at) return;
    const { hit } = start;
    if (hit?.kind === "course") {
      if (bridge.pencil?.kind !== "course") bridge.pencil = { kind: "course", points: [] };
      const { points } = bridge.pencil;
      const last = points[points.length - 1];
      if (!last || Math.hypot(at[0] - last[0], at[1] - last[1]) > (bridge.view.pixel * 5) / KM)
        points.push(at);
    } else if (hit?.kind === "screen") {
      const g = bridge.day.lead;
      const [dx, dy] = [at[0] - g.mx, at[1] - g.my];
      const far = Math.hypot(dx, dy) || 1;
      // Back over the ships means all round.
      const tight = far < bridge.day.catalog.ring * 0.55 ? 0 : TIGHT;
      bridge.pencil = { kind: "screen", way: [dx / far, dy / far], tight };
    } else if (hit?.kind === "flight") {
      // From a squadron straight to where it is to go.
      if (!bridge.chosen.has(hit.id)) bridge.pick(hit.id);
      chart.pointer = [e.clientX, e.clientY];
    } else {
      const from = this.sea(was.x, was.y);
      if (!from) return;
      bridge.follow = false;
      const { camera } = bridge.view;
      camera.pan((from[0] - at[0]) * KM, (from[1] - at[1]) * KM);
      camera.target.x += (from[0] - at[0]) * KM;
      camera.target.z += (from[1] - at[1]) * KM;
      // The camera has moved, so the same point is under the finger again.
      camera.update(0);
    }
  }
  private lift(e: PointerEvent) {
    const { bridge, chart, start } = this;
    this.down.delete(e.pointerId);
    this.start = null;
    if (!start) return;
    const { pencil } = bridge;
    bridge.pencil = null;
    if (pencil?.kind === "course") return bridge.course(pencil.points);
    if (pencil?.kind === "screen") return bridge.screen(pencil.way, pencil.tight);
    if (this.moved && start.hit?.kind !== "flight") return bridge.touch();
    const hit = this.moved ? chart.at(e.clientX, e.clientY, start.touch) : start.hit;
    if (start.touch) chart.pointer = null;
    this.tap(hit, this.sea(e.clientX, e.clientY), e.clientX, e.clientY);
  }
  private drop(e: PointerEvent) {
    this.down.delete(e.pointerId);
    this.start = null;
    this.bridge.pencil = null;
  }
  private tap(hit: Hit, at: Point | null, x: number, y: number) {
    const { bridge } = this;
    if (hit?.kind === "fix") return bridge.fix();
    if (hit?.kind === "ship") return bridge.showShip(hit.id);
    if (bridge.smoking) return void (at && bridge.smoke(at));
    if (hit?.kind === "flight") return bridge.pick(hit.id);
    if (!bridge.chosen.size) {
      if (!hit) bridge.ask(x, y);
      // Without anybody to send, a look at it.
      if (hit?.kind === "contact") {
        bridge.follow = false;
        bridge.view.camera.goTo(hit.contact.x * KM, hit.contact.y * KM);
        bridge.touch();
      }
      return;
    }
    if (hit?.kind === "contact") bridge.against(hit.contact);
    else if (hit?.kind === "deck") bridge.land();
    else if (at) bridge.to(at);
  }
  private key(e: KeyboardEvent) {
    const { bridge } = this;
    if (bridge.menu || bridge.day.hud.over || e.ctrlKey || e.metaKey || e.altKey) return;
    const keys: Record<string, () => void> = {
      " ": () => bridge.pause(),
      q: () => bridge.turn(-45),
      e: () => bridge.turn(45),
      t: () => (bridge.battle.individual ? bridge.steer() : bridge.comb()),
      b: () => bridge.call(),
      a: () => !bridge.chosen.size && !bridge.smoking && !e.repeat && bridge.answer(true),
      d: () => !bridge.chosen.size && !bridge.smoking && !e.repeat && bridge.answer(false),
      s: () => bridge.screen([bridge.day.lead.fx, bridge.day.lead.fy], 0),
      r: () => bridge.resumeCourse(),
      f: () => bridge.chase(),
      h: () => bridge.hunt(),
      g: () => bridge.star(),
      v: () =>
        bridge.battle.night && bridge.day.hud.gloom > 0 && bridge.day.hud.pots > 0 && bridge.aimSmoke(),
      c: () => {
        bridge.above = !bridge.above;
        bridge.touch();
      },
      Escape: () => bridge.clear(),
      "+": () => this.zoom(0.8, innerWidth / 2, innerHeight / 2),
      "=": () => this.zoom(0.8, innerWidth / 2, innerHeight / 2),
      "-": () => this.zoom(1.25, innerWidth / 2, innerHeight / 2),
    };
    const squadron = bridge.battle.carriers && bridge.mine[Number(e.key) - 1];
    const ship = bridge.battle.individual && bridge.day.ships[Number(e.key) - 1];
    const act = ship
      ? () => bridge.showShip(ship.id)
      : squadron
        ? () => bridge.pick(squadron.id)
        : keys[e.key.length > 1 ? e.key : e.key.toLowerCase()];
    if (!act) return;
    e.preventDefault();
    act();
  }
}
