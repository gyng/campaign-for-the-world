# Working on the game

What the game is: [README.md](README.md).

## Run it

You need Node 24, Rust with the `wasm32-unknown-unknown` target, and Chrome for the browser test.

    npm install
    npm run dev      # http://127.0.0.1:4280
    npm run quick    # everything that needs no browser, at once: rules, page, rooms, AI tools, types, lint
    npm test         # that, then the browser: the controls, every campaign drawn, two players, frame times
    npm run build    # to dist/
    npm run sweep -- 24   # 24 wars, computer against computer

## Quick changes

- Edit the files in `data/` while the game runs. The new numbers are in the war you are playing in under a second.
- Edit `crates/sim`. It rebuilds and swaps in the same way, by playing your orders again from the start.
- `node tools/shots.mjs [name…]` takes pictures of the whole game into `.shots/`. `node tools/frozen.mjs` serves a built copy that no edit reloads, and `node tools/frames.mjs` measures frame times on one.
- `npm run sweep -- 24 supply.lift=12` tries a rule over many wars.
- `cna quarters 48 scenario=cassino` counts the rounds fought for each quarter of a town, how often it fell, and whether it was cut off first.
- `cna pace 96 scenario=singapore` tells on which day each town falls over many wars, and how lively each week is. Compare it with the real dates.
- `GENERAL=1:5 npm run sweep -- 24` gives side 1 another sort of general: its temper (steady, bold, careful) plus four times its skill (easy, normal, hard).

## The dev menu

The key below Esc opens it, in every build. `web/src/ui/dev/commands.ts` has the commands, and the buttons call the same ones. Commands that change the war are orders, `Cheat` in `crates/sim/src/cheat.rs`: they go into the save, and in a war of two players through the room to both pages, which both say so in the chat. `start <campaign> <side> <seed>` begins the same war each time, `info` shows the digest, and `copy` puts the seed and every order on the clipboard for a bug report.

## Tests

Put a check in the first of these that can hold it. Each one is slower than the one before.

- `cargo test` has the rules, in `crates/sim/tests/war`. `cargo test supply::` runs those on one subject, `cargo test drop` those with "drop" in the name. `every_campaign_plays_to_its_end` plays each campaign once and looks at everything on the way: something that must hold in every war goes there, not in one more war of its own.
- `node --test "tools/tests/*.test.mjs"` has the page and the rooms without a browser: the real `Session`, `Duel` and worker with the sim built for the page. `tools/tests/rooms.mjs` has a clock, sockets and storage that are made up, so minutes over a bad line take no time. Build the sim first with `node tools/core.mjs watch`.
- `node tools/smoke.mjs` has what only a browser can get wrong. Name parts to run fewer: `node tools/smoke.mjs opening`. The parts share one browser, each on a page of its own. `opening` and `ending` open the page with `?plain`, where nothing is drawn. `looks` and `drawn` draw everything and fail when a shader does.
- `node tools/duel.mjs` plays two pages against each other through a real room server, and starts what it needs.

Nothing waits for a fixed time. `cna.pass(0.05)` in the page lets a twentieth of a second go by at once, and `soon` in `smoke.mjs` waits until something is so. A second copy of the code can run its own server on another port: `CNA_URL=http://127.0.0.1:4281/ npm run dev`.

## Sounds

`node --test tools/tests/sounds.test.mjs` names every event, gun and aircraft without a sound, and every file that is missing or not used. An event that is only news gets its reason in that test. It cannot see what moves on the map without an event, such as a train: look for that in the game with the sound on.

To add one:

1. Try what is there first. In `web/src/data/sound.ts`, `at(0.8, cue("tank", -7, 5))` is a bigger gun from the same takes. The second number is the loudness in decibels, and all files are packed equally loud.
2. If that does not do, put it together. Give it a `make` in `art/sfx/cues.json`: parts of other takes and noise, laid over each other as `tools/foley.mjs` explains. It costs nothing. The takes in `art/sfx/raw` are not in git, so copy them from another working copy.
3. Only then buy it: a cue with a `text`, then `node tools/sfx.mjs render CUE` with `ELEVENLABS_API_KEY` set. It stops when 20,000 credits are left. A `wish` is the text for a sound that is put together now and would be better bought.
4. `node tools/sfx.mjs pack CUE` makes the file in `web/public/sfx` and says how long and how loud it is. Listen to it, and to a loop at least three times round.
5. `node tools/soundmanifest.mjs` writes down where each sound comes from in `art/sfx/manifest.json`: maker, tool, prompt or words, voice, edits, day and checksum. A test fails while a sound is missing there or has changed. A take made with another tool gets its facts in `art/sfx/outside.json` first.
6. Say when it plays:
   - an event: a row in `MAP` or `BANG`,
   - the gun of a model: `GUNS` in `web/src/data/heard.ts`, the engine of an aircraft: `ENGINES`, and of a tank or lorry: `DRIVES`. A heavy bomber that comes in numbers gets a row in `STREAMS`. Which models an army has is in `forces.toml` of its country, so no code names a campaign,
   - animals that run and feed: `BEASTS`, by the name of their `man`,
   - houses that come down and bridges that are blown up: `audio/wreckage.ts` finds them, and `RUINS` has the cues,
   - a church bell on quiet days: `bell: true` in the row of the country in `LAND`,
   - something that makes a noise all the time: a row in `BEDS`, its name in `MOVING` in `web/src/audio/sound.ts`, and where it is, from `noises` in `render/world.ts`,
   - something that only the picture knows of, like a bomb from an aircraft: `ALOFT`, told through `heard`.

