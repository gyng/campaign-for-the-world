// What the units tell each other over the wireless, in their own language and by the procedure of 1941.
// The recordings in public/traffic are clean. `audio/radio.ts` puts them on the air as they are played.
// A file is called voice-report-number, so new lines go at the end of their list.
import type { Line } from "./barks.ts";
import { OFFICERS_AIR } from "./officers.ts";

/** Each is only sent when it is true of the unit that sends it. */
export type Report =
  | "status"
  | "moving"
  | "contact"
  | "held"
  | "again"
  | "tanks"
  | "heavy"
  | "desperate"
  | "surrounded"
  | "noAmmo"
  | "noFuel"
  | "losses"
  | "falling"
  | "breaks"
  | "town"
  | "raid"
  | "column"
  | "relieved"
  | "arrived";

/** By voice, as in `barks.ts`. Units whose voice is not here keep off the air. */
export const TRAFFIC: Record<string, Partial<Record<Report, Line[]>>> = {
  ...OFFICERS_AIR,
  de1: {
    status: [
      [
        "Adler, hier Falke. Keine besonderen Vorkommnisse. Ende.",
        "Eagle, this is Falcon. Nothing special to report. Out.",
      ],
      [
        "Adler von Falke. Lage unverändert. Viel Staub, kein Feind. Ende.",
        "Eagle from Falcon. Situation unchanged. Plenty of dust, no enemy. Out.",
        "desert",
      ],
      [
        "Adler von Falke. Lage unverändert. Viel Regen, kein Feind. Ende.",
        "Eagle from Falcon. Situation unchanged. Plenty of rain, no enemy. Out.",
        "polder",
      ],
    ],
    moving: [
      [
        "Falke an Adler. Wir treten an. Melde mich vom Ziel. Ende.",
        "Falcon to Eagle. We are setting off. I will report from the objective. Out.",
      ],
      [
        "Hier Falke. Marsch läuft, Sicht schlecht. Kommen.",
        "Falcon here. We are on the march, visibility poor. Over.",
      ],
    ],
    contact: [
      [
        "Adler, Adler, hier Falke. Feindberührung! Ich wiederhole: Feindberührung! Kommen.",
        "Eagle, Eagle, this is Falcon. Contact with the enemy! I repeat, contact! Over.",
      ],
      [
        "Falke an alle. Mündungsfeuer voraus. Gefecht aufgenommen.",
        "Falcon to all stations. Muzzle flashes ahead. We have opened the action.",
      ],
    ],
    heavy: [
      [
        "Hier Falke! Schweres Feuer auf der ganzen Linie! Wir halten noch! Kommen!",
        "Falcon here! Heavy fire all along the line! We are still holding! Over!",
      ],
      [
        "Adler von Falke. Der Gegner greift weiter an. Brauche Artillerie, sofort!",
        "Eagle from Falcon. The enemy keeps attacking. I need artillery, at once!",
      ],
    ],
    desperate: [
      [
        "Adler, hört mich jemand? Hier Falke. Wir halten nicht mehr lange. Kommen, bitte kommen.",
        "Eagle, can anyone hear me? Falcon here. We won't hold much longer. Come in, please come in.",
      ],
      [
        "Falke an Adler. Es sind zu viele. Sagen Sie mir, was ich den Männern sagen soll.",
        "Falcon to Eagle. There are too many. Tell me what I should tell the men.",
      ],
    ],
    surrounded: [
      [
        "Hier Falke. Feind auf allen Seiten. Wir sind eingeschlossen. Ich wiederhole, eingeschlossen!",
        "Falcon here. Enemy on every side. We are surrounded. I repeat, surrounded!",
      ],
    ],
    noAmmo: [
      [
        "Adler von Falke. Munition fast verschossen. Erbitte dringend Nachschub. Kommen.",
        "Eagle from Falcon. Ammunition almost gone. Request supplies urgently. Over.",
      ],
    ],
    noFuel: [
      [
        "Falke an Adler. Betriebsstoff ist zu Ende. Wir stehen. Frage: Wann kommt der Sprit?",
        "Falcon to Eagle. Out of fuel. We are at a standstill. Question: when is the petrol coming?",
      ],
      [
        "Hier Falke. Fahrzeuge trocken, bewegungsunfähig. Kommen.",
        "Falcon here. Vehicles dry, unable to move. Over.",
      ],
    ],
    losses: [
      [
        "Falke an Adler. Hohe Ausfälle. Brauche Sanitäter und Krankenwagen. Kommen.",
        "Falcon to Eagle. Heavy casualties. I need medics and ambulances. Over.",
      ],
    ],
    falling: [
      [
        "Hier Falke. Wir setzen uns ab. Ich wiederhole, wir setzen uns ab!",
        "Falcon here. We are disengaging. I repeat, we are disengaging!",
      ],
      [
        "Adler von Falke. Stellung aufgegeben. Sammeln weiter hinten. Ende.",
        "Eagle from Falcon. Position given up. Rallying further back. Out.",
      ],
    ],
    breaks: [
      [
        "Falke an Adler! Der Gegner geht zurück! Er geht tatsächlich zurück!",
        "Falcon to Eagle! The enemy is falling back! He really is falling back!",
      ],
      [
        "Hier Falke. Gegner geworfen. Feld gehört uns. Kommen.",
        "Falcon here. Enemy thrown back. The field is ours. Over.",
      ],
    ],
    town: [
      [
        "Adler, Adler, hier Falke! Der Ort ist genommen! Ich wiederhole: genommen!",
        "Eagle, Eagle, this is Falcon! The town is taken! I repeat, taken!",
      ],
    ],
    raid: [
      [
        "Fliegeralarm! Hier Falke, Bomben im Abschnitt! Alles in Deckung!",
        "Air raid! Falcon here, bombs in our sector! Everybody take cover!",
      ],
      [
        "Adler von Falke. Feindliche Flieger über uns. Wo sind unsere? Kommen.",
        "Eagle from Falcon. Enemy aircraft above us. Where are ours? Over.",
      ],
    ],
    column: [
      [
        "Falke an Adler. Nachschubkolonne getroffen. Lastwagen brennen. Kommen.",
        "Falcon to Eagle. Supply column hit. Lorries on fire. Over.",
      ],
    ],
    relieved: [
      [
        "Adler, hier Falke. Es ist ruhig geworden. Wir stehen noch. Ende.",
        "Eagle, this is Falcon. It has gone quiet. We are still standing. Out.",
      ],
    ],
    arrived: [
      [
        "Falke meldet sich im Netz. Einsatzbereit. Erbitte Befehle. Kommen.",
        "Falcon joining the net. Ready for action. Request orders. Over.",
      ],
    ],
  },
  de2: {
    status: [
      [
        "Adler, hier Dachs. Alles ruhig. Sand gibt's genug. Ende.",
        "Eagle, this is Badger. All quiet. There's plenty of sand. Out.",
        "desert",
      ],
      [
        "Dachs an Adler. Funkprobe. Eins, zwo, drei. Wie hören Sie mich? Kommen.",
        "Badger to Eagle. Signal check. One, two, three. How do you hear me? Over.",
      ],
      [
        "Adler, hier Dachs. Alles ruhig. Nass, aber ruhig. Ende.",
        "Eagle, this is Badger. All quiet. Wet, but quiet. Out.",
        "polder",
      ],
    ],
    moving: [
      [
        "Hier Dachs. Wir rollen. Bitte nicht mehr anrufen, ich brauch beide Hände. Ende.",
        "Badger here. We're rolling. Please don't call again, I need both hands. Out.",
      ],
    ],
    contact: [
      [
        "Adler von Dachs! Da ist der Tommy! Direkt vor uns! Kommen!",
        "Eagle from Badger! There's Tommy! Right in front of us! Over!",
      ],
      [
        "Hier Dachs. Wir werden beschossen! Gehen in Stellung!",
        "Badger here. We're under fire! Taking up positions!",
      ],
    ],
    heavy: [
      [
        "Dachs an Adler! Die schießen aus allen Rohren! Wo bleibt die Artillerie?",
        "Badger to Eagle! They're firing everything they've got! Where's the artillery?",
      ],
      [
        "Hier Dachs! Einschläge ganz nah! Antenne halb weg! Hören Sie mich noch?",
        "Badger here! Hits very close! Half the aerial is gone! Can you still hear me?",
      ],
    ],
    desperate: [
      [
        "Adler, Adler, bitte kommen! Hier Dachs! Wir brauchen Hilfe! Schnell!",
        "Eagle, Eagle, please come in! Badger here! We need help! Quickly!",
      ],
      [
        "Hier Dachs. Kaum noch einer übrig, der schießen kann. Kommen Sie doch. Bitte.",
        "Badger here. Hardly anyone left who can shoot. Do come. Please.",
      ],
    ],
    surrounded: [
      [
        "Dachs an Adler! Sie sind hinter uns! Überall! Wir kommen hier nicht mehr raus!",
        "Badger to Eagle! They're behind us! Everywhere! We can't get out of here!",
      ],
    ],
    noAmmo: [
      [
        "Hier Dachs. Jeder hat noch ein paar Schuss. Dann ist Schluss. Kommen.",
        "Badger here. Everyone has a few rounds left. Then that's it. Over.",
      ],
      [
        "Dachs an Adler. Munition! Ich brauche Munition, keine Sprüche! Kommen!",
        "Badger to Eagle. Ammunition! I need ammunition, not speeches! Over!",
      ],
    ],
    noFuel: [
      [
        "Adler, hier Dachs. Tanks leer. Wir schieben nicht, das sag ich gleich. Kommen.",
        "Eagle, this is Badger. Tanks empty. We're not pushing, I'll tell you that now. Over.",
      ],
    ],
    losses: [
      [
        "Hier Dachs. Viele Verwundete. Wir haben kein Verbandszeug mehr. Kommen.",
        "Badger here. Many wounded. We have no dressings left. Over.",
      ],
      [
        "Dachs an Adler. Den Leutnant hat's erwischt. Ich hab das Gerät übernommen.",
        "Badger to Eagle. The lieutenant's been hit. I've taken over the set.",
      ],
    ],
    falling: [
      [
        "Dachs an alle! Wir müssen zurück! Alles zurück!",
        "Badger to all stations! We have to go back! Everybody back!",
      ],
    ],
    breaks: [
      [
        "Adler, hier Dachs! Sie laufen! Das glaubt mir keiner, sie laufen!",
        "Eagle, this is Badger! They're running! Nobody will believe me, they're running!",
      ],
      [
        "Hier Dachs. Der Tommy hat genug für heute. Wir auch. Ende.",
        "Badger here. Tommy's had enough for today. So have we. Out.",
      ],
    ],
    town: [
      [
        "Dachs an Adler! Wir sind drin! Wir sind in der Stadt! Kommen!",
        "Badger to Eagle! We're in! We're in the town! Over!",
      ],
      [
        "Hier Dachs. Stadt genommen, und ein Brunnen mit Wasser! Mit Wasser!",
        "Badger here. Town taken, and a well with water in it! Water!",
        "desert",
      ],
      [
        "Hier Dachs. Stadt genommen, und die Brücke steht noch! Sie steht!",
        "Badger here. Town taken, and the bridge is still up! It's up!",
        "polder",
      ],
    ],
    raid: [
      [
        "Hier Dachs! Flieger! Flieger! Runter vom Wagen!",
        "Badger here! Aircraft! Aircraft! Get off the truck!",
      ],
    ],
    column: [
      [
        "Adler von Dachs. Unsere Kolonne hat's erwischt. Heute gibt's nichts zu essen. Kommen.",
        "Eagle from Badger. Our column got hit. Nothing to eat today. Over.",
      ],
      [
        "Dachs an Adler. Schwarzer Rauch über der Nachschubstraße. Kommen.",
        "Badger to Eagle. Black smoke over the supply road. Over.",
      ],
    ],
    relieved: [
      [
        "Hier Dachs. Kein Schuss mehr. Hören Sie das? Gar nichts. Herrlich. Ende.",
        "Badger here. Not another shot. Do you hear that? Nothing at all. Marvellous. Out.",
      ],
    ],
    arrived: [
      [
        "Hier Dachs, neu im Netz. Wir sind da. Und wo ist die Oase? Kommen.",
        "Badger here, new on the net. We've arrived. So where's the oasis? Over.",
        "desert",
      ],
      [
        "Hier Dachs, neu im Netz. Wir sind da. Und wo sind die anderen? Kommen.",
        "Badger here, new on the net. We've arrived. So where are the others? Over.",
        "polder",
      ],
    ],
  },
  it1: {
    status: [
      [
        "Aquila, qui Lupo. Nulla da segnalare. Passo e chiudo.",
        "Eagle, this is Wolf. Nothing to report. Over and out.",
      ],
      [
        "Lupo ad Aquila. Situazione invariata. Il nemico non si vede. Passo.",
        "Wolf to Eagle. Situation unchanged. No sign of the enemy. Over.",
      ],
    ],
    moving: [
      [
        "Qui Lupo. Colonna in movimento. Vi richiamo all'arrivo. Chiudo.",
        "Wolf here. Column on the move. I will call you on arrival. Out.",
      ],
      [
        "Aquila da Lupo. Si marcia. Terreno difficile, morale buono. Passo.",
        "Eagle from Wolf. We are marching. Hard going, spirits good. Over.",
      ],
    ],
    contact: [
      [
        "Aquila, Aquila, qui Lupo! Contatto col nemico! Ripeto, contatto col nemico! Passo!",
        "Eagle, Eagle, this is Wolf! Contact with the enemy! I repeat, contact! Over!",
      ],
      [
        "Lupo ad Aquila. Siamo sotto tiro. Apriamo il fuoco. Passo.",
        "Wolf to Eagle. We are being shot at. Opening fire. Over.",
      ],
    ],
    heavy: [
      [
        "Qui Lupo! Fuoco intenso su tutta la linea! Teniamo! Per ora teniamo!",
        "Wolf here! Heavy fire along the whole line! We're holding! For now we're holding!",
      ],
      [
        "Aquila da Lupo. Insistono. Chiedo il tiro dell'artiglieria. Subito! Passo!",
        "Eagle from Wolf. They keep coming. I request artillery fire. At once! Over!",
      ],
    ],
    desperate: [
      [
        "Aquila, rispondete. Qui Lupo. Non possiamo resistere ancora per molto. Rispondete, vi prego.",
        "Eagle, answer. Wolf here. We cannot resist much longer. Answer, I beg you.",
      ],
      [
        "Lupo ad Aquila. Ho pochi uomini, e sono stanchi. Mandate qualcuno. Chiunque.",
        "Wolf to Eagle. I have few men, and they are tired. Send somebody. Anybody.",
      ],
    ],
    surrounded: [
      [
        "Qui Lupo. Siamo circondati. Nemici su ogni lato. Ripeto, circondati. Passo.",
        "Wolf here. We are surrounded. Enemy on every side. I repeat, surrounded. Over.",
      ],
    ],
    noAmmo: [
      [
        "Aquila da Lupo. Munizioni agli sgoccioli. Senza rifornimento, tacciono i pezzi. Passo.",
        "Eagle from Wolf. Down to the last of the ammunition. Without supplies the guns fall silent. Over.",
      ],
    ],
    noFuel: [
      [
        "Lupo ad Aquila. Carburante finito. Siamo fermi dove siamo. Passo.",
        "Wolf to Eagle. Out of fuel. We are stuck where we are. Over.",
      ],
      [
        "Qui Lupo. Aspettiamo la benzina. Aspettiamo da un pezzo. Passo.",
        "Wolf here. We are waiting for petrol. We have been waiting a good while. Over.",
      ],
    ],
    losses: [
      [
        "Aquila, qui Lupo. Perdite gravi. Servono medici e barelle. Passo.",
        "Eagle, this is Wolf. Heavy losses. We need doctors and stretchers. Over.",
      ],
    ],
    falling: [
      [
        "Qui Lupo. Ripieghiamo. Ripeto, ripieghiamo, in ordine. Passo.",
        "Wolf here. We are falling back. I repeat, falling back, in good order. Over.",
      ],
      [
        "Lupo ad Aquila. Abbiamo lasciato la posizione. Mi dispiace. Chiudo.",
        "Wolf to Eagle. We have left the position. I am sorry. Out.",
      ],
    ],
    breaks: [
      [
        "Aquila da Lupo! Il nemico si ritira! Ce l'abbiamo fatta! Passo!",
        "Eagle from Wolf! The enemy is withdrawing! We've done it! Over!",
      ],
      [
        "Qui Lupo. Nemico respinto. I ragazzi sono stati magnifici. Passo.",
        "Wolf here. Enemy driven off. The boys were magnificent. Over.",
      ],
    ],
    town: [
      [
        "Aquila, Aquila, qui Lupo! La città è presa! Ripeto, la città è presa!",
        "Eagle, Eagle, this is Wolf! The town is taken! I repeat, the town is taken!",
      ],
    ],
    raid: [
      [
        "Allarme aereo! Qui Lupo, bombe sulla zona! Tutti al riparo!",
        "Air raid! Wolf here, bombs on our area! Everyone take cover!",
      ],
      [
        "Lupo ad Aquila. Aerei nemici sopra di noi. Mandate i caccia! Passo!",
        "Wolf to Eagle. Enemy aircraft above us. Send the fighters! Over!",
      ],
    ],
    column: [
      [
        "Aquila da Lupo. Hanno colpito la colonna dei rifornimenti. Camion in fiamme. Passo.",
        "Eagle from Wolf. They have hit the supply column. Lorries in flames. Over.",
      ],
    ],
    relieved: [
      [
        "Qui Lupo. Il fuoco è cessato. Siamo ancora al nostro posto. Passo.",
        "Wolf here. The firing has stopped. We are still at our post. Over.",
      ],
    ],
    arrived: [
      [
        "Lupo ad Aquila. Reparto in linea e pronto. Attendo ordini. Passo.",
        "Wolf to Eagle. Unit in the line and ready. Awaiting orders. Over.",
      ],
    ],
  },
  it2: {
    status: [
      [
        "Aquila, qui Grillo. Tutto tranquillo. Troppo tranquillo. Passo.",
        "Eagle, this is Cricket. All quiet. Too quiet. Over.",
      ],
      [
        "Grillo ad Aquila. Prova radio. Uno, due, tre. Mi sentite? Passo.",
        "Cricket to Eagle. Radio check. One, two, three. Do you hear me? Over.",
      ],
    ],
    moving: [
      [
        "Qui Grillo. Siamo partiti. Polvere dappertutto, non vedo neanche la radio. Passo.",
        "Cricket here. We've set off. Dust everywhere, I can't even see the radio. Over.",
      ],
    ],
    contact: [
      [
        "Aquila! Aquila! Qui Grillo! Il nemico è qui davanti! Passo!",
        "Eagle! Eagle! Cricket here! The enemy is right in front of us! Over!",
      ],
      [
        "Grillo ad Aquila! Ci sparano addosso! Ripeto, ci sparano addosso!",
        "Cricket to Eagle! They're shooting at us! I repeat, they're shooting at us!",
      ],
    ],
    heavy: [
      [
        "Qui Grillo! Cadono colpi dappertutto! Dov'è la nostra artiglieria?",
        "Cricket here! Shells falling everywhere! Where's our artillery?",
      ],
      [
        "Aquila da Grillo! Arrivano ancora! Ancora! Fate qualcosa! Passo!",
        "Eagle from Cricket! They're coming again! Again! Do something! Over!",
      ],
    ],
    desperate: [
      [
        "Aquila, vi prego, rispondete! Qui Grillo! Non ce la facciamo da soli!",
        "Eagle, please, answer! Cricket here! We can't do it alone!",
      ],
      [
        "Qui Grillo. Siamo rimasti in pochi. Se mi sentite, sbrigatevi. Vi prego.",
        "Cricket here. There are only a few of us left. If you can hear me, hurry. Please.",
      ],
    ],
    surrounded: [
      [
        "Grillo ad Aquila! Sono anche dietro di noi! Siamo chiusi! Siamo chiusi dentro!",
        "Cricket to Eagle! They're behind us too! We're trapped! We're trapped in here!",
      ],
    ],
    noAmmo: [
      [
        "Qui Grillo. Le casse sono vuote. Vuote! Mandate munizioni! Passo!",
        "Cricket here. The crates are empty. Empty! Send ammunition! Over!",
      ],
      [
        "Aquila da Grillo. Pochi colpi a testa. Poi tiriamo sassi. Passo.",
        "Eagle from Cricket. A few rounds each. After that we throw stones. Over.",
      ],
    ],
    noFuel: [
      [
        "Grillo ad Aquila. Niente benzina. I camion sono buoni solo per l'ombra. Passo.",
        "Cricket to Eagle. No petrol. The lorries are only good for shade. Over.",
      ],
    ],
    losses: [
      [
        "Qui Grillo. Tanti feriti. Tanti. Mandate le ambulanze. Passo.",
        "Cricket here. Many wounded. So many. Send the ambulances. Over.",
      ],
      [
        "Aquila da Grillo. Il tenente è ferito. Adesso alla radio ci sono io.",
        "Eagle from Cricket. The lieutenant is wounded. I'm on the radio now.",
      ],
    ],
    falling: [
      [
        "Grillo ad Aquila! Torniamo indietro! Non sparate, siamo noi! Siamo noi!",
        "Cricket to Eagle! We're coming back! Don't shoot, it's us! It's us!",
      ],
    ],
    breaks: [
      [
        "Aquila, qui Grillo! Se ne vanno! Se ne vanno davvero! Evviva!",
        "Eagle, this is Cricket! They're leaving! They're really leaving! Hurray!",
      ],
      [
        "Qui Grillo. Li abbiamo respinti. Mi tremano ancora le mani. Passo.",
        "Cricket here. We drove them off. My hands are still shaking. Over.",
      ],
    ],
    town: [
      [
        "Aquila da Grillo! Siamo in città! C'è una piazza! C'è perfino un bar!",
        "Eagle from Cricket! We're in the town! There's a square! There's even a café!",
      ],
      [
        "Grillo ad Aquila! Città presa! Suonano le campane! No, è la mia testa!",
        "Cricket to Eagle! Town taken! The bells are ringing! No, that's my head!",
      ],
    ],
    raid: [
      [
        "Qui Grillo! Aerei! Aerei! A terra! Tutti a terra!",
        "Cricket here! Aircraft! Aircraft! Get down! Everybody down!",
      ],
    ],
    column: [
      [
        "Grillo ad Aquila. La colonna brucia. Addio rancio. Passo.",
        "Cricket to Eagle. The column is burning. There goes our food. Over.",
      ],
      [
        "Qui Grillo. Fumo nero sulla pista dei rifornimenti. Passo.",
        "Cricket here. Black smoke on the supply track. Over.",
      ],
    ],
    relieved: [
      [
        "Aquila, qui Grillo. Hanno smesso. Siamo vivi! Ditelo a mia madre. Passo.",
        "Eagle, this is Cricket. They've stopped. We're alive! Tell my mother. Over.",
      ],
    ],
    arrived: [
      [
        "Qui Grillo, siamo arrivati. Qualcuno ci dice dove siamo? Passo.",
        "Cricket here, we've arrived. Will somebody tell us where we are? Over.",
      ],
    ],
  },
  gb1: {
    status: [
      ["Hullo Rono, Kela calling. Nothing to report. Repeat, nothing to report. Over."],
      ["Kela to Rono. No change here. Flies in strength, otherwise quiet. Off.", undefined, "desert"],
      ["Kela to Rono. No change here. Rain in strength, otherwise quiet. Off.", undefined, "wet"],
    ],
    moving: [
      ["Hullo Rono, Kela calling. Moving off now. Will report when in position. Off."],
      ["Kela to all stations. Keep station on me, and keep off the air. Over."],
    ],
    contact: [
      ["Hullo Rono, Kela calling. Enemy in front of me. Am engaging. Repeat, engaging. Over."],
      ["Kela to Rono. We've bumped them. Wait. Out."],
    ],
    heavy: [
      ["Hullo Rono, Kela calling. We're getting a fearful pasting here. Still in position. Over."],
      ["Kela to Rono. I must have those guns. Now, if you please! Over!"],
    ],
    desperate: [
      ["Rono, Rono, Kela calling. I can't hold them much longer. Is anybody coming? Over."],
      ["Kela to Rono. There's really very little left of us. I thought you should know."],
    ],
    surrounded: [
      ["Hullo Rono, Kela calling. They're all round us. Every side. We shall stay as long as we can. Over."],
    ],
    noAmmo: [["Hullo Rono, Kela calling. Nearly out of ammunition. I say again, nearly out. Over."]],
    noFuel: [
      ["Kela to Rono. No petrol. We are stationary, and rather conspicuous. Over."],
      ["Hullo Rono, Kela calling. Where is my petrol? Where is my petrol? Over."],
    ],
    losses: [["Kela to Rono. Casualties heavy. I need ambulances up here, quick as you can. Over."]],
    falling: [
      ["Hullo Rono, Kela calling. We are pulling back. Tell the guns it's us. Over."],
      ["Kela to Rono. Position's gone. Rallying behind it. Off."],
    ],
    breaks: [
      ["Hullo Rono, Kela calling! They're going! By God, they're going! Over!"],
      ["Kela to Rono. Enemy driven off. Rather a good day, all told. Off."],
    ],
    town: [["Hullo Rono, Rono, Kela calling. The town is ours! Repeat, the town is ours! Over!"]],
    raid: [
      ["Kela to all stations. Aircraft! Disperse, disperse!"],
      ["Hullo Rono, Kela calling. We are being bombed. Any chance of the Air Force? Over."],
    ],
    column: [["Hullo Rono, Kela calling. Supply column's been hit. Several lorries on fire. Over."]],
    relieved: [["Kela to Rono. It's gone quiet. We're still here, I'm glad to say. Over."]],
    arrived: [
      ["Hullo Rono, Kela calling. Reporting on your net for the first time. Ready for orders. Over."],
    ],
  },
  gb2: {
    status: [
      ["Hullo Rono, Duma calling. All quiet, sir. Brew's on. Over."],
      ["Duma to Rono. Testing set. One, two, three, four. How d'you hear me? Over."],
    ],
    moving: [
      ["Hullo Rono, Duma calling. On the move, sir. Can't see a thing for dust. Off.", undefined, "desert"],
      ["Hullo Rono, Duma calling. On the move, sir. Up to the axles in it. Off.", undefined, "wet"],
    ],
    contact: [
      ["Hullo Rono, Duma calling! Enemy ahead! They've seen us and all! Over!"],
      ["Duma to Rono! We're being shot at! Going to ground! Over!"],
    ],
    heavy: [
      ["Rono, this is Duma! They're chucking everything at us! Still here! Over!"],
      ["Duma to Rono! Say again! Can't hear you for the shells! Say again! Over!"],
    ],
    desperate: [
      ["Rono, for God's sake, come in! Duma here! We need help up here! Over!"],
      ["Duma to Rono. Hardly any of us left on our feet. Hurry up, sir. Please."],
    ],
    surrounded: [["Rono, Duma calling! They're behind us! They're everywhere! There's no way out!"]],
    noAmmo: [
      ["Hullo Rono, Duma calling. We're scraping the bottom of the boxes, sir. Send ammo. Over."],
      ["Duma to Rono! Ammo! Ammo! Never mind the rations, ammo! Over!"],
    ],
    noFuel: [["Hullo Rono, Duma calling. Tanks are dry. We're going nowhere, sir. Over."]],
    losses: [
      ["Duma to Rono. Lot of wounded here. We're out of dressings. Over."],
      ["Hullo Rono, Duma calling. Mr. Harris is hit. I've got the set now, sir. Over."],
    ],
    falling: [["Duma to Rono! We're coming back! Don't shoot, it's us! Over!"]],
    breaks: [
      ["Rono! Rono! Duma here! They've packed it in! They're off! Over!"],
      ["Hullo Rono, Duma calling. Saw 'em off, sir. Don't ask me how. Over."],
    ],
    town: [
      ["Rono, Duma calling! We're in the town, sir! We're in the ruddy town! Over!"],
      ["Duma to Rono. Town's ours. Somebody's found a piano, sir. Over."],
    ],
    raid: [["Aircraft! Aircraft! Duma to all stations, get out of the trucks!"]],
    column: [
      ["Hullo Rono, Duma calling. That was our supper, sir. The whole column's alight. Over."],
      ["Duma to Rono. Black smoke over the supply track. Looks like ours. Over."],
    ],
    relieved: [["Hullo Rono, Duma calling. They've stopped. Blimey. They've actually stopped. Over."]],
    arrived: [["Hullo Rono, Duma calling. We've arrived, sir. Wherever this is. Over."]],
  },
  au1: {
    status: [
      ["Hullo Rono, Toby calling. Nothing doing here. Over."],
      ["Toby to Rono. All quiet. Even the flies are having a lie-down. Off.", undefined, "desert"],
      ["Hullo Rono, Toby calling. Just checking you blokes are still awake. Over."],
    ],
    moving: [
      ["Hullo Rono, Toby calling. We're on our way. Off."],
      ["Toby to Rono. Moving up now. Tell the cook to save us some. Off."],
    ],
    contact: [
      ["Hullo Rono, Toby calling! We've run into 'em! Good and proper! Over!"],
      ["Toby to Rono. Enemy out front. Boys are having a crack at 'em. Over."],
      ["Rono, this is Toby! They're shooting at us! Over!"],
    ],
    heavy: [
      ["Toby to Rono! We're copping a hell of a hiding here! Not shifting, but! Over!"],
      ["Rono! Rono! Get those guns going, will you? They're still coming! Over!"],
      ["Hullo Rono, Toby calling. It's raining iron up here. Still holding. Over."],
    ],
    desperate: [
      ["Rono, come in, for God's sake! We can't hold this lot on our own! Over!"],
      ["Toby to Rono. There's not many of us left, mate. If you're coming, come now."],
      ["Hullo Rono? Rono? Is there anybody there? Toby calling. Anybody."],
    ],
    surrounded: [
      ["Toby to Rono! They're all round us! Front, back and sideways! Over!"],
      ["Hullo Rono, Toby calling. We're cut off. We'll hang on. Don't be long. Over."],
    ],
    noAmmo: [
      ["Hullo Rono, Toby calling. We're just about out of ammo. Get some up here! Over!"],
      ["Toby to Rono. Counting rounds here, and it's not taking long. Over."],
    ],
    noFuel: [
      ["Toby to Rono. No petrol. Trucks are finished till you send some. Over."],
      ["Hullo Rono, Toby calling. Dry tanks. You couldn't pass the hat round for a few gallons? Over."],
    ],
    losses: [
      ["Toby to Rono. We've lost a lot of good blokes. Need stretchers. Over."],
      ["Hullo Rono, Toby calling. The skipper's down. I'm on the set now. Over."],
    ],
    falling: [
      ["Toby to Rono! Pulling back! Hold your fire, it's us! Over!"],
      ["Hullo Rono, Toby calling. We've had to give it away. Coming back. Over."],
    ],
    breaks: [
      ["Rono! Toby here! They're going for their lives! You ought to see it! Over!"],
      ["Toby to Rono. They've had enough. Stopped 'em cold. Over."],
    ],
    town: [
      ["Rono! Rono! Toby calling! We're in! The town's ours! You little beauty!"],
      ["Hullo Rono, Toby calling. Town's taken. Pub's shut. Over."],
    ],
    raid: [
      ["Planes! Planes! Toby to all stations, get your heads down!"],
      ["Hullo Rono, Toby calling. We're being bombed again. Where's the Air Force? Over."],
    ],
    column: [
      ["Hullo Rono, Toby calling. They got the supply trucks. Burning like billy-o. Over."],
      ["Toby to Rono. Column's been hit. There goes the tucker. Over."],
    ],
    relieved: [
      ["Toby to Rono. She's gone quiet. We're still here. Over."],
      ["Hullo Rono, Toby calling. They've knocked off for now. So will we. Over."],
    ],
    arrived: [["Hullo Rono, Toby calling. New mob here, all present. Where's the war? Over."]],
  },
  in1: {
    status: [
      ["Hullo Rono, Mavo calling. All is quiet on our front, sahib. Over."],
      ["Mavo to Rono. No movement. The sentries are awake. So am I. Off."],
      ["Hullo Rono, Mavo calling. Testing. I hear you clearly. Do you hear me? Over."],
    ],
    moving: [
      ["Hullo Rono, Mavo calling. We are on the move. I will report on arrival. Off."],
      ["Mavo to Rono. The column is moving, well spread out. Off."],
    ],
    contact: [
      ["Hullo Rono, Mavo calling. We have met the enemy. We are engaging. Over."],
      ["Mavo to Rono! Enemy in front! We are under fire! Over!"],
      ["Rono, this is Mavo. It has begun, sir. Wait for my report. Out."],
    ],
    heavy: [
      ["Mavo to Rono! Very heavy fire! We are holding the line! Over!"],
      ["Hullo Rono, Mavo calling. They come again and again. We need the guns, sir! Over!"],
      ["Rono, this is Mavo. We have stopped them so far. They are not finished. Over."],
    ],
    desperate: [
      ["Rono, Rono, please answer! Mavo calling! We cannot hold much longer! Over!"],
      ["Mavo to Rono. We are few now, sahib. We will stay until you come. Please come."],
      ["Hullo Rono, Mavo calling. If you hear me, send help. If not, tell them we stood."],
    ],
    surrounded: [
      ["Mavo to Rono! The enemy is on every side! We are cut off! Over!"],
      ["Hullo Rono, Mavo calling. We are surrounded. Nobody has asked to leave. Over."],
    ],
    noAmmo: [
      ["Hullo Rono, Mavo calling. Ammunition is nearly finished. Send more at once. Over."],
      ["Mavo to Rono. A few rounds for each man, sir. No more. Over."],
    ],
    noFuel: [
      ["Mavo to Rono. We have no petrol, sahib. The trucks cannot move. Over."],
      ["Hullo Rono, Mavo calling. We are waiting for petrol. We are patient, but not for ever. Over."],
    ],
    losses: [
      ["Mavo to Rono. We have lost many men. Please send ambulances. Over."],
      ["Hullo Rono, Mavo calling. The captain is wounded, sir. I am in command here. Over."],
    ],
    falling: [
      ["Mavo to Rono. We are falling back. The wounded are with us. Over."],
      ["Hullo Rono, Mavo calling. We have left the position. Do not fire on us! Over!"],
    ],
    breaks: [
      ["Rono! Mavo calling! They are running, sahib! They are running! Over!"],
      ["Mavo to Rono. The enemy has withdrawn. The men fought like lions. Over."],
    ],
    town: [
      ["Hullo Rono, Mavo calling! The town is ours, sahib! The town is ours! Shabash!"],
      ["Mavo to Rono. We hold the town. The wells are good. Over.", undefined, "desert"],
    ],
    raid: [
      ["Aircraft! Mavo to all stations! Take cover! Take cover!"],
      ["Hullo Rono, Mavo calling. They are bombing us. Where are our fighters, sir? Over."],
    ],
    column: [
      ["Hullo Rono, Mavo calling. The supply column is hit. I see trucks burning. Over."],
      ["Mavo to Rono. Black smoke on the supply track, sahib. It is our column. Over."],
    ],
    relieved: [
      ["Mavo to Rono. The firing has stopped. We are still here, sahib. Over."],
      ["Hullo Rono, Mavo calling. It is quiet. Thank God, it is quiet. Over."],
    ],
    arrived: [["Hullo Rono, Mavo calling. The brigade is in place, sir. We await your orders. Over."]],
  },
  jp1: {
    status: [
      ["本部、こちら桜。異状なし。終わり。", "Headquarters, this is Cherry. Nothing to report. Out."],
      [
        "桜より本部。雨、強し。敵影なし。終わり。",
        "Cherry to headquarters. Heavy rain. No enemy in sight. Out.",
      ],
    ],
    moving: [["こちら桜。前進を開始する。終わり。", "Cherry here. Beginning our advance. Out."]],
    contact: [
      [
        "本部、本部、こちら桜。敵と接触！　交戦中！",
        "Headquarters, headquarters, this is Cherry. Contact with the enemy! We are engaged!",
      ],
    ],
    heavy: [
      [
        "こちら桜！　敵の砲火、激しい！　陣地は保持している！",
        "Cherry here! Enemy shelling is heavy! We hold the position!",
      ],
      ["桜より本部。砲兵の支援を頼む。急げ！", "Cherry to headquarters. Request artillery support. Hurry!"],
    ],
    desperate: [
      [
        "本部、応答せよ！　こちら桜！　長くは持たん！",
        "Headquarters, answer! This is Cherry! We cannot last long!",
      ],
    ],
    surrounded: [
      [
        "こちら桜。四方に敵。包囲された。繰り返す、包囲された！",
        "Cherry here. Enemy on all sides. We are surrounded. I repeat, surrounded!",
      ],
    ],
    noAmmo: [
      [
        "桜より本部。弾薬、残りわずか。至急、補給を頼む。",
        "Cherry to headquarters. Little ammunition left. Send supplies urgently.",
      ],
    ],
    noFuel: [
      [
        "こちら桜。燃料なし。車両は動けない。どうぞ。",
        "Cherry here. No fuel. The vehicles cannot move. Over.",
      ],
    ],
    losses: [
      [
        "桜より本部。死傷者多数。衛生兵を送ってくれ。",
        "Cherry to headquarters. Many casualties. Send medics.",
      ],
    ],
    falling: [
      [
        "こちら桜。やむなく後退する。繰り返す、後退する。",
        "Cherry here. We are forced to fall back. I repeat, falling back.",
      ],
    ],
    breaks: [
      [
        "本部、こちら桜！　敵が退却を始めた！",
        "Headquarters, this is Cherry! The enemy has begun to retreat!",
      ],
    ],
    town: [
      [
        "本部、本部、こちら桜！　町を占領！　橋は無事だ！",
        "Headquarters, headquarters, this is Cherry! The town is taken! The bridge is intact!",
      ],
    ],
    raid: [["敵機だ！　敵機だ！　全員、伏せろ！", "Enemy aircraft! Enemy aircraft! Everybody down!"]],
    column: [
      [
        "桜より本部。補給の車列がやられた。煙が見える。",
        "Cherry to headquarters. The supply column is hit. I can see smoke.",
      ],
    ],
    relieved: [
      [
        "こちら桜。敵の射撃がやんだ。まだここにいる。終わり。",
        "Cherry here. The enemy has stopped firing. We are still here. Out.",
      ],
    ],
    arrived: [
      [
        "本部、こちら桜。到着した。命令を待つ。どうぞ。",
        "Headquarters, this is Cherry. We have arrived. Awaiting orders. Over.",
      ],
    ],
  },
  cn1: {
    status: [
      ["总部，我是长江。一切正常。完毕。", "Headquarters, this is Long River. All normal. Out."],
      [
        "长江呼叫总部。江面有雾，没有动静。完毕。",
        "Long River calling headquarters. Fog on the river, nothing moving. Out.",
      ],
    ],
    moving: [
      [
        "总部，我是长江。部队已经出发，到达后报告。完毕。",
        "Headquarters, this is Long River. We have set out and will report on arrival. Out.",
      ],
    ],
    contact: [
      [
        "总部，总部，我是长江！发现敌人，已经交火！",
        "Headquarters, headquarters, this is Long River! We have found the enemy and opened fire!",
      ],
    ],
    heavy: [
      [
        "我是长江！敌人炮火很猛！阵地还在我们手里！",
        "Long River here! The enemy's shelling is fierce! We still have the position!",
      ],
      [
        "长江呼叫总部，请求炮兵支援！要快！",
        "Long River calling headquarters. Request artillery support! Be quick!",
      ],
    ],
    desperate: [
      [
        "总部，听到请回答！我是长江！我们快顶不住了！",
        "Headquarters, answer if you hear me! This is Long River! We can't hold much longer!",
      ],
    ],
    surrounded: [
      [
        "我是长江。四面都是敌人，我们被包围了！重复，被包围了！",
        "Long River here. Enemy on all four sides. We are surrounded! I repeat, surrounded!",
      ],
    ],
    noAmmo: [
      [
        "长江呼叫总部，弹药快用完了，请马上补充！",
        "Long River calling headquarters. Ammunition is nearly gone. Resupply at once!",
      ],
    ],
    noFuel: [
      [
        "总部，我是长江。汽油用完了，车队停在路上。请回答。",
        "Headquarters, this is Long River. The petrol is gone and the trucks are standing on the road. Please answer.",
      ],
    ],
    losses: [
      [
        "长江报告，伤亡很重，急需担架和医生。",
        "Long River reporting. Heavy casualties. We badly need stretchers and doctors.",
      ],
    ],
    falling: [
      [
        "总部，我是长江。我们正在后撤，请掩护！",
        "Headquarters, this is Long River. We are falling back. Cover us!",
      ],
    ],
    breaks: [
      [
        "总部！我是长江！敌人退了！敌人退下去了！",
        "Headquarters! This is Long River! The enemy is retreating! They're going back!",
      ],
    ],
    town: [
      [
        "总部，总部！我是长江！城拿下来了！重复，拿下来了！",
        "Headquarters, headquarters! This is Long River! We have the town! I repeat, we have it!",
      ],
    ],
    raid: [["敌机！敌机！全体隐蔽！", "Enemy aircraft! Enemy aircraft! Everybody take cover!"]],
    column: [
      [
        "长江呼叫总部，补给车队被炸，公路上起火了。",
        "Long River calling headquarters. The supply column has been bombed. The road is on fire.",
      ],
    ],
    relieved: [
      [
        "总部，我是长江。枪声停了。我们还在。完毕。",
        "Headquarters, this is Long River. The firing has stopped. We are still here. Out.",
      ],
    ],
    arrived: [
      [
        "总部，我是长江。部队已经到位，请指示。",
        "Headquarters, this is Long River. The unit is in place. Your instructions, please.",
      ],
    ],
  },
  us1: {
    status: [
      ["Able Six, this is Baker Six. All quiet here. Over."],
      ["Able Six, Baker Six. Nothing moving but the windmill. Out.", undefined, "polder"],
    ],
    moving: [["Able Six, this is Baker Six. We are moving up now. Out."]],
    contact: [["Able Six, Baker Six! We've made contact! Exchanging fire! Over!"]],
    heavy: [
      ["Able Six, this is Baker Six! We're taking heavy fire! Still holding! Over!"],
      ["Baker Six to Able Six. I need artillery on that tree line, right now! Over!"],
    ],
    desperate: [["Able Six, come in! This is Baker Six! We can't hold here much longer! Over!"]],
    surrounded: [["Able Six, Baker Six. They're all around us. I say again, all around us. Over."]],
    noAmmo: [["Able Six, this is Baker Six. We are almost out of ammo. Get some up here! Over!"]],
    noFuel: [["Able Six, Baker Six. Vehicles are out of gas. We're stuck here. Over."]],
    losses: [["Able Six, this is Baker Six. I've got a lot of wounded. I need aid men and jeeps. Over."]],
    falling: [["Able Six, Baker Six. We are pulling back. Tell the guns to cover us. Over."]],
    breaks: [["Able Six, this is Baker Six! They're falling back! They're falling back! Over!"]],
    town: [["Able Six, Able Six, this is Baker Six! We have the town! Bridge is in one piece! Over!"]],
    raid: [["Planes! Planes! Baker Six to all stations, hit the ditch!"]],
    column: [["Able Six, Baker Six. Supply column's been hit. Trucks are burning on the highway. Over."]],
    relieved: [["Able Six, this is Baker Six. It's stopped. We're still here. Over."]],
    arrived: [["Able Six, this is Baker Six. On your net and ready to go. Over."]],
  },
  pl1: {
    status: [
      [
        "Orzeł, tu Wisła. Spokój na całym odcinku. Bez odbioru.",
        "Eagle, this is Vistula. All quiet along the sector. Out.",
      ],
    ],
    moving: [
      [
        "Orzeł, tu Wisła. Ruszamy. Zgłoszę się z miejsca. Bez odbioru.",
        "Eagle, this is Vistula. We are moving. I will report from there. Out.",
      ],
    ],
    contact: [
      [
        "Orzeł, tu Wisła! Nieprzyjaciel przed nami! Otwieramy ogień! Odbiór!",
        "Eagle, this is Vistula! Enemy ahead of us! Opening fire! Over!",
      ],
    ],
    heavy: [
      [
        "Tu Wisła! Silny ogień! Trzymamy pozycję! Odbiór!",
        "Vistula here! Heavy fire! We are holding the position! Over!",
      ],
    ],
    desperate: [
      [
        "Orzeł, zgłoś się! Tu Wisła! Długo już nie wytrzymamy! Odbiór!",
        "Eagle, come in! This is Vistula! We won't last much longer! Over!",
      ],
    ],
    surrounded: [
      [
        "Tu Wisła. Są ze wszystkich stron. Jesteśmy okrążeni. Nie poddajemy się. Odbiór.",
        "Vistula here. They are on every side. We are surrounded. We do not surrender. Over.",
      ],
    ],
    noAmmo: [
      [
        "Orzeł, tu Wisła. Kończy się amunicja. Potrzebny zrzut, natychmiast! Odbiór!",
        "Eagle, this is Vistula. Ammunition is running out. We need a drop, at once! Over!",
      ],
    ],
    noFuel: [
      [
        "Orzeł, tu Wisła. Nie mamy paliwa. Stoimy. Odbiór.",
        "Eagle, this is Vistula. We have no fuel. We are standing still. Over.",
      ],
    ],
    losses: [
      [
        "Tu Wisła. Dużo rannych. Potrzebujemy sanitariuszy. Odbiór.",
        "Vistula here. Many wounded. We need medics. Over.",
      ],
    ],
    falling: [
      [
        "Orzeł, tu Wisła. Wycofujemy się. Osłaniajcie nas! Odbiór!",
        "Eagle, this is Vistula. We are withdrawing. Cover us! Over!",
      ],
    ],
    breaks: [
      [
        "Orzeł, tu Wisła! Cofają się! Naprawdę się cofają! Odbiór!",
        "Eagle, this is Vistula! They're pulling back! They really are! Over!",
      ],
    ],
    town: [
      [
        "Orzeł, Orzeł, tu Wisła! Miasto jest nasze! Powtarzam, nasze! Odbiór!",
        "Eagle, Eagle, this is Vistula! The town is ours! I repeat, ours! Over!",
      ],
    ],
    raid: [["Samoloty! Samoloty! Wszyscy kryć się!", "Aircraft! Aircraft! Everybody take cover!"]],
    column: [
      [
        "Orzeł, tu Wisła. Trafili naszą kolumnę. Ciężarówki płoną. Odbiór.",
        "Eagle, this is Vistula. They hit our column. Trucks are burning. Over.",
      ],
    ],
    relieved: [
      [
        "Orzeł, tu Wisła. Ucichło. Jeszcze tu jesteśmy. Bez odbioru.",
        "Eagle, this is Vistula. It has gone quiet. We are still here. Out.",
      ],
    ],
    arrived: [
      [
        "Orzeł, tu Wisła. Jesteśmy na miejscu. Czekamy na rozkazy. Odbiór.",
        "Eagle, this is Vistula. We are in place. Awaiting orders. Over.",
      ],
    ],
  },
  ru1: {
    status: [
      ["Берёза, я Волга. Без перемен. Приём.", "Birch, this is Volga. No change. Over."],
      [
        "Волга вызывает Берёзу. На участке тихо. Приём.",
        "Volga calling Birch. It is quiet in our sector. Over.",
      ],
    ],
    moving: [["Берёза, я Волга. Начали движение. Приём.", "Birch, this is Volga. We are on the move. Over."]],
    contact: [
      [
        "Берёза, Берёза, я Волга! Вижу танки противника!",
        "Birch, Birch, this is Volga! I can see enemy tanks!",
      ],
    ],
    heavy: [
      ["Я Волга! Сильный обстрел! Держимся!", "Volga here! Heavy shelling! We are holding!"],
      [
        "Волга вызывает Берёзу! Нужна артиллерия! Срочно!",
        "Volga calling Birch! We need artillery! Urgently!",
      ],
    ],
    desperate: [
      [
        "Берёза, ответьте! Нас мало! Долго не продержимся!",
        "Birch, answer! There are few of us! We cannot hold for long!",
      ],
    ],
    surrounded: [
      [
        "Я Волга. Дорога перерезана. Мы в окружении. Повторяю, в окружении!",
        "Volga here. The road is cut. We are surrounded. I repeat, surrounded!",
      ],
    ],
    noAmmo: [
      ["Берёза, снаряды на исходе. Пришлите снаряды!", "Birch, we are nearly out of shells. Send shells!"],
    ],
    noFuel: [
      [
        "Я Волга. Горючее кончилось. Стоим в лесу. Приём.",
        "Volga here. The fuel has run out. We are standing in the forest. Over.",
      ],
    ],
    losses: [["Берёза, у нас большие потери. Очень большие.", "Birch, we have heavy losses. Very heavy."]],
    falling: [
      ["Я Волга. Отходим к реке. Прикройте нас!", "Volga here. We are falling back to the river. Cover us!"],
    ],
    breaks: [
      ["Берёза, противник отходит! Преследуем!", "Birch, the enemy is falling back! We are after them!"],
    ],
    town: [
      [
        "Берёза, я Волга! Город взят! Слышите? Город взят!",
        "Birch, this is Volga! The town is taken! Do you hear? The town is taken!",
      ],
    ],
    raid: [["Воздух! Воздух! Самолёты с запада!", "Aircraft! Aircraft! Planes from the west!"]],
    column: [
      [
        "Берёза, колонну разбили на дороге. Машины горят.",
        "Birch, the column was hit on the road. The trucks are burning.",
      ],
    ],
    relieved: [
      [
        "Берёза, я Волга. Прорвались. Мы вышли к своим.",
        "Birch, this is Volga. We broke through. We have reached our own lines.",
      ],
    ],
    arrived: [
      [
        "Берёза, я Волга. Прибыли на место. Ждём приказа.",
        "Birch, this is Volga. We are in place and wait for orders.",
      ],
    ],
  },
};
