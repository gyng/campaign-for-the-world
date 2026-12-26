// Newest first. The first one's version is the one in the menu. `tools/release.mjs` makes the public page from this,
// in the form that games.awoo.party asks for: a title, a summary, and entries by kind.
export const KINDS = ["New", "Fixed", "Balance", "Art", "Faster", "Under the hood", "Docs"] as const;
export type Kind = (typeof KINDS)[number];
export type Change = {
  version: string;
  date: string;
  title: string;
  summary: string;
  kinds: Partial<Record<Kind, string[]>>;
  /** A picture in `docs/`, for the public page. */
  picture?: { file: string; alt: string };
};

export const CHANGES: Change[] = [
  {
    version: "0.76.0",
    date: "2026-12-27",
    title: "Force Z, and a real sea",
    summary: "Bring Prince of Wales and Repulse home, through waves, rain and cloud.",
    kinds: {
      New: [
        "Force Z, 9 and 10 December 1941, under At sea in the list of wars. It is a prototype, about 25 minutes long.",
        "Turn back or go on, look at Kuantan or sail past, break radio silence or not, and turn each of the two big ships on her own.",
        "Survivors can be picked up. The result counts the ships and men who came home, beside what happened in 1941.",
        "Rain squalls count in Force Z: scouts lose you there, bombers cannot aim, and your own fighters see less too.",
        "At sea there is now the same To do list and the same small map as on land.",
        "Counters at sea show fire, water, a list and who is winning, and have period signs or NATO signs as on land.",
      ],
      Art: [
        "The sea has swell, whitecaps and spray. Ships move with the waves and leave wakes that break up.",
        "Clouds have body and throw shadows. The sun and the moon glint on the water.",
        "The weather changes by the hour, as it did on those days.",
      ],
      Fixed: ["Attacking aircraft at sea no longer lie on top of each other."],
    },
  },
  {
    version: "0.75.1",
    date: "2026-12-27",
    title: "One look for land, sea and air",
    summary: "The Narrows now has the same corners, icons and counters as the war on land.",
    kinds: {
      Art: [
        "At sea, squadrons and ships are counters along the bottom, as units are on land. They show damage and who falls behind.",
        "The date is in the middle, the convoy in the left corner, and plain icons on the right. The bar at the top is gone.",
      ],
      New: ["A click on a ship's counter goes to the ship."],
    },
  },
  {
    version: "0.75.0",
    date: "2026-12-27",
    title: "The Narrows: a prototype at sea",
    summary:
      "Bring a convoy to Malta on an open sea without hexes, with aircraft that really fly their fights.",
    kinds: {
      New: [
        "The Narrows, 12 and 13 August 1942, under At sea in the list of wars. It is a prototype: one battle, one side, about half an hour.",
        "Ships and aircraft move freely. Turn the convoy, place the destroyers, send fighters at a raid, and decide what happens to a ship that falls behind.",
        "Fighters attack in passes, with trails and tracer. After dark there are torpedo boats, star shell and smoke.",
        "A lookout and fighter pilots speak up at sea, and only say what is true.",
        "Korean, Finnish, French, Arab, Argentine and North Vietnamese units have a voice. A second man is on the radio of six more armies.",
        "Bombed ports, airfields, bridges and railways burn. Lost convoys, ships, helicopters and parked aircraft can be seen going down.",
      ],
      Fixed: ["Somebody who watches both sides sees the helicopters of both."],
      "Under the hood": ["A list says where each of the thousand sounds comes from."],
    },
  },
  {
    version: "0.74.3",
    date: "2026-12-26",
    title: "Aircraft, counted right",
    summary: "The air panel no longer shows more aircraft than there should be.",
    kinds: {
      Fixed: [
        'When aircraft are posted to another front, the air panel no longer says "404 of 400".',
        "The buttons under the result of a war stay in sight on small screens.",
      ],
    },
  },
  {
    version: "0.74.2",
    date: "2026-12-26",
    title: "Aircraft off the road",
    summary: "Parked aircraft stand past the last houses, on level ground.",
    kinds: {
      Fixed: ["Parked aircraft no longer stand on roads or between houses."],
      "Under the hood": [
        "What is special about the towns of each country is now in one table, web/src/data/towns.ts, and other exceptions are in quirks.ts. All maps look as before.",
      ],
    },
  },
  {
    version: "0.74.1",
    date: "2026-12-26",
    title: "Airfields on telephones",
    summary: "Picking a target for the bombers works on a small screen.",
    kinds: {
      Fixed: [
        "While you pick a target on a small screen, the air panel makes way for the map.",
        "On a telephone held sideways, news no longer lies over the to-do list.",
      ],
    },
  },
  {
    version: "0.74",
    date: "2026-12-26",
    title: "Airfields",
    summary:
      "Fighters and bombers fly from real airfields, are lost and replaced, and go for the targets you pick.",
    kinds: {
      New: [
        "In the desert battles, on Crete and in Normandy, aircraft are based on real airfields and only fly so far. Take a field and you take its reach.",
        "Fighters and bombers are lost and replaced. The air panel counts yours, and roughly the enemy's.",
        "Pick a target: send your bombers for a unit, a road, a port, an airfield or a town, up to three at once. The staff do all of it if you leave it to them.",
        "Map layer: who has the sky.",
      ],
      Balance: [
        "The Race for Tobruk, Compass, Crusader and Alamein now recommend our standard rules, which have the airfields. By the book plays as before, and you can still pick it.",
      ],
      Art: [
        "Aircraft take off from their own field and stand parked beside it, and one that is hit in a dogfight comes down.",
      ],
    },
  },
  {
    version: "0.73",
    date: "2026-12-26",
    title: "Afghanistan, 1979 to 1989",
    summary: "Nine years of war for a country, in which every district takes a side.",
    kinds: {
      New: [
        "Campaign: Afghanistan, 1979 to 1989. Lead the Soviet and government forces, or the resistance. Towns are only half of it: every district leans to one side, and Moscow loses patience. Harm to civilians costs whoever does it.",
        "With native unit names, pointing at a name shows the English one at once. Whoever plays in that language sees no English.",
      ],
      Fixed: [
        "Who holds what: ground has the colour of its owner's counters in every campaign, and its size is right on every map.",
        "News of guerrillas names the right band.",
        "The Korean flags and others that changed with the years are right on units, too.",
      ],
    },
  },
  {
    version: "0.72",
    date: "2026-12-26",
    title: "Units by their own names",
    summary: "Units can go by the names that their own armies used, in their own language.",
    kinds: {
      New: [
        "Settings, Unit names, Native: 步兵第二百十四聯隊, 21. Panzer-Division, Jalkaväkirykmentti 64. The English name stands under it on the card, and shows elsewhere when you point at it. More than 600 names in 15 languages.",
      ],
      Fixed: [
        "German papers write the names of divisions as the army did.",
        "Long names of units no longer run out of the brief before a fight, or push the advice into the list below it.",
        "The Chinese 4th Army no longer links to an article about the Soviet one.",
      ],
    },
  },
  {
    version: "0.71",
    date: "2026-12-26",
    title: "Across the Rhine, 1945",
    summary:
      "The last campaign in the west, from the Reichswald to the Elbe. The map is easier to read, and units that have dug in show it.",
    kinds: {
      New: [
        "Across the Rhine, February to May 1945. Clear the west bank, find a way over the river, shut in the Ruhr and reach the Elbe, or hold them for as long as you can. The bridge at Remagen may stand or fall.",
        "A unit that has dug in has sandbags round its counter: one row after a stage of standing still, two after three. You see it on the enemy too, while you can see them.",
        "Towns with forts have a small sign beside their name.",
        "Commanders give advice in their own manner, with their name above it: Wavell in few words, Slim drily, Zhukov bluntly. The words are ours, and an (i) names the source. Where no source says how somebody spoke, the words stay plain.",
      ],
      Art: [
        "The Comet, the Jagdpanther and the Me 262, Cologne Cathedral, the Ludendorff Bridge, and a spring that comes while you fight.",
      ],
      Fixed: [
        "Names on the map no longer run over its border, and no town's name covers another's.",
        "Names of regions and hills are fainter, so that the towns stand out.",
        "From far off, or in a crowd, a blown bridge is a small sign and not a box of text.",
      ],
    },
  },
  {
    version: "0.70",
    date: "2026-12-26",
    title: "Iwo Jima 1945",
    summary:
      "Three divisions of Marines against a garrison that lives underground, and moves through tunnels that the other side cannot see.",
    kinds: {
      New: [
        "Iwo Jima, February and March 1945. The Marines land on black ash to take a volcano, three airfields and the hills behind them, and have to keep three fifths of their strength. The garrison has to hold part of the north to the end, or make the island cost too much.",
        "Tunnels on Iwo Jima. Japanese foot units move unseen between linked strongpoints, as long as Japan holds every one on the way. Only Japan sees the links.",
      ],
      Art: [
        "Black beaches, bunkers, caves, bombed airstrips and steam. Amtracs, flame-throwing Shermans, spigot mortars and Marines.",
      ],
      Fixed: [
        "German, Russian and Japanese newspapers of the more serious campaigns gave the weather in English.",
      ],
    },
  },
  {
    version: "0.69",
    date: "2026-12-26",
    title: "Crete 1941 and Grenada 1983",
    summary:
      "Two islands taken from the air: parachutists who need an airfield before help can land, and a landing in 1983 that is judged by its speed and its losses.",
    kinds: {
      New: [
        "Crete, May 1941. German parachutists come down at Maleme, Chania, Rethymno and Heraklion, and need an airfield before their mountain troops can land. Creforce can hold the island, or cross the White Mountains and leave by sea. The men who get away count.",
        "Grenada, October 1983. American and Caribbean troops land at both ends of the island. They have to reach the students and the Governor-General in time, and lose few on the way. The other side has to delay them and hold the forts.",
      ],
      Art: [
        "Ju 52s and parachutes, Bofors guns, motorcycles with sidecars, white villages and olive groves for Crete.",
        "Sea Knights, A-7s, C-130s, red roofs and the forts of St George's for Grenada.",
      ],
      Fixed: [
        "On Luzon the computer kept too much of the Japanese army on guard, and a garrison that did nothing always won.",
        "The suggestion at the top left names no more than three units, and no longer runs into the lists below it.",
      ],
      Balance: ["The Japanese win somewhat more often on Luzon."],
    },
  },
  {
    version: "0.68",
    date: "2026-12-26",
    title: "A calmer new game page, and a handicap",
    summary:
      "The new game page shows the two sides, the difficulty and Start. All else is behind one line. One side can have a handicap in its favour.",
    kinds: {
      New: [
        "Handicap: the side that has it loses less in fights and recovers faster. It works against the computer and between two players, and goes into links and saves.",
      ],
      Art: [
        "The new game page is laid out again: a card for each side with its goal and its countries, one row for the difficulty, and a page of its own for the rules, the clock, the enemy general and the handicap.",
        "Where a campaign comes from is in the (i) beside its dates.",
        "The small book and (i) icons stand level with the text beside them.",
      ],
      Balance: ["Campaigns need no longer come out even. Where the real one was lopsided, it may lean."],
    },
  },
  {
    version: "0.67",
    date: "2026-12-26",
    title: "Commanders with more than one side to them",
    summary:
      "The commander of a side can be known for several things, and all units under that command have them. Officers can have traits of their own, for their unit alone.",
    kinds: {
      New: [
        "Commanders can have several traits. Yamashita keeps driving and is bold, Model improvises and gives no ground, Slim is methodical and looks after the men, Mutaguchi keeps driving and outruns supply.",
        "A unit's card shows the commander of the whole side with those traits, apart from what the unit and its own officer are known for.",
        "Kurt Chill in Holland is the first officer with a trait of his own.",
      ],
      Fixed: ["Montgomery and Model had each other's traits in Market Garden."],
    },
  },
  {
    version: "0.66",
    date: "2026-12-26",
    title: "Veterans, traits and recommended rules",
    summary:
      "Units learn in fights, and some units and commanders are known for something. Each campaign recommends the rules that it is best played by, and says why.",
    kinds: {
      New: [
        "Units gain morale in fights and when they take a place. New men thin that out. A unit's card says whether it is inexperienced, trained, seasoned or veteran.",
        "Traits for units: jungle training, mountain troops, and men who know street fighting.",
        "Traits for commanders, which hold for their whole side. Yamashita keeps driving, Percival is cautious, Slim is methodical, Model is quick to improvise.",
        "The new game page recommends rules for each campaign and says why: By the book for five that come from the board game, ours for all others. You can still pick any.",
        "By the book has neither experience nor traits.",
      ],
      Balance: [
        "All campaigns were measured again. Between two computers the first side wins between 35 and 57 in a hundred of our own.",
      ],
    },
  },
  {
    version: "0.65",
    date: "2026-12-26",
    title: "Monte Cassino, 1944",
    summary:
      "Four new battles on one map, from January to May 1944: the river crossings, the abbey, the ruined town, and the attack that broke the Gustav Line. In the third the town is fought for house by house.",
    kinds: {
      New: [
        "The first battle: cross the Garigliano and the Gari in flood, and climb to the abbey from the north through the snow.",
        "The second: four days for the station, the castle and a ridge of bare rock.",
        "The third: bombers lay Cassino in ruins, and New Zealanders and Indians go in against the paratroopers in its cellars. Nine days, in stages of half a day.",
        "The fourth: Poles, British, Indians, Canadians and French attack at once, and the way round the mountain may be shorter than the way up.",
        "The papers and the calendar tell what happened, also to the people who lived there.",
      ],
      Art: [
        "Hills after the real heights of the land, snow that melts towards May, the abbey and the castle whole and in ruins, rocket launchers, heavy bombers and Moroccan goumiers.",
      ],
      Balance: [
        "Between two computers the Allies win 54, 54, 53 and 49 in a hundred wars of the first, second, third and fourth battle by the standard rules.",
      ],
      "Under the hood": [
        "A country can bring the heights of its land, a campaign the length of its stages, and an event can lay a town in ruins. All other campaigns play as before.",
      ],
    },
  },
  {
    version: "0.64",
    date: "2026-12-26",
    title: "A new page for the campaigns",
    summary:
      "The list of campaigns has tabs by part of the world, and says of each what it is, who fought and where to read more. The map beside it shows the whole world. Marching men, horses, modern tanks and falling houses have sounds of their own.",
    kinds: {
      New: [
        "Campaigns are in five tabs: North Africa, Europe, Asia-Pacific, After 1945 and What if. Each has a line about it, the flags of both sides and a link to Wikipedia.",
        "Point at a campaign to see it on the map of the world, or click on the map to see what was fought there.",
        "In a city the general sends spare units round a quarter to cut it off.",
        "The New Fourth Army raids the Japanese rear in the Battle of Wuhan.",
        "Sounds for marching men, mules and horses, modern tanks, heavy bombers, houses that fall in, bridges that are blown up, and a church bell on quiet days in Normandy and Germany.",
        "Helicopters, jets and rockets have new recordings.",
      ],
      Fixed: [
        "Indian units fly the Union Jack, which was their official flag, in every campaign.",
        "The Emu War is on the map of the world.",
      ],
      Docs: [
        "The page About says what the game leaves out of these wars. The mark beside Nanking tells what happened there in December 1937.",
      ],
    },
  },
  {
    version: "0.63",
    date: "2026-12-26",
    title: "The Emu War, 1932",
    summary:
      "A new short campaign: Western Australia in November and December 1932, two Lewis guns, 10,000 rounds, and some 20,000 emus in the wheat. It takes about a quarter of an hour, and it is a good first war for a new player. Both sides can be played.",
    kinds: {
      New: [
        "Save half of the wheat round Campion and Walgoolan, or eat it. Farms are eaten field by field, and what still stands decides the result.",
        "A gun that lies still beside wheat or a dam opens fire by itself. Then the mob is off at fifty kilometres an hour, now and then in two halves, and the gun may jam.",
        "Emus live off the land, drink at dams, hold no ground and attack nobody. One mob after another leaves for good if it is shot at too often.",
        "The minister withdraws the guns after a week, as he did then, unless the first week goes better than it went. They are sent again a few days later.",
        "The Wheatbelt Mercury reports on the war. The emus have a paper too. It is about wheat.",
        "Sounds for helicopters, jets, rockets, missiles, automatic rifles, light cannon, trains and burning oil. A fight now sounds like the guns that are in it, and every aircraft like its own type.",
      ],
      Art: [
        "Emus that peck, look up and run, wheat that is eaten to stubble, farms with windmills and tanks, dams, and the rabbit-proof fence.",
      ],
      Balance: [
        "The computer's Australia wins 55 in a hundred of its wars against the computer's emus, by both sets of rules.",
      ],
      Fixed: ["The page of graphs leaves out what a war does not have, such as trucks."],
      "Under the hood": ["Rules for animals in mobs are off in all other campaigns, which play as before."],
    },
  },
  {
    version: "0.62",
    date: "2026-12-26",
    title: "Battle of Singapore, 1942",
    summary:
      "A new campaign on Singapore Island itself: ten days in February 1942, from the first boats over the strait to the edge of the town. A stage is six hours and a hex one kilometre.",
    kinds: {
      Fixed: [
        "A paper prints each piece of world news only once in a war.",
        "The American flag has fifty stars in Vietnam, Fulda and the Gulf.",
        "A long verdict no longer pushes the buttons off the page at the end of a war.",
      ],
      New: [
        "Take the food, the petrol and the water that a million people live on before your shells run out, or hold them for the Commonwealth.",
        "Infantry can cross the strait anywhere up to Punggol. Tanks and guns follow by raft once a beach is safe, or over the causeway after three days of repairs.",
        "The town has nine quarters that are fought for house by house, and its taps run dry when the reservoirs and the pumps are lost.",
        "Street fighting: attackers gain a foothold in a quarter round by round, tanks need infantry beside them, and shelled houses fall and then shelter the defender.",
        "Counters wear the signs of each army's own staff from the start, and NATO's boxes in wars after 1945 or where we know no signs. Settings has the others.",
        "The papers and the calendar tell what happened in that week, also to patients, prisoners and the people of the town.",
      ],
      Art: [
        "The oil tanks at the naval base, Kranji, Normanton and Pulau Bukum burn from about the days on which they did, and there is the Ford factory where the surrender was signed.",
      ],
      Balance: ["The computer's Japan wins a little under half of its wars, by both sets of rules."],
      "Under the hood": ["Events can dry up the wells of a town. All other campaigns play as before."],
    },
  },
  {
    version: "0.61",
    date: "2026-12-25",
    title: "The Fulda Gap, 1985",
    summary:
      "A new campaign of a war that never happened: two weeks in July 1985, from the border between the two German states to Frankfurt and the Rhine.",
    kinds: {
      New: [
        "Lead the Warsaw Pact down the two valleys to Frankfurt and Giessen, or hold them for NATO until its reserves have landed. A stage is half a day.",
        "Nobody in it has a name, and there are no nuclear or chemical weapons. The papers and the calendar tell what the summer of 1985 was really like.",
        "Bridges over the Fulda, the Main and the Rhine can be blown up. Reservists, soldiers from America and a second wave from the east come as the war goes.",
        "Both sides pick what their aircraft bomb, against dense air defences, and fly out their wounded.",
      ],
      Art: [
        "Hesse in July: strips of corn and beet, dark woods, half-timbered villages with red roofs, and the border with its fence, bare strip and watch towers.",
        "Leopards, M60s, T-80s, T-64s, BMPs, Marders, Hinds, Cobras, Phantoms and Su-25s, and diesel engines on the railways.",
        "Point Alpha, the Wartburg, Fulda Cathedral, the towers of Frankfurt, the fortress of Würzburg and the Deutsches Eck.",
      ],
      Balance: [
        "The computer's Warsaw Pact wins a little over half of its wars, and all six results happen.",
      ],
      "Under the hood": ["All other campaigns play as before."],
    },
  },
  {
    version: "0.60",
    date: "2026-12-25",
    title: "Dust off",
    summary:
      "Aircraft bomb a target of your choice in Korea, Vietnam and the Falklands too, and helicopters fly out the wounded.",
    kinds: {
      New: [
        "Korea, Vietnam and the Falklands have the air war of the Gulf: click an enemy unit and press Bomb it, and mind the air defences.",
        "Helicopters fly some of the wounded out of a fight, and the men come back to their unit over the next weeks. The Aircraft panel counts them.",
        "South Vietnam has its helicopters. They bring supplies to towns that are cut off, and can take a small unit over the hills.",
        "In Korea a handful of them come in August 1950, to fetch the wounded.",
        "Air defences shoot down helicopters.",
      ],
      Art: ["The Huey of Vietnam, and the Sioux of Korea with its glass ball and a litter on each side."],
      Balance: [
        "The Pusan perimeter holds a little longer before the armies of the United Nations go forward.",
      ],
    },
  },
  {
    version: "0.59",
    date: "2026-12-25",
    title: "Fire in the oil fields",
    summary:
      "In the Gulf War you pick what your aircraft bomb, and the enemy's air defences shoot back. The burning wells of Kuwait have real flames.",
    kinds: {
      New: [
        "Click an enemy unit in the Gulf War and press Bomb it. Units on the move lose most, and those dug in or in a town least. The staff pick a target when you do not.",
        "Air defences keep some of your wings in repair. Wings on cover destroy them.",
        "Aircraft without tankers do little far behind the front. The Coalition has tankers, and Iraq does not.",
      ],
      Art: [
        "Each oil fire is burning gas, worked out as you watch, with the colours of glowing soot, black smoke and light on the sand.",
        "Wellheads, drilling rigs, blown-up wells in lakes of oil, and a large refinery at Mina al Ahmadi with a tank on fire.",
      ],
      Balance: ["The computer's Coalition wins a little over half of its wars in the Gulf, as before."],
      Fixed: ["Long names of weapons no longer push the card of a unit out of its frame."],
      "Under the hood": ["All other campaigns play as before, and so does the Gulf by the book."],
    },
  },
  {
    version: "0.58",
    date: "2026-12-25",
    title: "The Gulf, 1991",
    summary:
      "A new campaign of a hundred hours: into Kuwait from the south, round through the empty desert in the west, and a race for the Republican Guard before it is back over the Euphrates.",
    kinds: {
      New: [
        "The land war of February 1991, for the Coalition or for Iraq. A stage is not quite five hours, and the war is over in a week.",
        "The result counts the divisions of the Republican Guard that are lost, broken or shut in, and not only towns.",
        "Burning oil wells lay smoke over Kuwait and keep aircraft down until the weather clears. A brigade flies 150 km into Iraq on the first morning.",
        "In a war this short the newspaper comes out every day.",
        "The newspapers have news from the rest of the world for February and March 1991.",
      ],
      Art: [
        "A new country of gravel plains, dry wadis, salt flats and sand, with palms along the Euphrates, the marshes, airfields, burning wells, the bank of sand along the border and the Kuwait Towers.",
        "The Abrams, Challenger, T-72, T-62, Bradley, Warrior, BMP-1, rocket launchers, Humvees, the Apache, the Black Hawk, the A-10 and the F-15E.",
      ],
      Fixed: ["The notes on where the game differs from the record now show for towns too."],
      "Under the hood": [
        "The results of a campaign can ask for anything that an event can ask for, for instance how many of some divisions are down. Older campaigns use none of this and play as before.",
      ],
    },
  },
  {
    version: "0.57",
    date: "2026-12-25",
    title: "Normandy, 1944",
    summary:
      "A new campaign from the landing on 6 June to the pocket of Falaise, in which five beaches have to feed two armies until there is a port.",
    kinds: {
      New: [
        "Normandy, June to August 1944, for either side, with 89 units of the Americans, British, Canadians, French, Poles and Germans.",
        "Two harbours are towed over from England in pieces. A storm wrecks one of them and stops the beaches for three days. The Germans blow up the port of Cherbourg before you get there, and it takes weeks to clear.",
        "Hedgerows hide whoever stands in them until you are next to them. From July American tanks have steel teeth that cut through.",
        "The newspapers have news from the rest of the world for August 1944, and the German one prints that summer in German.",
      ],
      Art: [
        "A new country of small fields between hedges and banks, open corn round Caen, stone and timbered towns, church towers, obstacles on the beaches, the cliff of the Pointe du Hoc and the Mont-Saint-Michel.",
        "The Cromwell, the Churchill, the Tiger, the Thunderbolt and the floating harbours.",
      ],
      Fixed: ["Two towns of the same name in different countries each have their own link."],
      "Under the hood": [
        "Events can open a port again up to a level, and make one kind of ground easier for one side. A kind of ground can hide what is in it. Older campaigns use none of this and play as before.",
      ],
    },
  },
  {
    version: "0.56",
    date: "2026-12-25",
    title: "The Falklands, 1982",
    summary:
      "A new campaign without roads, from the landing at San Carlos to Stanley, in which helicopters bring the shells or carry the men, but not both at once.",
    kinds: {
      New: [
        "The Falklands, May and June 1982, for either side.",
        "Helicopters. They take goods from ships to dumps that no lorry reaches, by themselves. Or you order them to fly infantry and guns over the hills, and nothing else flies until those are there.",
        "Ships are lost, or are not, by what the Argentine aircraft still do. Shoot them down and the Atlantic Conveyor comes in with her Chinooks.",
        "Companies and batteries that fight by themselves have their own mark on the counter.",
        "The Falklands lie in a small frame in the corner of the world map.",
      ],
      Art: [
        "A new country of pale grass, peat and rivers of stone, with tin roofs, jetties, the whalebone arch in Stanley and the lighthouse of Cape Pembroke.",
        "The Sea Harrier, Skyhawk, Dagger and Pucará, three helicopters whose rotors turn, HMS Hermes, frigates and landing ships, the Scorpion and the Panhard, and the men of both armies.",
      ],
      Fixed: ["The bars of two fights side by side no longer cover each other."],
      "Under the hood": [
        "Events can give and take helicopters, harm the men at a place or a squadron, and ask what the aircraft do. A campaign without helicopters works as before.",
      ],
    },
  },
  {
    version: "0.55",
    date: "2026-12-25",
    title: "Things that happen",
    summary:
      "Campaigns can say what happens when a day comes, a town falls or the enemy gets near. The first are on Luzon.",
    kinds: {
      New: [
        "On Luzon, engineers blow up the Calumpit bridge when the Japanese come near. No vehicle crosses until it is mended.",
        "The Americans fall back from Abucay early if they lose it.",
        "The log, the story and newspapers in English tell of such events, also of the Chinese armies in Korea and the mines before Haiphong.",
      ],
      "Under the hood": [
        "Events have conditions, things to do and news, all in the campaign's text files. Aircraft and lorries that change later, pauses, and armies that wait for a town to fall now use them.",
      ],
    },
  },
  {
    version: "0.54",
    date: "2026-12-25",
    title: "Luzon and Bataan",
    summary:
      "A new campaign in the Philippines, from the landing in Lingayen Gulf to the fall of Corregidor, with battles at sea and guerrillas.",
    kinds: {
      New: [
        "Luzon and Bataan, December 1941 to May 1942, for either side.",
        "Squadrons of warships move on the map, fight each other, guard or stop landings and supplies, and shell the coast. You can order them yourself or leave them to the admiral.",
        "Guerrillas grow where the enemy has few troops. They cut roads and railways and rob dumps.",
        "Both rules are for this campaign only so far, and are off in By the book.",
      ],
      Art: [
        "Manila has its walled city and cathedral, and Corregidor its hill and guns.",
        "The Americans on Bataan have a newspaper of their own.",
      ],
      Fixed: ['The button at the end of a war said "Play the Japan".'],
    },
  },
  {
    version: "0.53",
    date: "2026-12-25",
    title: "Lorries, aircraft and ships as data",
    summary:
      "Nothing looks or plays differently. The equipment of every army is now in its country's folder too.",
    kinds: {
      "Under the hood": [
        "Which models stand for the lorries, guns, tanks, men, aircraft and ships of each army is now a text file for each country.",
        "A test finds units and tanks that have no model.",
      ],
    },
  },
  {
    version: "0.52",
    date: "2026-12-25",
    title: "A folder for every country",
    summary: "Nothing looks or plays differently. New countries are now easier to add.",
    kinds: {
      "Under the hood": [
        "Each country's commanders, photographs, street plans, history, goals, links, guns, newspapers and colours are now text files in its own folder.",
      ],
      Docs: ["DEVELOPING.md says what goes into the folder of a country."],
    },
  },
  {
    version: "0.51",
    date: "2026-12-25",
    title: "The Winter War",
    summary: "A new campaign: the Soviet attack on Finland, from 30 November 1939 to 13 March 1940.",
    kinds: {
      New: [
        "The Winter War, 1939. The Red Army attacks on the Karelian Isthmus and through the forests north of Lake Ladoga. Finland has to hold until there is a peace.",
        "The units in a fight have their flags beside them.",
        "The period signs on counters now include the Italian and Turkish ones, after a manual of 1942.",
        "Troops on skis move well through snow, and sledges carry supply. Late in the winter lakes and bays freeze, and armies can cross them.",
      ],
      Art: ["Spruce forest, frozen lakes, log houses, wooden churches, the T-28, and men in snow smocks."],
      Fixed: [
        "Your staff no longer calls a town in danger when no enemy is anywhere near it.",
        "Graphs, fight signs and arrows have the same colours as the counters. In China they were the other way round.",
      ],
    },
  },
  {
    version: "0.50",
    date: "2026-12-25",
    title: "Labels",
    summary: "Short labels on the card of a fight.",
    kinds: {
      New: [
        "What helps each side has its name beside its sign, for example morale or defences.",
        "Every die has a label, such as good fire or nerve, and next to it what it did. The rules are behind the (i).",
      ],
    },
  },
  {
    version: "0.49",
    date: "2026-12-25",
    title: "What the dice mean",
    summary: "The card of a fight says in words who is stronger, and what each side's die means.",
    kinds: {
      New: [
        "The card of a fight says which side is stronger, and apart from that how well each side shot. The dice are not rolled against each other.",
        "Point at a die on the map to read what it means.",
      ],
    },
  },
  {
    version: "0.48",
    date: "2026-12-25",
    title: "Round by round",
    summary: "How a fight went, round by round, while it lasts and afterwards.",
    kinds: {
      New: [
        "The card of a fight shows how both sides shrink, round by round. Pick a round to read what happened in it: who was ahead, how each side shot, what it cost, and whether the defenders stood.",
        "A fight in the log has a button with dice. It opens the same account, also when the fight is long over.",
      ],
      Fixed: [
        "Defenders who are told to hold lose more. The map, the card and the log now show that; before, they showed the smaller number. The losses themselves have not changed.",
        "The losses of a whole fight no longer add up to too much. Two rounds of 50% are 75%, not 100%.",
      ],
    },
  },
  {
    version: "0.47",
    date: "2026-12-25",
    title: "Fire and steel",
    summary: "Live flames and clashing swords over a fight, on the map and on its card.",
    kinds: {
      Art: [
        "The flames over a fight are drawn live by a shader. No two fires are alike, and they burn higher where more is thrown in.",
        "The swords are shaded steel now. They clash, and sparks fly.",
        "The card of a fight opens with the same sign: flames, swords, dice, losses and what helps each side.",
      ],
      Fixed: ["The labels of units no longer lie over the sign of a fight."],
    },
  },
  {
    version: "0.46",
    date: "2026-12-25",
    title: "The dice",
    summary: "What was rolled in each round of a fight, and signs on the map for what helps each side.",
    kinds: {
      New: [
        "Dice beside a fight show how well each side shot in the last round. They are the rolls that the rules made.",
        "The sign over a fight is one plate now, dark behind and with flames that grow with the size of the fight. Signs beside the swords show what helps each side: ground, defences, morale, numbers, aircraft or firepower.",
        "The card of a fight has all three rolls of the last round, also the one that decides whether the defenders have to go.",
      ],
      Fixed: ["The page's title and description name all the campaigns now, not only the desert."],
    },
  },
  {
    version: "0.45",
    date: "2026-12-25",
    title: "Fights that explain themselves",
    summary: "The map now says who is ahead in a fight and why, what each round cost, and how it ended.",
    kinds: {
      New: [
        "Under the bar over a fight: who is ahead, and what helps them most, such as defences, aircraft or firepower.",
        "After each round, what it cost each side, next to the bar.",
        "When a fight is over, how it came out: held off, driven out, or stopped.",
        "Arrows from the units that attack. They run while the attack goes well.",
      ],
      Fixed: ["The bar over a fight slides from round to round. It used to jump."],
    },
  },
  {
    version: "0.44",
    date: "2026-12-25",
    title: "Vietnam, 1972",
    summary:
      "The Easter Offensive: North Vietnam attacks on three fronts with tanks and heavy guns, and South Vietnam has to hold Hue, Kontum and An Loc after most American troops have gone home.",
    kinds: {
      New: [
        "Vietnam, 30 March to 17 September 1972, on a map from north of the DMZ to the Mekong delta. All strengths and stores are estimates, and the northern front moves faster than it did then.",
        "From May, the bombing of the North and the mines off its ports cut its supplies, so its armies have to win early or live on what they have.",
        "Two newspapers, a calendar, the commanders of both sides, and news from the rest of the world in 1972.",
      ],
      Art: [
        "T-54, PT-76, M41, M48, M113, trucks, guns and aircraft of 1972, and the soldiers of both sides.",
        "Vietnamese and French colonial houses, rubber plantations, the citadels of Hue and Quang Tri and nine other landmarks.",
      ],
    },
  },
  {
    version: "0.43",
    date: "2026-12-25",
    title: "War Plan Red, and a war to watch",
    summary:
      "The American plan for a war with the British Empire, tried out in the summer of 1931. And whoever only watches a war now gets it told as a story, filmed from among the men.",
    kinds: {
      New: [
        "War Plan Red, 1931: American columns go for Halifax, Montreal, Quebec, the power stations of Niagara and the nickel of Sudbury, while Canada holds on until British divisions land. The strengths and the arrival dates of the British are our guess, because Britain had no plan to send any.",
        "Watching a war: a story at the side says what happens and why it matters, and how the war would end now. The full stop key hides it.",
        "The camera director picks what matters most, stays with a big fight from several sides, and says why it shows it. It films from low angles, and B or the clapperboard puts it back above the map.",
        "A tug of war for every fight, over it on the map, on its card and under the director's picture: the longer colour is ahead, and the arrows run the way it is going.",
        "Speeds of 8\u00d7 and Max, side by side in a wide window. Against another player 8\u00d7 is the fastest.",
        "The hour next to the date, in local time.",
        "Land, Both and Paper: the three maps are named buttons over the small map now.",
      ],
      Faster: [
        "Up to 40% fewer triangles in the jungle. Trees at the border between two levels of detail are no longer sent to the graphics card twice, and distant jungle has a simpler shape.",
      ],
      Art: [
        "Canada and New England with maples that turn in autumn, the Chateau Frontenac, the Quebec Bridge and the Horseshoe Falls, and the tanks, lorries, cavalry and biplanes of 1931.",
        "The map of the world on the campaign page now reaches America.",
      ],
      Fixed: [
        "The brush paints 'the World' from the loading screen on, and goes on in the menu.",
        "The page of a new campaign keeps still when you choose a side, a clock or a level.",
        "A newspaper no longer writes 'attacked An enemy unit'.",
      ],
    },
  },
  {
    version: "0.42",
    date: "2026-12-25",
    title: "Korea, 1950",
    summary:
      "The first campaign after the Second World War goes from the attack of 25 June 1950 to the Chinese offensive of that winter.",
    kinds: {
      New: [
        "Korea, 1950: the North drives for Pusan, the United Nations come back, and China joins in if they go too far north. It has its own map, armies, tanks, jets, commanders, calendar and newspapers.",
        "In Korea, a unit in a port of its own can go to another port or a beach by ship. The computer uses this for landings like the one at Inchon.",
      ],
      Art: [
        "Singapore island follows the survey of 1935: rubber in the west, forest round the reservoirs, the road and the railway through Bukit Timah, and Kallang Airport.",
      ],
      Docs: [
        "The calendar and the newspapers of Korea keep to a sober tone. Killings of civilians by all sides are in the calendar, with links.",
      ],
    },
  },
  {
    version: "0.41",
    date: "2026-12-25",
    title: "Singapore, properly",
    summary: "Singapore is a city now, and Malaya and Kyushu have their own houses, aircraft and vehicles.",
    kinds: {
      Art: [
        "Singapore fills the south of its island. Its streets follow a town map of the 1930s, and it has its river, the Padang, St. Andrew's Cathedral, the Cathay Building, Fort Canning, the naval base and the 15-inch guns.",
        "The towns of Malaya have rows of shophouses, houses on stilts and Chinese temples, and there are tin dredges near Ipoh and Kuala Lumpur.",
        "The towns of Kyushu are of wood, with white storehouses and thatched farms. The cities that had burnt down by November 1945 lie in ashes.",
        "Blenheims, Vildebeests, Ki-21s, Mitchells and Ki-67s fly the bombing raids, and Hurricanes reach Singapore on 20 January 1942.",
        "Commonwealth brigades in Malaya have carriers, and some have Lanchester armoured cars.",
      ],
      Fixed: [
        "Wide river mouths look like the sea that they open on. The strait at Singapore looked like a round lake.",
      ],
    },
  },
  {
    version: "0.40",
    date: "2026-12-24",
    title: "A new address",
    summary:
      "The project is now called Campaign for the World, because most of its countries are far from North Africa. The game has moved to a new address with it.",
    kinds: {
      Docs: [
        "The game is at gyng.github.io/campaign-for-the-world, and its mirror at dev.campaignfortheworld.games.awoo.party. The old addresses are gone. Campaigns saved on the first are still there, but not those saved on the old mirror.",
        "The page about the project says what comes from the board game The Campaign for North Africa, and what does not.",
      ],
    },
  },
  {
    version: "0.39",
    date: "2026-12-24",
    title: "Malaya, Kyushu and a link to share",
    summary:
      "Fall of Singapore now goes south at about the pace of the real campaign, Operation Olympic is an even fight, and any set-up can be sent to a friend as a link.",
    kinds: {
      New: [
        "Share a campaign: a button on the new campaign page copies a link that opens it with the side, clock, rules and enemy general you chose. With the switch beside it, everybody gets the same war.",
        "On the title a brush crosses out North Afrika and writes the World over it.",
      ],
      Balance: [
        "Fall of Singapore: the Japanese columns stop now and then to bring up supplies, so the British can stand at Kampar, the Slim and the Muar. The brigades that fought in Johore go there, and Singapore's garrison is weaker. Far fewer towns are retaken.",
        "Operation Olympic: the Japanese hold the works they dug behind the beaches, and the Americans land with more fuel. Kagoshima falls in about half of the wars.",
      ],
      "Under the hood": [
        "The same seed now gives the enemy the same general too.",
        "A new report shows when each town falls over many wars, to compare with the real dates.",
      ],
    },
  },
  {
    version: "0.38",
    date: "2026-12-24",
    title: "A dev menu",
    summary:
      "The key below Esc opens a console and a page of tools for testing the game: skip time, move and mend units, change the weather, lift the fog.",
    kinds: {
      New: [
        "The key below Esc, `, opens the dev menu. Its console completes words with Tab and explains its commands with help. Its tools have buttons for the same things.",
        "It works in a war against another player too. The other player reads in the chat that you opened it, and both read what it changed. Skipping time is only for wars against the computer.",
        "A campaign can begin from a number, so the same war can be played again: start crusader 0 42.",
      ],
      "Under the hood": [
        "What the dev menu changes in a war is an order like any other, so saves keep it and two players stay in step.",
        "Everyone in view is picked with Shift + F2 now.",
      ],
    },
  },
  {
    version: "0.37",
    date: "2026-12-24",
    title: "Real streets",
    summary: "Forty towns are laid out like the real ones, and trains and buildings have texture.",
    kinds: {
      Art: [
        "Forty towns have streets after the real town. For 19 of them we drew the main streets from old maps, most of them city plans of the US Army Map Service. The other 21 are sketched from general knowledge.",
        "The streets of a town cross its rivers on stone bridges.",
        "Engines have plates, rivets, soot and lime, and wagons have boards, rust and the name of their railway.",
        "Engines smoke hard on the way and simmer at a stand, and let off steam.",
        "Walls show bricks, boards and damp, and roofs have rows of tiles. Vehicles and aircraft have panel lines and worn paint.",
        "The bed of the railway is made of single stones.",
      ],
      Fixed: [
        "On long fronts there were dozens of supply trains at once. Now each side has a few, and the longest lines come first.",
        "Tents of a supply dump keep away from the river.",
      ],
    },
  },
  {
    version: "0.36",
    date: "2026-12-24",
    title: "Railways",
    summary: "Real track, stations with yards, and trains of the time in every country.",
    kinds: {
      New: [
        "Supply trains run from the edge of the map or a depot to your railheads, and back empty. Elsewhere trains run between your own stations, away from the enemy.",
        "A unit that goes by rail now rides on a train of its own, tank units with their tanks on flat wagons.",
        "Thirteen engines after real classes, among them the Stanier 8F in Egypt, the class O in Malaya, the C56 and YD in Burma, the 9600 in China, the class E in Russia and the D51 in Japan. For some armies the choice is our guess.",
      ],
      Art: [
        "Track has a bed of stones, sleepers and two rails. It curves through towns and joins at junctions, where it used to meet in sharp corners.",
        "Stations are built in the style of each country, with platforms, sidings, a goods shed, coal and water. Big cities have an engine shed and a turntable.",
        "The tents of a supply dump are smaller, and no longer stand on houses.",
      ],
    },
  },
  {
    version: "0.35",
    date: "2026-12-24",
    title: "Towns and landmarks",
    summary: "Towns have streets, and well-known places stand where they should.",
    kinds: {
      New: [
        "47 landmarks that stood in the year of their campaign, from the pyramids of Giza and the Shwedagon to the Kremlin and the bridge at Arnhem. The list of places goes to each of them",
      ],
      Art: [
        "Houses stand in rows along real streets: crooked lanes in Egypt, rings round the church in Holland and Russia, squares in China and Malaya. Villages follow their road",
        "Big cities are bigger, with flats in the middle, a market, a station by the railway and sheds on the quay. Some Chinese cities have their walls and gates",
        "Roofs have their own colours, and no longer take that of the walls",
      ],
    },
  },
  {
    version: "0.34",
    date: "2026-12-24",
    title: "Running water",
    summary: "Rivers and lakes look like water, and fields are ploughed.",
    kinds: {
      Art: [
        "Rivers run: streaks and ripples follow every bend, with a deep channel, silt along uneven banks and the sun on the water",
        "Lakes have ripples, and the printed map lets more of the water show",
        "Close up, corn stands in rows and ploughed fields have furrows, each its own way",
      ],
    },
  },
  {
    version: "0.33",
    date: "2026-12-24",
    title: "Up the river",
    summary:
      "Japanese gunboats fight on the Yangtze. The game's code is now free to use, under the MIT licence.",
    kinds: {
      New: [
        "Battle of Wuhan: gunboats go up the river as far as the first town that the enemy holds, and shell the banks. Forts there shoot back, and aircraft hunt them",
        "Shift and T turns the second switch of a panel: the admiral, the raiders, or your general's plans on the map",
      ],
      Docs: [
        "The armies at Wuhan were held against a second list, and the river force has sources of its own",
      ],
    },
  },
  {
    version: "0.32",
    date: "2026-12-24",
    title: "By hand",
    summary:
      "The game can be played with fingers. Two campaigns are fairer, so one of those saved in an older version may play out differently.",
    kinds: {
      New: [
        "On a telephone or tablet, tap an enemy or a town to send the picked units there. Hold on the map for a second stop, hold on a unit to add it, and hold and drag for a box",
        "The hints, the tutorial and the list of keys speak of fingers where there is no mouse",
      ],
      Fixed: [
        "Two fingers on a telephone no longer enlarge the whole page and leave the buttons off the screen",
        "The title fits a telephone, and the unit's card, the map's buttons and the to-do list no longer lie over each other",
        "Taps go through the words of the adviser to the map",
        "In low windows the menu and the settings no longer run into the line at the foot",
        "The brightness setting shows the true percentage",
      ],
      Balance: [
        "The frontier passes: more British trucks and aircraft, and a smaller garrison at Halfaya",
        "Imphal and Kohima: more Japanese trucks, fewer Allied aircraft, and the Allied attacks begin a few days later",
      ],
    },
  },
  {
    version: "0.31",
    date: "2026-12-24",
    title: "Inspection",
    summary:
      "The whole game was read again, and what was wrong is put right. The rules changed, so a campaign saved in an older version may play out differently.",
    kinds: {
      Fixed: [
        "Trucks no longer wait for ever at a road that the enemy has closed, and a load for a dump that is lost comes back",
        "A captured port serves its new owner, and ships only go where they can unload",
        "The forecast of a fight shows only what the attacker can know: no hidden mines, no dummy tanks given away, and not how tired the enemy is",
        "Two players: a long break in the line, a great many waiting orders and a closed room no longer end the war or leave it hanging",
        "After a war, the menu leads back to its result. In the tutorial there is a way back to your campaign",
        "Units show all their vehicles again when you zoom in during a pause",
        "On a telephone the date and the buttons no longer cover the advice or the tutorial",
        "Under the hood and the newspaper keep the keyboard while they are open",
      ],
      Balance: [
        "Gazala is a week shorter and has more German and Italian aircraft",
        "Crusader has more German and Italian trucks, and Fall of Singapore more Japanese aircraft",
      ],
    },
  },
  {
    version: "0.30",
    date: "2026-12-24",
    title: "Have It Your Way",
    summary: "More say over how the map is drawn.",
    kinds: {
      New: [
        "Settings, Graphics: a level of quality, or your own choice of resolution, shadows, trees, and smoke and dust. Auto goes by the name of your graphics card",
        "Settings, Screen: brightness, a limit of 30, 60 or 144 frames a second, and a counter for them",
      ],
      Fixed: ["On screens with fine points, the lower resolution is now a share of the screen's own"],
    },
  },
  {
    version: "0.29",
    date: "2026-12-24",
    title: "Fewer Trees, If You Like",
    summary: "The jungle asks less of a slower computer.",
    kinds: {
      New: [
        "Settings, Graphics: how many trees are drawn. Automatic goes by the name of your graphics card, and draws fewer on a laptop without one",
      ],
      Faster: [
        "With Fewer, the jungle seen from close by has about a third less to draw, and with Few about two thirds less",
      ],
    },
  },
  {
    version: "0.28",
    date: "2026-12-24",
    title: "Sleepers Awake",
    summary: "Repairs after a review of the new trees and the snow.",
    kinds: {
      Fixed: [
        "Railway sleepers are whole again. Since 0.25 they were drawn with the picture of leaves and full of holes",
        "In Russia, bushes make room for units where the units stand, and not somewhere else",
        "Snowflakes no longer jump about while you zoom",
        "Dust devils keep to the desert",
        "In a window under 950 pixels, the date has a line of its own under the buttons",
      ],
      Art: [
        "Rain and snow show in the newspaper's photographs",
        "The flag behind your general is there from the first moment of a campaign",
      ],
    },
  },
  {
    version: "0.27",
    date: "2026-12-24",
    title: "Room for the Date",
    summary: "A small repair for narrow windows.",
    kinds: {
      Fixed: [
        "In a narrow window, the date keeps clear of all the buttons, also for a side with ships, and of the advice beside it. Version 0.26 only did half of this",
      ],
    },
  },
  {
    version: "0.26",
    date: "2026-12-24",
    title: "Wind and Snow",
    summary:
      "Trees move in the wind, snow falls in the Russian winter, and two more plants tell the countries apart.",
    kinds: {
      Art: [
        "Trees near the camera sway in the wind, and harder in bad weather. They keep still if your system asks for less motion",
        "Snow falls in Russia when the great cold comes. It used to lie on the ground without ever falling",
        "Bamboo grows in Burma, Malaya, China and Kyushu, and mangroves in the swamps by the sea",
      ],
      Fixed: ["In a narrow window, the date no longer runs into the pause button"],
    },
  },
  {
    version: "0.25",
    date: "2026-12-24",
    title: "Into the Trees",
    summary:
      "The jungles of Malaya and Burma, and every other wood in the game, have leaves now. The way they grow comes from our game Afterpost.",
    kinds: {
      Art: [
        "Trees have crowns of leaf tufts with shade between them, on stems that you can see. They used to be smooth green balls",
        "The rainforest has broad heads that keep apart, smaller trees in their shade, wild palms, and giants on buttresses above them all",
        "Plantations in Malaya and Burma grow rubber trees, and on some estates oil palms",
        "Firs have hanging boughs, and palms have feathered leaves, in the desert as well",
      ],
    },
  },
  {
    version: "0.24",
    date: "2026-12-24",
    title: "Orders Are Orders",
    summary:
      "A thorough check of the rules, the enemy generals, the pictures and the page, with many small repairs.",
    kinds: {
      Fixed: [
        "A unit that goes part of its way by train remembers where it was told to go next. If the enemy blocks the line it gets out and marches",
        "A new order reaches a unit on a train at the next station",
        "A battlegroup finds its division again even if that has moved on, or shares its hex with others",
        "A full hex on the way no longer ends a march. The unit stops beside it and goes on to the next place",
        "Supply dumps far forward get enough again: each side's staff used to wipe out half of what the other had worked out",
        "When the staff closes a dump to open another, it takes the emptiest",
        "Breaking off an attack and starting it again no longer gives extra rounds",
        "Engineers' work is not done twice when part of the division is detached",
        "A saved campaign is safe while you play a two-player war or the tutorial, and orders given during a pause are saved",
        "Two-player wars go on when the room has slept or a message was lost",
        "Arrow keys on a slider no longer move the map, and a slider gives one order when you let go",
        "The tutorial and the to-do list keep their place",
        "If the graphics card drops the page, the war is saved and comes back",
      ],
      Balance: [
        "The enemy general counts only units that can really come before it attacks. It no longer mistakes its own dummy tanks for lost battalions, and knows no more about you than it has seen",
        "Crusader, Gazala and the frontier passes are more even",
        "In the dash for Derna, the German vanguard starts a little closer",
      ],
      Art: [
        "Photographs in the newspaper show the woods and the thorn, with smoke of the right size",
        "Tents in the camps have a ridge and canvas of their own",
      ],
      Faster: ["The map is drawn faster in most places, with fewer short stalls while you move over it"],
    },
  },
  {
    version: "0.23",
    date: "2026-12-24",
    title: "Yesterday's Papers",
    summary: "All issues of your newspaper side by side, with the pictures they were printed with.",
    kinds: {
      New: [
        "The newspaper has an archive: the button with four squares, or ↑, shows the front page of every week so far. Click one to read it",
        "Foreign newspapers are all in their own language. Rest the mouse on a piece or click it, and a card gives you the English, for the news of your own war too",
        "The newspaper can be made larger: + and −, Ctrl and the wheel, or a double click. Pull it with the mouse to read on",
        "Large arrows beside the newspaper turn to the week before or after, and so does a finger. Home and End go to the first and the newest issue",
        "The newspaper is a real sheet of paper. It is unfolded when you open it, its leaves curl over when you turn them, and it is folded up again, in the light of the day outside and with shadows and print on both sides",
        "Every issue has its week and date, in the archive, on the arrows and in the bar above the page",
        "The newspaper rustles when you open it, turn to another week and fold it up",
        "Sounds change with distance: from high up or far off a gun is a dull thump that arrives late and rolls over the land, and each country echoes in its own way",
        "New sounds: an air-raid siren over a bombed port, a flag that goes up over a captured town, spades, wells, mines, scouts and retreats, trucks out of fuel, empty rifles, water bottles and mess tins, the shutter of the camera, and a bugle at the end of a war",
        "The browser keeps the photographs of your last three wars, so an old issue still has its own pictures when you come back",
      ],
      Art: ["Each week keeps up to twelve press photographs, also in the longest war"],
      Fixed: ["The page of the newspaper no longer moves about while its pictures come in"],
    },
  },
  {
    version: "0.22",
    date: "2026-12-24",
    title: "Quicker off the Mark",
    summary: "The first visit starts sooner, and the newspaper's photographer no longer gets in the way.",
    kinds: {
      Faster: [
        "The first visit starts about four seconds sooner, because the graphics card prepares everything at once",
        "The war itself runs up to a fifth faster",
      ],
      Fixed: [
        "When the newspaper took a picture, vehicles in view could jump, and counters could slide apart and back",
        "A map layer that was switched on, such as the front, was also in the newspaper's photographs",
        "A picture of the last war could end up in the newspaper of the next",
        "The newspaper's map of the front follows the real coast, rivers, roads and railways, where it used to go from hex to hex",
        "The newspaper keeps its pictures for more weeks",
        "Pictures that you save are no longer see-through in places",
      ],
      "Under the hood": [
        "`npm run quick` runs all checks that need no browser at once. The rules of rooms and saves have tests of their own, and the browser tests take half as long",
      ],
    },
  },
  {
    version: "0.21",
    date: "2026-12-24",
    title: "The World in Five Languages",
    summary: "The news from abroad and the notes from the history books, in the language of the paper.",
    kinds: {
      New: [
        "The Italian, German, Soviet, Japanese and Chinese papers can print all their real news in their own language: almost 1300 translations. The button with the two signs, above the paper, switches to it. Hold the pointer over a piece to read the English",
      ],
      Art: [
        "In some weeks the newspaper prints a photograph of the staff map at headquarters, with the counters on it",
      ],
      Fixed: [
        "Eleven pieces of real news that were wrong or not exact in English. The House of Commons, for one, did not move straight into the House of Lords in May 1941, but met elsewhere in secret first",
      ],
      "Under the hood": [
        "`tools/langs.mjs` also finds news that a paper could not print in its own language",
      ],
    },
  },
  {
    version: "0.20",
    date: "2026-12-24",
    title: "Our Man at the Front",
    summary: "The newspaper's photographer gets close, and gets a seat in an aircraft.",
    kinds: {
      New: [
        "Press photographs from among the men and from the air. The paper prints a large one and a small one, and says who is in them",
      ],
      Art: [
        "Photographs have a sky, and haze over the distance: more of it in rain and dust storms, and early and late in the day",
        "Press photographs look round hills, and show the troops also when you play with counters only",
      ],
    },
  },
  {
    version: "0.19",
    date: "2026-12-24",
    title: "Read All About It",
    summary:
      "A newspaper every week, set like the front pages of its country, with pictures from your own war. And every campaign checked against the history.",
    kinds: {
      New: [
        "A newspaper for each week of the war. F7 opens it. Each side has its own, laid out like papers of its country in those years, with a map of the front, photographs of what happened, and advertisements that know how your supply is doing",
        "What the papers print from abroad really happened in those days: almost 800 items, each with its source",
        "Italian, German, Soviet, Japanese and Chinese papers print adverts and notices in their own language. One button puts the news of your war in that language too, or everything in English. News from abroad is in English for now",
        "A camera. F8 takes the counters, names and lines away. Take pictures in colour or as an old print, and the paper prints them",
        "Places: a list of towns, ports and landmarks to go to. The comma key opens it",
        "The first steps to other languages: the menu, the settings and the buttons in Italian, German, Russian, Japanese and Chinese. The rest is still in English",
      ],
      Fixed: [
        "Units, strengths, commanders and starting places in every campaign, after an audit. Commanders now change on the day they did",
        "Tanks, aircraft and ships wear the colours and markings of their year",
        "Portraits and photographs that showed the wrong time or place",
      ],
      "Under the hood": ["`tools/langs.mjs` finds names that a foreign paper could not print"],
    },
  },
  {
    version: "0.18",
    date: "2026-12-24",
    title: "Behind the Lines",
    summary:
      "The rest of the board game's land war, made for real time: mines, forts, wells, prisoners, warships, raiders, patrols and tanks made of canvas.",
    kinds: {
      New: [
        "Engineers. A division that stands still can lay minefields, real or false, clear those of the enemy, and build forts. Gazala, Alamein, Crusader and Compass start with the lines that were there",
        "Wells run low and fill up again. An army that has to leave can spoil them",
        "Patrols count the enemy close by, and find his mines",
        "Dummy tanks, which look real until somebody comes close",
        "The Mediterranean Fleet shells the coast, and so do the battleships off Kyushu. Bombers can hit them",
        "Raiders from the deep desert burn supplies, and now and then meet Rommel",
        "Those who surrender become prisoners, who walk to the rear. Reach them first and they fight again",
        "New divisions train in the big towns, and troops ride the railway where there are trains",
        "Generals fight for what the campaign asks of them. Under the hood, Generals says how the war would end now, what they need to do better, and what they must not lose",
        "Your general has a panel in the game: what the campaign asks for, what your staff would do with each unit, and one switch to leave them the whole army",
        "The Ships panel is there for every side with ships, warships included",
        "All of it can be left to your staff and commanders, and the enemy uses it too",
      ],
      Balance: [
        "By the rulebook now: it costs more to leave a fight than to slip away before it, units at the end of their strength give up when attacked, fuel and water leak in the heat and out of the early British tins, and nobody attacks without water",
        "Vehicles pay more to cross an escarpment on a track",
      ],
      Art: [
        "Warships after real ones: the rebuilt Queen Elizabeth class off Africa, and the North Carolina class off Kyushu. They sail in, turn their turrets, and fire broadsides that land",
        "Liberty ships off the beaches of Kyushu, and gunboats and junks on the Yangtze",
        "Ships have plates, portholes, planks and rust",
        "Mines go off under a truck, and dumps burn when raiders get in",
      ],
      "Under the hood": [
        "AI models that play can give all of these orders, and see mines, forts and raiders",
      ],
    },
  },
  {
    version: "0.17",
    date: "2026-12-23",
    title: "Know Your Enemy",
    summary:
      "Three levels of difficulty and three sorts of enemy general, and a page that shows what they are thinking.",
    kinds: {
      New: [
        "Three ranks of enemy: Corporal is easy, Major normal and General hard. A corporal sends its units in one by one. A general sticks to its orders until they have had time to work",
        "Steady, bold and careful generals. You can pick one, or find out in the field",
        "Under the hood, Generals: what each general wants and why, how sure it is, and what each of its commanders decides. It can draw all of it on the map",
        "A unit left to its commander says on its card, and on the map, what it was given to do and why it does what it does",
        "Your staff points out attacks with good odds, and towns that are held too thinly",
      ],
      Fixed: ["Switches have room around them", "A small book marks links to Wikipedia"],
      "Under the hood": [
        "AI models that play get a map, a plan from the staff, a list of targets, what changed since their last turn, and notes",
        "Two players' pages also compare the timers of units that lead themselves",
      ],
    },
  },
  {
    version: "0.16",
    date: "2026-12-23",
    title: "Say Again, Over",
    summary: "A repair for wars between two people: after loading the page again, your orders were ignored.",
    kinds: {
      Fixed: ["Somebody who loaded the page again in a war between two people can give orders again"],
    },
  },
  {
    version: "0.15",
    date: "2026-12-23",
    title: "Ready When You Are",
    summary:
      "Two players now meet in a room first. See who is there and what you are about to play, talk, and start when both are ready.",
    kinds: {
      New: ["A room before the war for two players, where each of you says when you are ready"],
      Fixed: [
        "A war between two people goes on after a new version of the game is released",
        "Somebody who leaves the room before the war makes place for another",
        "The camera behind the menu no longer shows the table beside the map",
      ],
      "Under the hood": ["Tighter limits on rooms, and a page about how they are kept safe"],
    },
  },
  {
    version: "0.14",
    date: "2026-12-23",
    title: "Point Taken",
    summary:
      "The pointer now tells you what a click would do: send, queue, attack, or no way through. And at lunch it is a fork.",
    kinds: {
      New: [
        "Pointers of our own: thin marks for picking, sending, queueing, dragging and reading",
        "The sight over an enemy shows whether the odds are with you or against you",
        "A mark flashes where you give an order",
        "Settings, Controls: turn the drawn pointers off to have your system's own",
      ],
    },
  },
  {
    version: "0.13",
    date: "2026-12-23",
    title: "First Things First",
    summary:
      "Wars open where they should, and your staff starts at the start of the road. On a laptop, a large army is easier to read.",
    kinds: {
      Fixed: [
        "A second war in a row opens at your leading unit, and no longer far away from it",
        "In Market Garden, the first advice is about the road north, and not about storming Arnhem",
        "On a laptop screen, a large army has two rows of cards in place of one row of tiny ones",
        "Cards without a number stand level with the others",
        "The empty margin of the map no longer fills the opening view of Derna",
      ],
      Art: [
        "The radio, the answers of your units and the camera's captions share one small line, without a box",
      ],
    },
  },
  {
    version: "0.12",
    date: "2026-12-23",
    title: "Where the Food Went",
    summary:
      "When a division runs dry, the game now finds the dump where the chain is broken and tells you what to do about it. Names on the map have a sharp edge in place of a glow, and a crowded front is easier to read.",
    kinds: {
      New: [
        "Play again, or play the other side, from the end of a war",
        "Issues tell you of divisions left far behind the front, and of a goal that is running out of time",
        "The tutorial stops the clock at the first fight, and shows you how to read it",
      ],
      Fixed: [
        "Advice on supply looks down the whole chain of dumps, and names what is short",
        "Click any issue to read what to do about it",
        "A unit without food says so, and does not ask for water for its pasta",
        "The log keeps the attacks of the two sides apart",
        "Orders come first on a unit's card, so they show on a small screen",
        "Counters no longer slide into the sea, and a crowd of them shows signs in place of words",
        "The Chindwin in Burma no longer has a lake that was never there",
        "Escape goes back a page in the menu",
      ],
      Balance: [
        "In Race for Tobruk and Operation Compass, trucks also fill the dumps at small ports. That helps the Axis a little",
      ],
      Art: ["Names on the map have a crisp edge, with light ink over the land and dark ink on paper"],
    },
  },
  {
    version: "0.11",
    date: "2026-12-23",
    title: "Seconds",
    summary:
      "When a war is over you can watch it again on the map, from the first day to the last. And the lunch beside the map has stopped being only for show.",
    kinds: {
      New: [
        "A replay at the end of every war, with a line of time that shows who held the towns that were fought over",
        "Press the spaghetti and it gives way. Click the wine to swirl it",
      ],
      Fixed: [
        "The name of Egypt is printed in Egypt, and not below the map",
        "Order lines no longer show when you look at the bare land",
        "The key to the map colours has no dark box behind it",
      ],
    },
  },
  {
    version: "0.10",
    date: "2026-12-23",
    title: "Run Up the Flags",
    summary:
      "The flags are cloth now. They sag, fold and catch the wind, over every town and at the end of a war, where a long row of them flies for the side that won. Shadows no longer flicker when you move the map.",
    kinds: {
      Art: [
        "Flags with a weave, stitched hems and light that shines through them, on white poles",
        "The end of a war has a row of the victors' flags that runs off into the distance",
        "A day lasts four minutes and not two and a half, so the sun hurries less",
      ],
      Fixed: ["Shadows no longer flicker while the map moves or zooms"],
      New: ["Settings in groups, with a picture of each kind of sign for the counters"],
    },
  },
  {
    version: "0.9",
    date: "2026-12-23",
    title: "All 111 Weeks",
    summary:
      "The board game is famous for a campaign that takes 111 turns and more than a thousand hours. Here it is in about five and a half. The Desert War runs from September 1940 to November 1942 in one go, with units that arrive, leave for other fronts and come back with new tanks. It saves itself, so you do not have to play it in one sitting.",
    kinds: {
      New: [
        "The Desert War: the whole campaign, which either side can also win early by taking the other's base",
        "Rommel, Montgomery and the others take over on their own dates",
        "The end of a war shows what it cost both sides, under the flags of everybody who fought",
        "The calendar and the unit cards say when a unit leaves and when it gets new tanks",
      ],
      Fixed: [
        "The end of a war always shows. Now and then it stayed away until you clicked something",
        "The loading screen stands in the middle again",
      ],
      Faster: [
        "Supply lines are mended and not worked out again, so wars run and saves load about three times as fast",
      ],
    },
  },
  {
    version: "0.8",
    date: "2026-12-23",
    title: "The Road to Dimapur",
    summary:
      "Burma joins the map with Imphal and Kohima, a campaign about hunger. Japan crosses the hills with three weeks of food and has to live on what it captures, while the other side is cut off and fed from the air. Wars between two people are also sturdier: a page that went wrong now recovers on slow lines too.",
    kinds: {
      New: [
        "Imphal and Kohima, spring 1944, on a map of all Burma",
        "Units that find no food lose men, and the monsoon comes in May",
        "Pack mules, Vengeance dive bombers, and Gurkhas in slouch hats",
      ],
      Fixed: [
        "With two players, a page that got out of step on a slow line could not catch up, and the war was lost",
      ],
    },
  },
  {
    version: "0.7",
    date: "2026-12-23",
    title: "The Landing That Never Was",
    summary:
      "Operation Olympic is the first campaign about something that did not happen. It follows the plans of both sides for an American landing on Kyushu in November 1945. Japan surrendered in August, so nobody ever had to find out how it would have gone.",
    kinds: {
      New: [
        "Operation Olympic: three American corps live off the beaches until they take a port, and a storm stops the ships",
        "Corsairs, Pershings and landing ships, and for Japan the Ki-84 and the Chi-Nu tank",
      ],
      Faster: ["Arrows and orders on the map take less than half the time to draw"],
    },
  },
  {
    version: "0.6.1",
    date: "2026-12-23",
    title: "Lines of Supply",
    summary:
      "A round of repairs. River ports, drop zones and rooms for two players now do what they should when things go wrong.",
    kinds: {
      Fixed: [
        "On the Yangtze, a port that ships cannot reach is fed by trucks, and no longer promises goods that never come",
        "A drop zone in Holland works again when the side that made it takes it back",
        "Enemies out of sight keep their last known strength and tell you nothing about what they do now",
        "A room from another version says so, and no longer breaks the page",
        "A corps that has fallen apart in Russia can recover once it is fed",
        "Town names find a free place again when you change the map",
      ],
      New: ["Each campaign says whether its numbers are from the board game or ours"],
    },
  },
  {
    version: "0.6",
    date: "2026-12-23",
    title: "Four New Fronts",
    summary:
      "The war is no longer only in Africa. You can now fight for Singapore, on the road to Arnhem, up the Yangtze to Wuhan and on the road to Moscow. Each has its own map, armies, commanders, tanks and countryside. Pick one on a map of the world, then choose your side. These campaigns are ours and not from the board game, so their strengths are estimates.",
    kinds: {
      New: [
        "Fall of Singapore: Japan comes down Malaya through jungle and rubber, partly on bicycles",
        "Market Garden: airborne troops live on air drops until the tanks reach them",
        "Battle of Wuhan: ships follow Japan up the Yangtze from port to port, and stop at the first town that China holds",
        "The road to Moscow: railways are relaid behind the front, units that are shut in give up, and mud and frost come late in the year",
        "A map of the world to pick a campaign on. The side, the clock and the rules come after it",
        "Counters can wear Soviet signs",
      ],
      Fixed: [
        "Counters that are put down no longer throw their shadow far away",
        "The code box for two players is wide enough to type in",
      ],
      Art: [
        "Jungle, rubber, paddy fields, polders, birch woods and rivers with bridges, with snow in November",
        "Messerschmitts fly over Africa, and Stukas leave the dogfights to them",
        "Soviet units have a voice",
      ],
      "Under the hood": ["AI players can pick any campaign"],
    },
  },
  {
    version: "0.5",
    date: "2026-12-23",
    title: "Dogfights and Deadlines",
    summary:
      "The land now has a staff map of the time printed over it, with contours, a grid and the names of seas and regions. Press P for the paper alone. Planes fight each other when they meet, and a calendar shows the war week by week. You can also play the same campaigns by stricter or looser rules, and give the counters the signs that armies drew in the war.",
    kinds: {
      New: [
        "Planes that meet break off, chase each other and fight",
        "A calendar of the war, week by week. Click the date, or press F4",
        "The seas, regions and passes have their names on the map, lettered as map makers do it",
        "A staff map of the time is printed over the land. P goes on to the paper alone, or to the land alone",
        "F9 hides everything but the land",
        "Other rules for the same campaigns: by the book, or loose reins",
        "Counters can wear the signs that armies drew in the war: each its own, or all German, British, Japanese or American",
      ],
      Art: [
        "The paper map is now a War Office sheet of the time, with contours, a grid and a margin",
        "Nights, towns and rivers have a sound of their own",
        "More guns, bombs and radio messages",
      ],
    },
  },
  {
    version: "0.4",
    date: "2026-12-23",
    title: "Lights, Camera, Afrika",
    summary:
      "You can now sit back and let a camera director find the action, on the menu or in a war that the computer plays against itself. Orders, hits and captured towns are easier to notice, because the counters on the table react to them. Compass and El Alamein are closer fights than before: in both, the side that used to lose most of the time has a better chance.",
    kinds: {
      New: [
        "A camera director follows the war for you. Press 0, or choose Watch in a new campaign",
        "The war pauses while another window or tab is in front. You can turn that off in the settings",
        "A loading screen",
        "Big words and a wave across the map when a town that matters changes hands",
      ],
      Fixed: [
        "Vehicles keep apart and no longer stand inside each other",
        "Tanks, trucks, camps, ships and aircraft grow by the same rule as you zoom out",
        "Wrecks keep the right size when you zoom",
        "Smoke no longer flickers",
        "Rain and blown sand look the same from every height",
      ],
      Balance: ["El Alamein is less one-sided, and so is Operation Compass"],
      Art: [
        "Counters are put down, hop to their orders, shake when they are hit and topple when a unit is lost",
        "Stronger light and cooler shadows, softer clouds, and blasts that glow at night",
      ],
      "Under the hood": ["The pages of the menu's small print are along the bottom"],
    },
  },
  {
    version: "0.3",
    date: "2026-12-23",
    title: "Everybody Wants Tobruk",
    summary:
      "The desert war now runs from the first Italian advance in 1940 to El Alamein, and you can fight it against a friend. The map tells you more before you commit: where the front runs, who gained ground this week, and which storm sits on the road ahead. Weather and night now fall on places and not on the whole map, so when and where you attack matters as much as with what. If you have a few minutes and not an evening, start with a skirmish or the tutorial.",
    kinds: {
      New: [
        "Four more campaigns: Compass, Crusader, Gazala and El Alamein",
        "Three skirmishes, each for one place",
        "A tutorial of about four minutes",
        "Two players over the internet: send a friend the link, and talk while you fight",
        "A battle plan layer with fronts, trenches and arrows",
        "The map of who holds what shows the ground that changed hands in the last seven days",
        "P turns the table into a paper map",
        "Units show the make of their tanks and guns, what they are worth, and how long their supplies last",
        "Links to Wikipedia for units, commanders, tanks, towns and campaigns",
        "Marks of rank, and a small mark where the game differs from history",
        "Keys for every order, groups you can add to, and a setting for classic RTS keys",
        "Surrenders and retreats show on the map",
        "Your actions a minute, for fun",
        "AI models can play, in your browser or through an MCP server",
      ],
      Fixed: ["Thirteen commanders have the rank they held at the time, and Cirene has the right one"],
      Balance: [
        "Sandstorms and rain cover part of the map, by the season, and slow only the units in them",
        "Each campaign has its own commanders and tanks",
      ],
      Art: [
        "Day and night, with the sun where it stood on that date",
        "Redrawn counters, and towns that fly the flag of whoever holds them",
        "Photographs of 24 more commanders",
        "A better plate of pasta, and something to drink with it",
      ],
    },
    picture: {
      file: "layers.webp",
      alt: "The battle plan layer: front lines, trenches and attack arrows drawn over the desert map",
    },
  },
  {
    version: "0.2",
    date: "2026-12-23",
    title: "The War Room",
    summary:
      "The map now lies on a table, with counters and staff arrows, and it shows why things happen. You can follow a unit's supplies back to the port, open the sums behind a fight, and see your worst problems in one list. Anything you would rather not manage can go to its staff, so you can choose how much of the war to run yourself.",
    kinds: {
      New: [
        "A live view of the unit you pick, and of what the news is about",
        "Advice from your staff, a to-do list, and the five worst issues",
        "Cards for towns, fights and truck columns, and a log of everything",
        "One panel for a whole group of units, with orders for all of them",
        "Hand units, aircraft, ships and dumps to their staff with T",
        "Second stops, box selection, and double-click for all of a kind",
        "Map layers above the small map: who holds what, terrain, going and supply reach",
        "Pick a unit to see the dumps that feed it, back to the port",
        "Under the hood: the sums of every fight, and every number behind the war",
        "Watch mode, and graphs of the war",
      ],
      Art: [
        "NATO counters and staff arrows on a map table",
        "New land: cliffs, dunes, wadis and surf",
        "New models and battle effects, and a marker over each fight",
        "Convoys at sea, and aircraft that fly the jobs you give them",
        "Clouds, sandstorms, rain and dust",
        "Recorded sound, radio traffic, and units that answer in their own language",
      ],
    },
  },
  {
    version: "0.1",
    date: "2026-12-22",
    title: "First Trucks Ashore",
    summary: "",
    kinds: { New: ["The first campaign, March to June 1941, for either side"] },
  },
];

/** "23 December 2026" */
export const dayOf = (c: Change) =>
  new Date(`${c.date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
/** The kinds that a version has, in the order that players care about. */
export const kindsOf = (c: Change) =>
  KINDS.flatMap((kind) => (c.kinds[kind] ? [{ kind, lines: c.kinds[kind] }] : []));