`Sound` fades each one with distance and lets only a few play at once.

## Effects

The page draws the state of the war, not its events. What an event looks like is a row in `BLOWS` of `web/src/render/aftermath.ts`. `node --test tools/tests/effects.test.mjs` names every event that has no row there and no reason in the test. Time in that file runs with the war, so use `later` and `burn` and not `setTimeout`. Bridges and houses that come down have no event: `audio/wreckage.ts` finds them for the picture and for the sound.

## Two players

- `worker/index.ts` is the room server, a Cloudflare Durable Object for each room. `web/src/net` is the page's half.
- Each page runs the whole war. The room owns the clock: ten times a second it puts the orders it has into a turn and sends that to both. The same orders in the same turns give the same war.
- `net/lockstep.ts` keeps a few turns in hand. How many follows from how unevenly they come, and the war runs a little faster or slower to get there.
- Own orders show at once and take effect when their turn comes, usually after 100 to 300 ms.
- Pages send a digest of the war once a second. If two differ, both play the orders again from the start.
- Somebody who drops out gets every order since, and catches up. The clock waits for them.
- A page knows the whole war, so somebody who changes their page can see through the fog. Play with people you trust.
- [SECURITY.md](SECURITY.md) has the limits of the rooms, what they keep, and what to do when something goes wrong. Change it together with the numbers in `worker/index.ts` and `wrangler.jsonc`.
- `node tools/duel.mjs` plays two real browsers against each other through a local room. In development, run `npx wrangler dev --port 8787 --var ORIGINS:http://127.0.0.1:4280` beside the dev server. If it crashes when a room opens ("overflowed its stack"), its saved rooms are damaged: add `--persist-to` with an empty folder.

## AI players

- `web/src/agent/tools.ts` has the tools, over a `Session`. They answer in short text. A mistake says what to do instead.
- `web/src/agent/webmcp.ts` offers them to the browser. `tools/mcp.mjs` serves them over stdio, and adds `notes`, `save`, a `play` prompt, and a few facts (`state`) for programs in the `_meta` of every answer. They are not structured content, because some clients then drop the text. Node runs the TypeScript as it is.
- `node tools/agent.mjs` plays a few days through the server and checks the answers.
- Time moves only with `advance` in the server. In the page the clock runs as well, unless it is paused.

## Release

`npm run pictures` retakes the pictures in `docs/` from a fixed war. Look at them and commit them with every new version: `npm run release` stops when they show an older one.

`npm run release` builds `dist/` with its changelog page, `meta.json` and preview. Pushing to `main` publishes it to GitHub Pages. `npm run deploy` publishes the copy on games.awoo.party and the rooms with it. Do both, because two players need the same rules.

## Where things are

