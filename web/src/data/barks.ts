// What the men say, in their own language. `tools/barks.mjs` has them spoken, into public/barks.
// A file is called voice-situation-number, so new lines go at the end of their list.

import { OFFICERS } from "./officers.ts";
import type { UnitKind } from "../sim/core.ts";

/** Said on being picked, on orders, or when something happens. */
export type Situation =
  | "picked"
  | "again"
  | "move"
  | "attack"
  | "delegate"
  | "contact"
  | "fight"
  | "winning"
  | "losses"
  | "retreat"
  | "broken"
  | "noFuel"
  | "noWater"
  | "noAmmo"
  | "rest"
  | "arrive"
  | "town";
/** The country that a war is fought in, for lines and sounds that only fit there. */
export type Place =
  | "desert"
  | "jungle"
  | "polder"
  | "river"
  | "steppe"
  | "island"
  | "ridges"
  | "maple"
  | "monsoon"
  | "taiga"
  | "peat"
  | "volcano"
  | "ash"
  | "bocage"
  | "gravel"
  | "upland"
  | "rhineland"
  | "wheatbelt"
  | "stony"
  | "aegean"
  | "hindukush";
/** The words, what they mean in English where they are not, and where they may be said. Without a place, anywhere.
 * "wet" is every place but the two deserts. */
export type Line = [text: string, english?: string, where?: Place | "wet"];
export const fits = ([text, , where]: Line, place: Place) =>
  (!where || where === place || (where === "wet" && place !== "desert" && place !== "gravel")) &&
  !(place === "maple" && LATER.test(text)) &&
  // The wells are empty nowhere in a country of snow and lakes.
  !(place === "taiga" && /Колодцы/.test(text)) &&
  !(place === "peat" && FALKLANDS.test(text)) &&
  !(place === "gravel" && GULF.test(text)) &&
  !(place === "hindukush" && AFGHAN.test(text)) &&
  !(place === "ash" && IWO.test(text)) &&
  !(place === "upland" && FULDA.test(text)) &&
  !(place === "wheatbelt" && WHEAT.test(text));
/** What nobody could say on the Falklands, where there were no lorries. Nobody laughs at conscripts either. */
const FALKLANDS = /pounder|trucks|Driver|scarper|Awfully|Jolly/;
/** What nobody could say in the Gulf in 1991: the things and the enemy of an older war. Nor do they joke there. */
const GULF =
  /Two pounder|Bren|scarper|petrol|pub\?|rations|chute|apple|Germans|dropped us|bazooka|thirty cal|Jeep|canal|clips|bridge|filling station|flags|ditch|Christmas|booby|brew|Kettle|Awfully|Jolly|windmill|tree line|piano/i;
/** What nobody could say in Germany in 1985, in any of the three languages: nor are there jokes in a war at home. */
const FULDA =
  /month.s pay|Monatssold|K rations|Christmas|filling station|dropped us|chute|apple|Germans|thirty cal|bazooka|Jeep|canal|clips|flags|Führerwagen|Tommy|Kameraden|Pak links|schneit|Dosen|Bett|махорка|Шагом|Ни шагу|Колодцы/i;
/** What a Soviet soldier would not have said in Afghanistan: words of 1941. */
const AFGHAN = /махорка|Шагом|Ни шагу|Фриц|немц|танки горят|снег|За Родину|Ура/i;
/** What nobody could say on Iwo Jima, where there were no streets, no canals and no jokes. */
const IWO =
  /month.s pay|Monatssold|K rations|Christmas|filling station|dropped us|chute|apple|Germans|Jeep|canal|bridge|flags|ditch|Off the road|windows|last step|minds|county|自転車|よく眠れる|橋|突撃する|飯にしよう/i;
/** What nobody could say in Western Australia in 1932, to or of an emu. */
const WHEAT = /stretcher|good mates|leave anyone|Town.s ours|Tank.s dry|No horses|holes|Bayonets|buggered/i;
/** What nobody could say in 1931, or in Canada. */
const LATER = /jeep|bazooka|K rations|chute|dropped us|Germans|Bren|Two pounder|windmill/i;
export type Script = Record<Situation, Line[]>;

/** Voices by nation. A unit keeps its voice for the whole war. */
const VOICES = {
  german: ["de1", "de2"],
  westgerman: ["de1", "de2"],
  eastgerman: ["de2"],
  italian: ["it1", "it2"],
  commonwealth: ["gb1", "gb2"],
  british: ["gb1", "gb2"],
  australian: ["au1"],
  indian: ["in1"],
  polish: ["pl1"],
  japanese: ["jp1"],
  american: ["us1", "us2"],
  chinese: ["cn1"],
  soviet: ["ru1"],
  // The Indian National Army.
  ina: ["in1"],
  northkorean: ["ko1"],
  southkorean: ["ko1"],
  finnish: ["fi1"],
  french: ["fr1"],
  // One voice in standard Arabic, which every one of these armies understands.
  iraqi: ["ar1"],
  egyptian: ["ar1"],
  syrian: ["ar1"],
  saudi: ["ar1"],
  kuwaiti: ["ar1"],
  // He speaks as in Hanoi, which does not fit the men of the south.
  northvietnamese: ["vi1"],
  nlf: ["none"],
  southvietnamese: ["none"],
  argentine: ["es1"],
  // We have no Greek, Filipino or Turkish voice, nor one from Grenada or Cuba, nor in Pashto or Dari.
  grenadian: ["none"],
  greek: ["none"],
  filipino: ["none"],
  turkish: ["none"],
  mujahideen: ["none"],
  afghan: ["none"],
  // Our Chinese voice says "sir" and "brothers", as in the army of 1938. That does not fit the men of 1950.
  volunteer: ["none"],
  // They drum and they grunt, but not when asked.
  emu: ["none"],
};
/** Some units of the Commonwealth say who they are only by the start of their key. */
const ABROAD: Record<string, string[]> = { aus: ["au1"], indian: ["in1"], polish: ["pl1"], south: ["za1"] };
export const voicesOf = ({ key, nation, people }: Pick<UnitKind, "key" | "nation" | "people">) =>
  ABROAD[key.replace(/\d+$/, "")] ?? VOICES[people as keyof typeof VOICES] ?? VOICES[nation];

