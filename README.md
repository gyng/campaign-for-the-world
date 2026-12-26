# The Campaign for ~~North Africa~~ the World: Pasta la Vista Edition

> **Based on [*The Campaign for North Africa*](https://en.wikipedia.org/wiki/The_Campaign_for_North_Africa)**, the board game that Richard Berg designed and SPI published in 1979, famous for being too long to finish. This is an unofficial fan project, with no connection to SPI or to anybody who holds the rights.

A real-time strategy game about supply in the Second World War and after. It began in the North African desert, with the board game's units and ratings, and has since gone on to Malaya and Singapore, the Philippines, Burma, China, Crete, Italy, Holland, Normandy, the Rhine, Russia, Finland, Iwo Jima, Japan, Korea, Vietnam, Afghanistan, the Falklands, Grenada, the Gulf, the wheat belt of Western Australia, a Canada that was never invaded and a Fulda Gap that was never attacked. It is free and runs in the browser, and most campaigns take about half an hour.

**[Play it now](https://gyng.github.io/campaign-for-the-world/)** · [Changelog](https://gyng.github.io/campaign-for-the-world/changelog.html) · [More games](https://games.awoo.party/)

![Counters and staff arrows on the map near Tobruk](docs/battle.webp)

It is a beta, for a computer with a mouse and a reasonable graphics card.

## The game

Command either side on a table with NATO counters and miniature armies. Fuel, water, ammunition and food decide the war, and trucks have to bring them. The further you advance, the less arrives.

- **From the board game:** five campaigns in North Africa, from Operation Compass to El Alamein.
- The whole desert war in one go: all 111 weeks, in about five and a half hours. It saves itself.
- **Our own, not from the board game:** the fall of Singapore, Luzon and Bataan, the Falklands in 1982, the Gulf War in 1991, Normandy in 1944, Market Garden, Monte Cassino, the battle of Wuhan, the road to Moscow, Imphal and Kohima, and the Emu War of 1932. They use the same rules, with maps and units that we researched.
- **At sea, two prototypes:** The Narrows, the convoy to Malta in August 1942, and Force Z, the last voyage of Prince of Wales and Repulse. The sea is open, without hexes. Ships, aircraft and rain squalls move freely.
- Two that never happened: Operation Olympic, the landing on Kyushu that was planned for November 1945, and a war in the Fulda Gap in July 1985.
- Three skirmishes and a four-minute tutorial.
- Your staff run the dumps, ships and aircraft until you want to. Units can be handed to their commanders too.
- In the desert battles, on Crete and in Normandy, aircraft fly from real airfields, and you can pick their targets.
- Every fight shows its sums, and "Under the hood" has every number in the war.
- Any campaign set-up can be sent to a friend as a link.
- Two players with a link, no account needed. Both computers know the whole war, so play with people you trust.

![The battle plan: fronts, trenches and arrows](docs/layers.webp)

![Japanese tanks reach Kuala Lumpur between rubber estates and jungle](docs/jungle.webp)

## How to start

Choose **New campaign** and pick a side. Click a counter, then right-click where it should go. **Space** stops the clock, **F** shows supply, **T** hands over to a commander or your staff, **Z** goes through the map layers, and **?** lists every key.

## What comes from the board game

The box of 1979 spoke of about 1,500 hours for ten players, and its best known rule gives Italian battalions extra water to boil their pasta. We kept the pasta.

- **Taken from it:** the ratings and orders of battle in North Africa, and the idea that supply decides everything: fuel, water, ammunition, stores, trucks, breakdowns and morale.
- **Changed:** time runs on instead of going in turns, the staff do the paperwork, and the rules are our adaptation. The map and all the words are our own.
- **Added:** every campaign outside North Africa.

## The history

Between 1940 and 1942 the front went back and forth between Libya and Egypt, because each army was strongest near its own ports and weakest just after it had won. Read on: [Western Desert campaign](https://en.wikipedia.org/wiki/Western_Desert_campaign), [Siege of Tobruk](https://en.wikipedia.org/wiki/Siege_of_Tobruk).

## For AI players

AI models can play through the same fog and with the same orders as you. In Chrome, turn on `chrome://flags/#enable-webmcp-testing` to use the page's [WebMCP](https://developer.chrome.com/docs/ai/webmcp) tools. Without a screen, use the MCP server, which needs Node 24 and Rust:

    npm install && npm run core
    claude mcp add north-afrika -- node /path/to/campaign-for-the-world/tools/mcp.mjs

## About the build

Rust compiled to WebAssembly, TypeScript, React and three.js, with a small Cloudflare worker for two players. There are no accounts, adverts or tracking. [DEVELOPING.md](DEVELOPING.md) says how to run and change it.

Photographs and flags come from Wikimedia Commons and other public archives, named in the game under Credits. Voices and most sounds were made with ElevenLabs, some sounds and the lookout at sea with OpenAI. They imitate nobody. `art/sfx/manifest.json` says where each one comes from.

The code is free to use under the [MIT licence](LICENSE). Photographs, flags, fonts and recordings keep the terms of their own sources, and the licence gives no rights to the board game.

Found a bug? [Open an issue](https://github.com/gyng/campaign-for-the-world/issues).
