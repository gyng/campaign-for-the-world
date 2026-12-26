// The page of the open sea.
import { parse } from "smol-toml";
import narrowsSky from "../../../data/pedestal/weather.toml?raw";
import monsoon from "../../../data/forcez/weather.toml?raw";
import type { Forecast } from "./sky.ts";
import rules from "../../../data/pedestal/rules.toml?raw";
import forcez from "../../../data/forcez/rules.toml?raw";
import type { Harm } from "./damage.ts";
import { createRoot } from "react-dom/client";
import { loaded, loading, stuck } from "../ui/loading.ts";
import { limiter } from "../render/quality.ts";
import { Bridge } from "./bridge.ts";
import { Chart } from "./chart.ts";
import { battleIn } from "./link.ts";
import { Day } from "./day.ts";
import { Ear } from "./ear.ts";
import { Hands } from "./hands.ts";
import { Panel } from "./Panel.tsx";
import { SeaView } from "./view.ts";
import "../ui/ui.css";
import "./sea.css";

const find = (id: string) => document.getElementById(id) as HTMLElement;
/** Times a second that the panel is drawn again. The sea itself is drawn in every frame. */
const PANEL = 5;
/** The rules of each battle, in the order of the sim. */
const RULES = [rules, forcez];

async function main() {
  await loading(0.3, "Raising steam");
  const day = await Day.load(battleIn(location.search));
  day.begin(7);
  await loading(0.6, "Forming up");
  const view = new SeaView(
    find("map") as HTMLCanvasElement,
    day,
    parse([narrowsSky, monsoon][day.battle]) as Forecast,
  );
  const bridge = new Bridge(day, view, parse(RULES[day.battle]).harm as Harm);
  const glass = document.createElement("canvas");
  find("labels").append(glass);
  const chart = new Chart(glass, bridge);
  new Hands(find("map"), bridge, chart);
  const ear = new Ear(view);
  view.heard = ear.hear;
  bridge.sound = (name) => ear.play(name);
  day.onEvent = (e) => {
    bridge.hear(e);
    view.show(e);
    ear.happen(e, day);
  };
  for (const first of ["pointerdown", "keydown"]) addEventListener(first, () => ear.wake());
  createRoot(find("ui")).render(<Panel bridge={bridge} ear={ear} />);

  // The day waits while the player is somewhere else.
  let waiting = false;
  const away = () => {
    bridge.store();
    if (day.paused || day.hud.over) return;
    day.paused = waiting = true;
    bridge.touch();
  };
  const back = () => {
    if (waiting && !bridge.menu) day.paused = false;
    waiting = false;
    bridge.touch();
  };
  document.addEventListener("visibilitychange", () => (document.hidden ? away() : back()));
  addEventListener("pagehide", () => bridge.store());

  let [last, drawn] = [performance.now(), 0];
  const wanted = limiter();
  const pass = (dt: number) => {
    bridge.update(dt);
    view.idle = bridge.menu;
    view.frame(dt);
    chart.draw();
    ear.update(day, bridge.menu, dt);
  };
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (!wanted(now, 0)) return;
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
    last = now;
    pass(dt);
    if (now - drawn < 1000 / PANEL) return;
    drawn = now;
    bridge.touch();
  };
  requestAnimationFrame(frame);
  loaded();
  Object.assign(window, { sea: { day, view, bridge, chart, ear } });
}
main().catch((e: unknown) => {
  stuck("The sea did not load. It needs WebGL, and a connection to load the page.", e);
  throw e;
});