const SILENT: Script = {
  picked: [],
  again: [],
  move: [],
  attack: [],
  delegate: [],
  contact: [],
  fight: [],
  winning: [],
  losses: [],
  retreat: [],
  broken: [],
  noFuel: [],
  noWater: [],
  noAmmo: [],
  rest: [],
  arrive: [],
  town: [],
};
export const BARKS: Record<string, Script> = {
  none: SILENT,
  ...Object.fromEntries(Object.entries(OFFICERS).map(([voice, own]) => [voice, { ...SILENT, ...own }])),
  // A tank officer, dry and tired.
  de1: {
    picked: [
      ["Ich höre.", "I'm listening."],
      ["Hier Gefechtsstand. Kommen.", "Command post here. Go ahead."],
      ["Hier Führerwagen. Was liegt an?", "Command tank here. What's up?"],
    ],
    again: [
      ["Ja, ich höre Sie immer noch.", "Yes, I can still hear you."],
      [
        "Funkdisziplin, bitte. Der Tommy hört mit, und er langweilt sich schon.",
        "Wireless discipline, please. Tommy is listening, and he's getting bored.",
      ],
      [
        "Wenn Sie Sand suchen: Wir hätten da welchen.",
        "If you are looking for sand, we could spare some.",
        "desert",
      ],
      [
        "Wenn Sie Schlamm suchen: Wir hätten da welchen.",
        "If you are looking for mud, we could spare some.",
        "polder",
      ],
    ],
    move: [
      ["Verstanden. Panzer, marsch!", "Understood. Tanks, advance!"],
      ["Motoren an. Wir rollen.", "Engines on. We're rolling."],
      [
        "Wird gemacht. Abstand halten, sonst frisst jeder den Staub.",
        "Will do. Keep your distance, or we all eat dust.",
        "desert",
      ],
      [
        "Wird gemacht. Runter von der Straße, die Jabos sind unterwegs.",
        "Will do. Off the road, the fighter-bombers are about.",
        "polder",
      ],
    ],
    attack: [
      ["Luken dicht. Wir greifen an.", "Close hatches. We're attacking."],
      ["Feind voraus. Breitkeil, marsch!", "Enemy ahead. Wedge formation, advance!"],
    ],
    delegate: [["Gut. Ab hier führe ich selbst.", "Good. From here I lead it myself."]],
    contact: [
      [
        "Achtung! Feindpanzer, zwölf Uhr, achthundert!",
        "Look out! Enemy tanks, twelve o'clock, eight hundred!",
      ],
    ],
    fight: [
      ["Panzergranate! Feuer!", "Armour piercing! Fire!"],
      ["Weiterfahren! Nicht stehen bleiben!", "Keep driving! Don't stop!"],
    ],
    winning: [["Der Tommy weicht aus. Nachstoßen!", "Tommy is pulling back. After him!"]],
    losses: [["Zwo Wagen ausgefallen. Wir halten noch.", "Two tanks out. We are still holding."]],
    retreat: [["Absetzen! Langsam, und Rohre zum Feind.", "Break off! Slowly, and guns to the enemy."]],
    broken: [["Wir sind am Ende. Die Männer können nicht mehr.", "We are finished. The men can do no more."]],
    noFuel: [
      [
        "Kein Tropfen Sprit mehr. Wir sind jetzt ein Bunker.",
        "Not a drop of petrol left. We are a pillbox now.",
      ],
    ],
    noWater: [
      ["Das Wasser ist alle. Schicken Sie Kanister, sofort.", "The water is gone. Send cans, at once."],
    ],
    noAmmo: [["Nur noch fünf Schuss je Wagen.", "Only five rounds left per tank."]],
    rest: [
      ["Motoren aus. Wer kann, schläft unterm Wagen.", "Engines off. Anyone who can, sleep under the tank."],
    ],
    arrive: [
      [
        "Verstärkung zur Stelle. Mein Gott, ist das heiß hier.",
        "Reinforcements reporting. My God, it's hot here.",
        "desert",
      ],
      [
        "Verstärkung zur Stelle. Was davon übrig ist.",
        "Reinforcements reporting. What is left of them.",
        "polder",
      ],
    ],
    town: [
      [
        "Die Stadt ist unser. Zuerst die Brunnen prüfen.",
        "The town is ours. Check the wells first.",
        "desert",
      ],
      [
        "Die Stadt ist unser. Zuerst die Brücke sichern.",
        "The town is ours. Secure the bridge first.",
        "polder",
      ],
    ],
  },
  // A lance corporal from Berlin, never short of a remark.
  de2: {
    picked: [
      ["Zur Stelle!", "Present!"],
      ["Ja, Chef?", "Yes, chief?"],
      ["Wat jibt's denn?", "What's the matter?"],
    ],
    again: [
      ["Mensch, ick steh doch schon.", "Man, I'm already on my feet."],
      [
        "Heute gibt's Alten Mann aus der Dose. Und morgen auch.",
        "Today it's Old Man out of the tin. And tomorrow too. (Italian tinned meat, marked A.M.)",
        "desert",
      ],
      [
        "Die Fliegen hier? Die haben mehr Dienstjahre als ich.",
        "The flies here? They have served longer than I have.",
        "desert",
      ],
      [
        "Meine Mutter denkt, ich lieg am Strand. Stimmt ja auch. Nur das Wasser fehlt.",
        "My mother thinks I'm lying on a beach. True enough. Only the water is missing.",
        "desert",
      ],
      ["Noch 'ne Rübe, und ick wieher.", "One more turnip and I'll start to neigh.", "polder"],
    ],
    move: [
      ["Aufsitzen, Kameraden!", "Mount up, lads!"],
      ["Schon unterwegs. Immer dem Sand nach.", "On our way. Just follow the sand.", "desert"],
      ["Alles klar, es geht los!", "All right, off we go!"],
      ["Schon unterwegs. Immer am Kanal lang.", "On our way. Just along the canal.", "polder"],
    ],
    attack: [
      ["Auf geht's! Kopf runter und durch!", "Here we go! Heads down and through!"],
      ["Sprung auf, marsch, marsch!", "Up and forward, at the double!"],
    ],
    delegate: [["Der Alte übernimmt. Na dann.", "The old man takes over. Well then."]],
    contact: [["Da drüben, Tommys! Deckung!", "Over there, Tommies! Take cover!"]],
    fight: [
      ["Munition! Wo bleibt die Munition?", "Ammunition! Where's that ammunition?"],
      ["Köpfe runter! Pak links!", "Heads down! Anti-tank gun, left!"],
    ],
    winning: [["Sie türmen! Die türmen wirklich!", "They're running! They really are!"]],
    losses: [["Sanitäter! Schnell, hierher!", "Medic! Quick, over here!"]],
    retreat: [["Zurück! Nehmt die Verwundeten mit!", "Back! Take the wounded with you!"]],
    broken: [
      ["Schluss. Wir können nicht mehr. Lasst uns liegen.", "That's it. We can do no more. Let us lie."],
    ],
    noFuel: [
      ["Tank leer. Hat jemand ein Kamel?", "Tank's empty. Has anybody got a camel?", "desert"],
      ["Tank leer. Hat jemand ein Pferd?", "Tank's empty. Has anybody got a horse?", "polder"],
    ],
    noWater: [
      [
        "Feldflasche leer. Sogar der Kaffee ist Staub.",
        "Water bottle's empty. Even the coffee is dust.",
        "desert",
      ],
      [
        "Feldflasche leer. Und ringsum nur Kanäle.",
        "Water bottle's empty. And nothing but canals around us.",
        "polder",
      ],
    ],
    noAmmo: [["Letzter Gurt! Danach werfen wir mit Dosen.", "Last belt! After that we throw tins."]],
    rest: [["Endlich Pause. Weckt mich, wenn's schneit.", "A rest at last. Wake me when it snows."]],
    arrive: [
      [
        "Frisch aus Neapel. Wo ist hier der Schatten?",
        "Fresh from Naples. Where's the shade here?",
        "desert",
      ],
      ["Zur Stelle. Und wo ist hier das Dach?", "Present. And where's the roof here?", "polder"],
    ],
    town: [["Wir sind drin! Gibt's hier ein Bett?", "We're in! Is there a bed here?"]],
  },
  // A captain who has been here since the first war in the desert.
  it1: {
    picked: [
      ["Comandi!", "At your orders!"],
      ["Agli ordini.", "At your service."],
      ["Qui il comando. Dite pure.", "Command here. Go ahead."],
    ],
    again: [
      ["Vi ho sentito. Anche gli inglesi vi hanno sentito.", "I heard you. The English heard you too."],
      ["Ho chiesto carri armati. Mi hanno mandato limoni.", "I asked for tanks. They sent me lemons."],
      [
        "Conosco ogni pietra di questo deserto. Sono tutte uguali.",
        "I know every stone in this desert. They are all the same.",
      ],
    ],
    move: [
      ["Ricevuto. In marcia!", "Received. March!"],
      ["Avanti, ragazzi. Con calma, ma avanti.", "Forward, boys. Easy, but forward."],
      ["Mettete in moto. Si parte.", "Start up. We're leaving."],
    ],
    attack: [
      ["Reparto, all'attacco! Con me!", "Unit, attack! With me!"],
      ["Avanti! Savoia!", "Forward! Savoy! (the old battle cry of the royal army)"],
    ],
    delegate: [["Bene. Da qui ci penso io.", "Good. I'll take care of it from here."]],
    contact: [["Nemico in vista! Pezzi in batteria!", "Enemy in sight! Guns into action!"]],
    fight: [
      ["Fuoco a volontà!", "Fire at will!"],
      ["Tenete la linea! Tenete!", "Hold the line! Hold!"],
    ],
    winning: [["Si ritirano! Bravi, ragazzi, bravi!", "They're withdrawing! Well done, boys!"]],
    losses: [
      ["Abbiamo perso molti uomini. Ma siamo ancora qui.", "We've lost many men. But we are still here."],
    ],
    retreat: [["Ripiegare! In ordine, ripiegare!", "Fall back! In good order, fall back!"]],
    broken: [["I miei uomini hanno dato tutto. Basta.", "My men have given everything. Enough."]],
    noFuel: [["Siamo senza benzina. Fermi come statue.", "We're out of petrol. Still as statues."]],
    noWater: [
      ["Niente acqua per la pasta. Ditelo pure a Roma.", "No water for the pasta. You may tell Rome."],
    ],
    noAmmo: [["Munizioni quasi finite. Contate i colpi.", "Ammunition nearly gone. Count your shots."]],
    rest: [["Riposo. Scrivete a casa, finché si può.", "Stand easy. Write home while you can."]],
    arrive: [["Reparto al completo. Dove ci volete?", "Unit complete. Where do you want us?"]],
    town: [["La città è nostra. Rispettate la gente.", "The town is ours. Respect the people."]],
  },
  // A soldier from Naples who misses his kitchen.
  it2: {
    picked: [
      ["Presente!", "Present!"],
      ["Eccomi, eccomi.", "Here I am, here I am."],
      ["Signorsì!", "Yes, sir!"],
    ],
    again: [
      ["Un momento! L'acqua sta per bollire!", "One moment! The water is about to boil!"],
      [
        "Sabbia nel caffè, sabbia nel pane. Almeno il pepe non serve.",
        "Sand in the coffee, sand in the bread. At least we need no pepper.",
      ],
      [
        "Sulla scatoletta c'è scritto A.M. Nessuno osa chiedere cosa vuol dire.",
        "The tin says A.M. Nobody dares to ask what it stands for.",
      ],
      ["Se mi chiamate ancora, vi faccio mezzo piatto.", "Call me once more and you get half a plate."],
    ],
    move: [
      ["Andiamo, andiamo!", "Let's go, let's go!"],
      ["Si va! E chi si è seduto sulla mia borraccia?", "Off we go! And who sat on my water bottle?"],
      ["Subito! Piedi miei, coraggio.", "At once! Courage, my poor feet."],
    ],
    attack: [
      ["Sotto, ragazzi! Tutti insieme!", "At them, boys! All together!"],
      ["Avanti! E Santa Barbara ci guardi!", "Forward! And Saint Barbara watch over us!"],
    ],
    delegate: [["Comanda lui? Meglio così.", "He's in command? Better that way."]],
    contact: [["Gli inglesi! Laggiù, a destra!", "The English! Over there, on the right!"]],
    fight: [
      ["Spara! Spara! Non ti fermare!", "Shoot! Shoot! Don't stop!"],
      ["Giù la testa! Giù!", "Keep your head down! Down!"],
    ],
    winning: [["Scappano! Mamma mia, scappano!", "They're running! Good heavens, they're running!"]],
    losses: [["Barella! Presto, una barella!", "Stretcher! Quick, a stretcher!"]],
    retreat: [["Indietro! Via, via, indietro!", "Back! Go, go, back!"]],
    broken: [["Non ce la facciamo più. Non ce la facciamo.", "We can't go on. We just can't."]],
    noFuel: [["Serbatoio vuoto. Chi spinge?", "Tank's empty. Who's pushing?"]],
    noWater: [
      [
        "Capitano, è una tragedia: non c'è acqua per la pasta!",
        "Captain, a tragedy: there's no water for the pasta!",
      ],
    ],
    noAmmo: [["Ho tre colpi e un cucchiaio!", "I've got three rounds and a spoon!"]],
    rest: [["Finalmente. Zitti tutti, si cucina.", "At last. Quiet, everyone, we're cooking."]],
    arrive: [["Siamo arrivati! Si mangia?", "We've arrived! Is there food?"]],
    town: [["Una città vera! Con una cucina!", "A real town! With a kitchen!"]],
  },
  // A regular officer who finds it all rather tiresome.
  gb1: {
    picked: [["Hullo. Go ahead, over."], ["Yes, what is it?"], ["Receiving you strength five. Over."]],
    again: [
      ["Still here, old boy. Still sand.", undefined, "desert"],
      ["Do get off the air. Some of us are being shot at."],
      ["Third brew interrupted today. One keeps count."],
      ["I was promised Cairo and a cold bath. I have a tin and a fly.", undefined, "desert"],
      ["Still here, old boy. Still raining.", undefined, "jungle"],
      ["Tomorrow's rain has come early. One must be grateful.", undefined, "polder"],
    ],
    move: [
      ["Will do. Moving now. Out."],
      ["Very good. Driver, advance."],
      ["Right-ho. Off into the blue.", undefined, "desert"],
      ["Right-ho. Off up the road, then.", undefined, "wet"],
    ],
    attack: [["Right, let's get on with it. Advance!"], ["Conform to me. We're going straight in."]],
    delegate: [["Leave it with me. I'll manage."]],
    contact: [
      ["Enemy tanks, one thousand yards, hull down!", undefined, "desert"],
      ["Enemy ahead! Take cover, all of you!", undefined, "wet"],
    ],
    fight: [["Two pounder, traverse left. On! Fire!"], ["Steady. Pick your targets."]],
    winning: [
      ["Jerry's pulling out. Jolly good show!", undefined, "desert"],
      ["They're pulling out. Jolly good show!", undefined, "wet"],
    ],
    losses: [["Losses are heavy. Carrying on."]],
    retreat: [["Pull back, all stations. Make smoke."]],
    broken: [["There's nobody left to send, I'm afraid."]],
    noFuel: [["Bone dry. We shan't move an inch without petrol."]],
    noWater: [
      ["No water. And no tea. It is really quite serious.", undefined, "desert"],
      ["No water, and therefore no tea. Do something.", undefined, "wet"],
    ],
    noAmmo: [["Down to our last few rounds. Do hurry."]],
    rest: [["Stand down. Get your heads down, chaps."]],
    arrive: [
      ["Reporting for duty. Awfully sandy, isn't it?", undefined, "desert"],
      ["Reporting for duty. Awfully damp, isn't it?", undefined, "wet"],
    ],
    town: [["Town's ours. Mind the booby traps."]],
  },
  // A London sergeant, called up twice.
  gb2: {
    picked: [["Sergeant here, sir."], ["What's the flap?"], ["All present and mostly correct, sir."]],
    again: [
      ["Bully beef again, sir. Hot, on account of the sun.", undefined, "desert"],
      ["You could've let the tea brew first, sir."],
      ["That fly's been with us since Benghazi. We've put him on the strength.", undefined, "desert"],
      ["Join the army, see the world, they said. All I've seen is sand.", undefined, "desert"],
      ["Everything I own's gone green, sir. Including the corporal.", undefined, "jungle"],
      ["Holland's very nice, sir. What I've seen of it, lying down.", undefined, "polder"],
      ["Join the army, see the world, they said. All I've seen is mud.", undefined, "wet"],
    ],
    move: [
      ["Right, you lot, on the trucks!"],
      ["Moving, sir. Mind the soft sand!", undefined, "desert"],
      ["Come on, brew's over. Let's be having you!"],
      ["Moving, sir. Mind the ditch!", undefined, "wet"],
    ],
    attack: [["Fix bayonets! Follow me!"], ["Up and at 'em, lads!"]],
    delegate: [["Officer's got it, then. Lord help us."]],
    contact: [
      ["Jerry, half right! Take cover!", undefined, "desert"],
      ["Over there, half right! Take cover!", undefined, "wet"],
    ],
    fight: [["Keep that Bren going!"], ["Get your bleeding heads down!"]],
    winning: [["They've had enough! Look at 'em scarper!"]],
    losses: [["Stretcher bearers! Over here, quick!"]],
    retreat: [["Back to the trucks! Leg it!"]],
    broken: [["The lads are done in, sir. Proper done in."]],
    noFuel: [
      ["Out of petrol, sir. Them flimsy tins leak like a sieve.", undefined, "desert"],
      ["Out of petrol, sir. Not a drop in the can.", undefined, "wet"],
    ],
    noWater: [
      ["Not a drop, sir. We're shaving in last week's tea.", undefined, "desert"],
      ["Water bottles are empty, sir. And it's raining. Typical.", undefined, "wet"],
    ],
    noAmmo: [["Running out of rounds here! Make 'em count!"]],
    rest: [["Kettle on, boots off. Lovely."]],
    arrive: [
      ["Fresh off the boat, sir. Which way's the shade?", undefined, "desert"],
      ["Reporting, sir. Anyone got a dry sock?", undefined, "wet"],
    ],
    town: [["We're in, sir! Anyone seen a pub?"]],
  },
  // A sheep shearer from the outback, impressed by nothing.
  au1: {
    picked: [["Yeah, what's up?"], ["G'day, sir."], ["Ready when you are, cobber."], ["Go on, then."]],
    again: [
      ["Strewth, give it a rest, mate."],
      ["Don't come the raw prawn with me, sir."],
      ["Seen better flies back home. Bigger, too.", undefined, "desert"],
      ["Wouldn't it? Bully beef and biscuits. Again."],
      ["I came for the beach. Nobody said there'd be this much of it.", undefined, "desert"],
      ["Leeches, mate. I've named 'em.", undefined, "jungle"],
    ],
    move: [
      ["Righto, we're off."],
      ["Too right. Grab your gear, boys."],
      ["She'll be right. Moving."],
      ["Shake a leg, you blokes!"],
    ],
    attack: [
      ["Come on, boys, into 'em!"],
      ["Righto, let's have a stoush!"],
      ["Bayonets, fellas. Nice and quiet."],
    ],
    delegate: [["The boss has got it. Fair enough."]],
    contact: [
      ["Fritz, dead ahead! Get down!", undefined, "desert"],
      ["Tanks! Let 'em come, get the ones behind!", undefined, "desert"],
      ["They're in the rubber! Get down!", undefined, "jungle"],
    ],
    fight: [
      ["Give 'em some more!"],
      ["Stay in your holes, boys, and keep shooting!"],
      ["Is that all you've got, Fritz?", undefined, "desert"],
      ["Is that all you've got?", undefined, "jungle"],
    ],
    winning: [["They're clearing out! You beauty!"], ["Fair dinkum, they're running!"]],
    losses: [["We're copping it here! Need a stretcher!"], ["Lost some good mates today."]],
    retreat: [["Pull out, boys! Don't leave anyone!"]],
    broken: [["We're buggered, sir. That's the truth of it."]],
    noFuel: [["Tank's dry. Reckon we walk."]],
    noWater: [
      ["Not a drop left. Dry as a chip.", undefined, "desert"],
      ["Not a drop in the bottles, and rain down me neck.", undefined, "jungle"],
    ],
    noAmmo: [["Nearly out of ammo! Bring us some, quick smart!"]],
    rest: [["Smoko, boys. Ten minutes."]],
    arrive: [
      ["Here we are, then. Where's the blue?", undefined, "desert"],
      ["Righto, the cavalry's here. No horses, but."],
      ["Here we are, then. Where do you want us?", undefined, "jungle"],
    ],
    town: [["Town's ours! First shout's on the brigadier!"]],
  },
  // A senior Indian officer of a cavalry regiment, precise and proud. English, with Hindustani to his men.
  in1: {
    picked: [
      ["Yes, sahib. We are ready."],
      ["Subedar speaking. Go ahead."],
      ["Your orders, sir?"],
      ["Hukum, sahib?", "Your order, sir?"],
    ],
    again: [
      ["You have called four times, sahib. I am still the same man."],
      ["They took our horses and gave us trucks. A horse would find water.", undefined, "desert"],
      ["I have seen Rajputana in June, sir. This is a pleasant spring.", undefined, "desert"],
      ["The cook makes a curry of bully beef. We call it courage."],
      ["The rain here is honest, sahib. It comes every day at four.", undefined, "jungle"],
    ],
    move: [
      ["Very good, sir. Chalo, chalo!", "Very good, sir. Let's go, let's go!"],
      ["Thik hai. We are moving.", "All right. We are moving."],
      ["Start the trucks. Keep well spread."],
      ["At once, sahib."],
    ],
    attack: [
      ["Follow me! For the honour of the regiment!"],
      ["Chalo, bhaiyon! Forward!", "Come on, brothers! Forward!"],
      ["We go in now. Quietly, then all at once."],
    ],
    delegate: [["You may leave this to me, sir."]],
    contact: [
      ["Enemy in front! Take positions!"],
      ["Dushman! On the ridge!", "The enemy! On the ridge!", "desert"],
      ["Dushman! In the trees!", "The enemy! In the trees!", "jungle"],
    ],
    fight: [
      ["Hold your fire. Hold. Now!"],
      ["Stand fast, brothers! Stand fast!"],
      ["Maro! Fire!", "Hit them! Fire!"],
    ],
    winning: [
      ["Shabash! They are breaking!", "Well done! They are breaking!"],
      ["They are going back! Keep on!"],
    ],
    losses: [["We have many wounded, sir. We hold."], ["Good men are lost. The line is not."]],
    retreat: [["Fall back by sections! Cover each other!"]],
    broken: [["The men can do no more, sahib. Nor can I."]],
    noFuel: [
      ["The trucks are dry, sir. A horse is never dry.", undefined, "desert"],
      ["The trucks are dry, sir. It is the only dry thing here.", undefined, "jungle"],
    ],
    noWater: [["Pani khatam. There is no water, sahib.", "Water's finished. There is no water, sir."]],
    noAmmo: [["A few rounds each, sir. We will use them well."]],
    rest: [["Rest now. Make tea. Strong, and sweet."]],
    arrive: [["The brigade has arrived, sir. All present."], ["We are here, sahib. It was a long road."]],
    town: [
      ["The town is taken, sir. Put guards on the wells.", undefined, "desert"],
      ["The town is taken, sir. Put guards on the bridge.", undefined, "jungle"],
    ],
  },
  // From a brigade that walked out of Poland and still means to walk back.
  pl1: {
    picked: [
      ["Rozkaz!", "Yes, sir!"],
      ["Słucham.", "I'm listening."],
      ["Gotowi, panie kapitanie.", "Ready, Captain."],
      ["Tak jest!", "Yes, sir!"],
    ],
    again: [
      ["Słyszałem za pierwszym razem.", "I heard you the first time."],
      ["Do domu daleko. Ale kierunek dobry.", "Home is far away. But the direction is right."],
      [
        "Anglicy dali nam herbatę z mlekiem. I to są sojusznicy.",
        "The English gave us tea with milk. And these are our allies.",
      ],
      [
        "Piasek w butach, piasek w zupie. A gdzie morze?",
        "Sand in my boots, sand in the soup. And where's the sea?",
        "desert",
      ],
      [
        "Skakaliśmy trzy lata na ćwiczeniach. Wreszcie naprawdę.",
        "Three years of practice jumps. At last a real one.",
        "polder",
      ],
    ],
    move: [
      ["Naprzód, marsz!", "Forward, march!"],
      ["Ruszamy, chłopcy.", "We're moving, lads."],
      ["Idziemy. Byle bliżej domu.", "On our way. As long as it's nearer home."],
      ["Rozkaz przyjęty.", "Order received."],
    ],
    attack: [
      ["Do ataku! Naprzód!", "Attack! Forward!"],
      ["Bagnet na broń!", "Fix bayonets!"],
      ["Za mną, chłopcy!", "Follow me, lads!"],
    ],
    delegate: [["Dobrze. Poradzimy sobie sami.", "Good. We'll manage by ourselves."]],
    contact: [
      ["Nieprzyjaciel na wprost!", "Enemy straight ahead!"],
      ["Uwaga! Czołgi z lewej!", "Look out! Tanks on the left!"],
    ],
    fight: [
      ["Ognia! Ognia!", "Fire! Fire!"],
      ["Trzymać się! Ani kroku w tył!", "Hold on! Not one step back!"],
      ["Granaty! Teraz!", "Grenades! Now!"],
    ],
    winning: [
      ["Uciekają! Dalej, dalej!", "They're running! On, on!"],
      ["Dobra robota, chłopcy!", "Good work, lads!"],
    ],
    losses: [
      ["Sanitariusz! Tutaj!", "Medic! Here!"],
      ["Mamy duże straty. Trzymamy się.", "Heavy losses. We're holding on."],
    ],
    retreat: [["Wycofać się! Zabrać rannych!", "Withdraw! Take the wounded!"]],
    broken: [["Nie mamy już sił. Nikt nie ma.", "We have no strength left. Nobody has."]],
    noFuel: [
      ["Brak benzyny. Pójdziemy pieszo, nie pierwszy raz.", "No petrol. We'll walk, not for the first time."],
    ],
    noWater: [["Nie ma wody. Ani kropli.", "There's no water. Not a drop."]],
    noAmmo: [["Kończy się amunicja!", "Ammunition's running out!"]],
    rest: [["Odpoczynek. Kto ma papierosa?", "Rest. Who's got a cigarette?"]],
    arrive: [
      ["Brygada melduje się na rozkaz.", "The brigade reports as ordered."],
      ["Jesteśmy. Gdzie ten front?", "We're here. Where's this front?"],
    ],
    town: [["Miasto zdobyte! Szkoda, że nie Kraków.", "Town taken! Pity it isn't Kraków."]],
  },
  // A farmer from the Karoo, at home in dry country.
  za1: {
    picked: [["Ja, I'm listening."], ["Ready here, sir."], ["Ja, what's it now?"], ["Springboks here, sir."]],
    again: [
      ["Ag, man, leave a fellow in peace.", "Oh, man, leave a fellow in peace."],
      ["My farm's got less rain than this. Not much less."],
      [
        "Send biltong, sir. This bully beef is a sad story.",
        "Send dried meat, sir. This bully beef is a sad story.",
      ],
      ["In the Karoo we'd call this good grazing."],
    ],
    move: [
      ["Right, let's trek."],
      ["Kom, kêrels, we're off!", "Come, lads, we're off!"],
      ["Ja, moving now, sir."],
      ["Load up! Watch out for the dongas!", "Load up! Watch out for the gullies!"],
    ],
    attack: [
      ["Come on, Springboks! At them!"],
      ["Vorentoe, kêrels!", "Forward, lads!"],
      ["Spread out and go in low."],
    ],
    delegate: [["Leave it to me, sir. I know dry country."]],
    contact: [["Panzers! Coming over the rise!"], ["There, by the ridge! Get down!"]],
    fight: [
      ["Keep firing, man! Keep firing!"],
      ["Vasbyt, kêrels! Hold on!", "Bite hard, lads! Hold on!"],
      ["Wait till you see the crosses!"],
    ],
    winning: [["They're turning back! Lekker!", "They're turning back! Lovely!"], ["Ja, look at them trek!"]],
    losses: [["They're hitting us hard, sir!"], ["Stretcher! I've got men down here!"]],
    retreat: [["Back, back! Get to the trucks!"]],
    broken: [["We're finished, sir. There's hardly a man standing."]],
    noFuel: [["No petrol. We need an ox wagon, sir."]],
    noWater: [["No water, sir. Even the Karoo's got a windpump."]],
    noAmmo: [["Ammo's nearly gone here, sir!"]],
    rest: [["Outspan, kêrels. Get a fire going.", "Unharness, lads. Get a fire going."]],
    arrive: [["South Africans here. Where do you want us?"], ["Long trek, sir. Kenya was greener."]],
    town: [["Town's ours, sir. Now, who's got a cold beer?"]],
  },
  // A captain of infantry, clipped and exact.
  jp1: {
    picked: [
      ["こちら中隊長。どうぞ。", "Company commander here. Go ahead."],
      ["準備よし。", "Ready."],
      ["中隊は、いつでも出発できる。", "The company can leave at any time."],
    ],
    again: [
      ["聞こえている。何度も呼ぶな。", "I can hear you. Do not keep calling."],
      ["自転車の方が、よほど静かだ。", "The bicycles are a good deal quieter."],
      ["雨、泥、また雨。よく眠れる。", "Rain, mud, rain again. I sleep well."],
    ],
    move: [
      ["了解した。これより前進する。", "Understood. We advance now."],
      ["前進する。間隔を取れ。", "We advance. Keep your intervals."],
      ["出発。急げ！", "Move out. Hurry!"],
    ],
    attack: [
      ["突撃する！　全員、続け！", "We charge! Everybody, follow me!"],
      ["敵の横へ回れ！　静かに！", "Round their flank! Quietly!"],
    ],
    delegate: [["こちらで指揮を執る。任せてもらおう。", "I take command here. Leave it to me."]],
    contact: [["敵だ！　前方、二百！", "Enemy! Ahead, two hundred!"]],
    fight: [
      ["撃て！　撃ち続けろ！", "Fire! Keep firing!"],
      ["頭を下げろ！　機関銃、前へ出ろ！", "Heads down! Machine gun to the front!"],
    ],
    winning: [["敵が下がるぞ！　追え！", "They are falling back! After them!"]],
    losses: [["負傷者多数。まだ持ちこたえる。", "Many wounded. We are still holding."]],
    retreat: [["下がれ！　負傷者を先に！", "Back! The wounded first!"]],
    broken: [["もう動けない。少し休ませてくれ。", "We cannot go on. Let us rest a little."]],
    noFuel: [["燃料が切れた。歩くしかない。", "The fuel is gone. We shall have to walk."]],
    noWater: [["水がない。水をくれ。", "There is no water. Send water."]],
    noAmmo: [["弾薬がない！　すぐに送ってくれ！", "No ammunition! Send some at once!"]],
    rest: [["しばらく休め。飯にしよう。", "Rest a while. Let us eat."]],
    arrive: [["部隊、到着しました。", "The unit has arrived."]],
    town: [["町を占領した。橋を確保しろ。", "The town is taken. Secure the bridge."]],
  },
  // A regimental officer from the north, steady and wry.
  cn1: {
    picked: [
      ["我在。请讲。", "I'm here. Go ahead."],
      ["听候命令。", "Awaiting orders."],
      ["弟兄们都准备好了。", "The men are all ready."],
    ],
    again: [
      ["听见了，长官，听得很清楚。", "I heard you, sir. Quite clearly."],
      ["稀饭，咸菜，又是稀饭。", "Rice gruel, pickles, and gruel again."],
      ["从北方一路走来，鞋都换了三双。", "We walked here from the north. I'm on my third pair of shoes."],
    ],
    move: [
      ["明白。部队出发！", "Understood. Move out!"],
      ["大家跟上！沿着河边走！", "Keep up! Follow the river!"],
      ["全体前进，保持距离。", "Everybody forward, keep your distance."],
    ],
    attack: [
      ["弟兄们，跟我上！", "Brothers, follow me!"],
      ["上刺刀！冲啊！", "Fix bayonets! Charge!"],
    ],
    delegate: [["这里交给我，您放心。", "Leave this to me. Don't worry."]],
    contact: [["敌人！就在前面！", "Enemy! Right in front!"]],
    fight: [
      ["机关枪！给我压住他们！", "Machine gun! Keep them down!"],
      ["守住！一步也不能退！", "Hold! Not one step back!"],
    ],
    winning: [["他们退了！追上去！", "They're falling back! After them!"]],
    losses: [["伤亡很大，阵地还在。", "Heavy losses. We still have the position."]],
    retreat: [["撤！带上伤员！", "Fall back! Bring the wounded!"]],
    broken: [["弟兄们实在撑不住了。", "The men really can't take any more."]],
    noFuel: [["汽油没了，车动不了。", "No petrol. The trucks can't move."]],
    noWater: [["水喝完了，快送水来。", "The water's finished. Send some quickly."]],
    noAmmo: [["子弹快打光了！", "We're almost out of bullets!"]],
    rest: [["大家原地休息，烧点热水。", "Rest here, everybody. Boil some water."]],
    arrive: [["我部已到达，请指示。", "We have arrived. Awaiting instructions."]],
    town: [["城拿下来了！守好渡口！", "The town is ours! Guard the ferry!"]],
  },
  // A paratroop captain, easy in manner until the shooting starts.
  us1: {
    picked: [["Go ahead."], ["Yes, sir. What do you need?"], ["We're set here."]],
    again: [
      ["Still reading you, sir. Same as a minute ago."],
      ["K rations again. I think this one's cheese."],
      ["They told us we'd be home by Christmas. They didn't say which one."],
    ],
    move: [["Okay, saddle up! Let's go!"], ["Moving out. Keep it spread."], ["Roger. We're on our way."]],
    attack: [["Let's go! Hit 'em fast!"], ["Second platoon, around the left! Move!"]],
    delegate: [["I've got it from here, sir."]],
    contact: [["Contact front! Get down!"]],
    fight: [["Keep that fire going!"], ["Watch the windows! Watch the windows!"]],
    winning: [["They're pulling out! Stay on 'em!"]],
    losses: [["Medic! We need a medic here!"]],
    retreat: [["Fall back! Bring everybody!"]],
    broken: [["My men are all in, sir. They need a rest."]],
    noFuel: [["We're out of gas. Anybody see a filling station?"]],
    noWater: [["Canteens are empty, sir."]],
    noAmmo: [["Running low on ammo! Make it count!"]],
    rest: [["Take ten. Change your socks."]],
    arrive: [["All here, sir. More or less where they dropped us."]],
    town: [["Town's clear! Get some men on that bridge!"]],
  },
  // A sergeant from the Midwest, who has jumped before.
  us2: {
    picked: [["Sergeant here."], ["What's the word, sir?"], ["Ready, sir."]],
    again: [
      ["I heard you, sir. The whole county heard you."],
      ["My chute landed in a canal. I landed in the other one."],
      ["A lady gave me an apple. Best thing in this whole war."],
    ],
    move: [
      ["On your feet! Off the road, use the ditch!"],
      ["You heard the man. Move it!"],
      ["Let's go, before they change their minds."],
    ],
    attack: [["Come on, come on, let's go!"], ["Smoke out! Now go, go!"]],
    delegate: [["The captain's got it. Good enough for me."]],
    contact: [["Germans! Behind the dike!"]],
    fight: [["Get that thirty cal up here!"], ["Bazooka! Where's my bazooka?"]],
    winning: [["Look at 'em go! Don't let up!"]],
    losses: [["We got men down over here!"]],
    retreat: [["Back to the ditch! Go! I'll cover you!"]],
    broken: [["That's it, sir. We got nothing left."]],
    noFuel: [["Jeep's dry, sir. Guess we're infantry again."]],
    noWater: [["No water. Plenty in the canal, if you like cows."]],
    noAmmo: [["I'm down to two clips! Anybody got more?"]],
    rest: [["Smoke 'em if you got 'em."]],
    arrive: [["Reporting in, sir. Watch that last step."]],
    town: [["We got it! Folks are out in the street waving flags!"]],
  },
  // A rifle commander from the Volga, worn out and stubborn.
  ru1: {
    picked: [
      ["Слушаю.", "Listening."],
      ["На связи.", "On the line."],
      ["Командный пункт слушает.", "Command post here."],
    ],
    again: [
      ["Да слышу я, слышу.", "I can hear you, I can hear you."],
      ["Третьи сутки не спим. Говорите.", "We haven't slept for three days. Go on."],
      ["Каша есть, махорка есть. Чего ещё?", "We have porridge and tobacco. What else is there?"],
    ],
    move: [
      ["Есть! Выступаем!", "Yes, sir! We're setting out!"],
      ["Поднимайсь! Шагом марш!", "On your feet! Forward march!"],
      ["Понял. Идём.", "Understood. We're going."],
    ],
    attack: [
      ["За мной! Вперёд!", "Follow me! Forward!"],
      ["В атаку! Не отставать!", "Attack! Keep up!"],
    ],
    delegate: [["Разберусь на месте.", "I'll deal with it on the spot."]],
    contact: [["Противник! Прямо перед нами!", "The enemy! Right in front of us!"]],
    fight: [
      ["Пулемёт, огонь! Огонь!", "Machine gun, fire! Fire!"],
      ["Держаться! Ни шагу назад!", "Hold on! Not a step back!"],
    ],
    winning: [["Отходят! Они отходят!", "They're pulling back! They're pulling back!"]],
    losses: [["Санитара сюда! Быстрее!", "A medic here! Hurry!"]],
    retreat: [["Отходим! Раненых не бросать!", "We're falling back! Don't leave the wounded!"]],
    broken: [["Людей почти не осталось.", "There's hardly anyone left."]],
    noFuel: [["Горючего нет. Машины стоят.", "No fuel. The vehicles are standing still."]],
    noWater: [["Воды нет. Колодцы пустые.", "There's no water. The wells are empty."]],
    noAmmo: [["Патроны кончаются!", "We're running out of rounds!"]],
    rest: [["Привал. Можно курить.", "Halt. You may smoke."]],
    arrive: [["Прибыли в ваше распоряжение.", "We've arrived, at your disposal."]],
    town: [["Город наш! Наш!", "The town is ours! Ours!"]],
  },
};
