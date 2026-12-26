import { KNOWN } from "../data/people.ts";

const PHOTOS = Object.entries(KNOWN).map(([name, photo]) => ({ name, ...photo }));

export function Credits() {
  return (
    <div className="credits">
      <p>Loosely after The Campaign for North Africa, a board game by Richard Berg, SPI, 1979.</p>
      <h3>Photographs</h3>
      <p className="dim">Each was cropped, scaled and toned.</p>
      <ul>
        {PHOTOS.map((p) => (
          <li key={p.name}>
            <a href={p.source} target="_blank" rel="noreferrer">
              {p.name}
            </a>
            <small>
              {p.credit}. {p.licence}
            </small>
          </li>
        ))}
      </ul>
      <h3>Flags</h3>
      <p className="dim">
        Wikimedia Commons, public domain. The Axis and Philippine flags are drawn for this game.
      </p>
      <p className="dim">
        Voices and most sounds are AI-generated: made with ElevenLabs, some sounds and the lookout at sea with
        OpenAI.
      </p>
    </div>
  );
}