- `data/` holds every number. `rules.toml`, `text.toml` and `rulesets.toml` are for all wars. Each folder is a theatre: a country with its own map, units and campaigns. Its files can change any common number by naming the same table.
- `[event.CAMPAIGN.KEY]` in a campaign says what happens when something else has: `when` are conditions that must all hold, `does` is what comes of them, and `tell` is the news. The words are listed at `[event]` in `data/rules.toml`, and `event.rs` reads them. Units keep their own timetables (`stage`, `leaves`, `rearm`, `posts`). A campaign's `results` take the same conditions beside its towns: `down 2 medina hammurabi` is true when two of these units are lost, broken, shut in or below half strength.
- `helis` under `[scenario]` gives a side helicopters, and `heli.rs` flies them with the numbers of `[heli]`: goods to dumps that lack something, or one unit at a time by the order `Fly`. A side has none unless a campaign gives it some.
- `data/<country>/page/` holds what the page says and shows of a country, and the sim never reads it: `people.toml` (who led what, and who took over when), `photos.toml`, `streets.toml`, `history.toml`, `plans.toml`, `links.toml` (Wikipedia), `doubts.toml` (where the game differs from the record), `kit.toml` (guns and cars), `paper.toml` (its newspapers), `forces.toml` (which 3D models stand for the lorries, guns, tanks, men, aircraft and ships of each army) and `look.toml` (soils, plants, paints, and which side is blue). Only `forces.toml` has to be there, and a test looks for gaps in it. `node tools/pages.mjs` turns them into `web/src/data/made/`, where the type checker reads them, and Vite does so by itself when one is saved. Do not edit `made/`.
- `data/page/voices.toml` has the words of the advice in several manners of talking, and `[voice]` in `people.toml` says which one a commander has and after what source. Whoever leads a side needs a line there: a test asks for it. Where no source tells how somebody spoke, it is `staff`.
- `crates/sim/src/data/mod.rs` lists the theatres. New ones go last, because a save knows a campaign by its place. A campaign of the kind `draft` shows in no menu.
- `[scenario]` in `rules.toml` has what only a war of many months needs: units that are sent away, new tanks, lost divisions that are formed again, and a computer that stops to build up. It is all off unless a campaign turns it on, as `africa/full.toml` does. `cna front 8 scenario=full` shows how far east the front is as such a war goes on.
- A page is built for one theatre. `web/src/sim/travel.ts` loads the page again for a war in another one.
- `lines.rs` keeps the searches behind the supply lines and mends them, because a long war needs them tens of thousands of times. Its test compares them with new ones.
- `web/src/ui/link.ts` writes and reads the link to a set-up, `?campaign=singapore&side=commonwealth&skill=hard`. A new ruleset needs its key there.
- `crates/sim` is the war itself. The same seed and orders always give the same war, which is also how saves work. `command.rs` is all a player can do, `view.rs` is all a player can see, `catalog.rs` the names and numbers that never change, `staff.rs` does the drudge work, and `brain.rs` is the computer's general.
- `crates/wasm` is the thin layer for the browser, and `crates/cli` plays wars without one.
- `web/src/sim` talks to the sim, `render` draws the table, `ui` is React over it, `input` is mouse and keys, `audio` is sound.
- `crates/sim/src/open/` is the battle on the open sea, a second sim beside the one with hexes: `sail.rs` moves ships, `fly.rs` aircraft, `raid.rs` attacks, `know.rs` what each side sees, `staff.rs` the officers who act when nobody does. Its numbers are in `data/pedestal/`. The page for it is `web/src/sea/`; `ear.ts` plays its sounds and `talk.ts` decides who speaks. `cna sea 60` plays sixty days with several kinds of captain and prints how much got through. `mission.rs` is what only Force Z has (scouts, the signal, survivors) and `weather.rs` the squalls. The texts of each battle are in `web/src/data/battles.ts`, its weather in `data/*/weather.toml`.
- `look` in a theatre's `theatre.toml` picks a land in one of the `page/look.toml` files: soils, fields, woods, houses and seasons. `render/land/rivers.ts` turns rows of river hexes into water with bridges, and `render/plants.ts` plants the trees. Their shapes are in `render/land/flora.ts`: tufts of leaves, cut from the picture that `leaves.ts` draws, over a dark heart. `blow()` in `land/stand.ts` sways whatever has leaves; shadows keep still on purpose. `render/quality.ts` holds the levels of quality, and guesses one from the name of the graphics card; each patch is in random order, so a stand draws fewer by lowering its count.
- `[heights]` in a country's `map.toml` has a letter for each hex, from the ground up, and `render/bake.ts` builds the hills from them. Without it the page makes hills from the terrain. They are only drawn: the rules go by the terrain.
- `bare = true` for a town is a height with no houses. `days` in a campaign's `[scenario]` row changes how long its stages are. `ruin 0.9 centre` in an event lays a town in ruins.
- A `Landmark` in `render/land/monuments.ts` with `ruin` changes to that model when half of its houses are down. `snowline` in `look.toml` is the height of the snow in January; it rises until May.
- `web/src/data` has the words, the colours, the sound cues and the changelog.
- `node tools/wiki.mjs` asks Wikipedia whether the articles in `links.toml`, `history.toml` and `kit.toml` are all still there.
- `art/sfx/cues.json` says how each sound was made. See [Sounds](#sounds).

## Rules for the code

- No clock, no `Math.random` and no hash-map order in `crates/sim`.
- The page never changes the war except by a command.
- Colours on the map live in `web/src/data/look.ts`, those of the panels in `web/src/ui/tokens.css`.
- What one country has that others do not: its towns in `web/src/data/towns.ts`, and the rest in `web/src/data/quirks.ts`.
- Words the player reads live in `web/src/data`.
