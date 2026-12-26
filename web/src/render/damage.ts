import type { Face } from "./face.ts";
import { paintTrack, type trackSign } from "./tracks.ts";

/** Keep the sea horizontal as the ship lists. */
export function damage(g: CanvasRenderingContext2D, track: ReturnType<typeof trackSign>, f: Face) {
  const { water = 0, fire = 0, sunk, limit = 0, trend } = f;
  const y = 162 - 128 * water;
  if (water) {
    g.save();
    g.fillStyle = sunk ? "#567787" : "#5fa9c9";
    g.fillRect(20, y, 216, 162 - y);
    g.fillStyle = "#193646";
    g.fillRect(20, y - 4, 216, 6);
    g.fillStyle = "#fffbe7";
    g.fillRect(20, y + 2, 216, 6);
    g.restore();
  }
  g.save();
  if (trend && !track.frame) {
    g.translate(5, 0);
    g.scale(0.81, 1);
  }
  g.translate(128, 104 + (sunk ? 7 : water * 15));
  g.rotate(sunk ? Math.PI + 0.26 : water * 0.17);
  if (sunk) g.scale(0.88, 0.72);
  else if (track.frame) g.scale(0.84, 0.84);
  g.translate(-128, -104);
  paintTrack(g, track);
  g.restore();
  if (fire) {
    g.save();
    g.translate(track.frame ? 74 : trend ? 95 : 103, 118 + water * 16);
    const scale = 0.48 + fire * 0.21;
    g.scale(scale, scale);
    const flame = new Path2D(
      "M0 0 Q-46 -4 -30 -55 L-17 -39 Q-22 -66 3 -86 Q1 -62 18 -45 L27 -60 Q48 -4 0 0Z",
    );
    g.strokeStyle = "#44190d";
    g.lineWidth = 7;
    g.stroke(flame);
    g.fillStyle = "#ea3911";
    g.fill(flame);
    g.fillStyle = "#ffec74";
    g.fill(new Path2D("M0 -2 Q-23 -5 -12 -33 L-6 -24 L3 -53 Q30 -9 0 -2"));
    g.restore();
  }
  if (water && !sunk) {
    g.save();
    g.translate(20, 162 - limit * 128);
    g.fillStyle = "#fff9dd";
    g.fillRect(0, -7, 42, 14);
    g.fillStyle = "#211b16";
    g.fillRect(0, -3, 40, 6);
    g.restore();
  }
  if (trend) {
    g.save();
    g.translate(212, Math.max(45, Math.min(136, y)));
    g.scale(1, trend);
    const arrow = new Path2D("M0 -30 L25 0 H9 V28 H-9 V0 H-25Z");
    g.lineWidth = 10;
    g.strokeStyle = "#fff9dd";
    g.stroke(arrow);
    g.fillStyle = "#161719";
    g.fill(arrow);
    g.restore();
  }
}
