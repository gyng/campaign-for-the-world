import type { AIRCRAFT, SHIPS, STAFF_AIR } from "../render/tracks.ts";
type Hull = keyof typeof SHIPS;
type Aircraft = keyof typeof AIRCRAFT;
type Roles = Partial<Record<Aircraft, keyof typeof STAFF_AIR>>;

// Where no staff sign is known, keep the recognition drawing.
export const staff: Record<string, Roles> = {
  german: {
    fighter: "jagd",
    twinFighter: "zerstoerer",
    diveBomber: "stuka",
    levelBomber: "kampf",
    torpedo: "lufttorpedo",
    reconnaissance: "fern",
    transport: "lufttransport",
  },
  japanese: {
    fighter: "ijaFighter",
    levelBomber: "ijaHeavy",
    diveBomber: "ijaLight",
    torpedo: "ijnCarrier",
    flyingBoat: "ijnBoat",
    reconnaissance: "ijaRecon",
  },
  soviet: {
    fighter: "vvsSingleSeat",
    levelBomber: "vvsBomber",
    diveBomber: "vvsBomber",
    torpedo: "vvsBomber",
    reconnaissance: "vvsArmyRecon",
  },
  italian: { reconnaissance: "italianObservation" },
  american: {
    fighter: "usSquadron",
    levelBomber: "usSquadron",
    diveBomber: "usSquadron",
    torpedo: "usSquadron",
    reconnaissance: "usSquadron",
    transport: "usSquadron",
  },
};

// Pedestal. A named ship takes precedence over her class.
export const hulls: Record<string, Record<string, Hull>> = {
  commonwealth: {
    wales: "princeOfWales",
    repulse: "repulse",
    etype: "destroyer",
    vtype: "destroyer",
    stype: "destroyer",
    merchant: "portLine",
    tanker: "ohio",
    cruiser: "nigeria",
    antiaircraft: "cairo",
    destroyer: "penn",
    carrier: "victorious",
    kenya: "kenya",
    manchester: "manchester",
    indomitable: "indomitable",
  },
  italian: {
    Cobalto: "adua",
    Axum: "adua",
    Alagi: "adua",
    "MS 16 and MS 22": "ms",
    "MAS boats": "mas",
  },
};
export const planes: Record<string, Record<string, Aircraft>> = {
  commonwealth: {
    "Brewster Buffalo": "fighter",
    "Sea Hurricane": "fighter",
    Martlet: "fighter",
    Fulmar: "fighter",
  },
  japanese: {
    "G3M 250 kg": "levelBomber",
    "G3M 500 kg": "levelBomber",
    "G3M Type 91": "torpedo",
    "G4M Type 91": "torpedo",
  },
  german: {
    "Ju 88": "levelBomber",
    "Ju 87": "diveBomber",
    "He 111": "torpedo",
    "Bf 109": "fighter",
  },
  italian: {
    "SM.79": "torpedo",
    "SM.84": "torpedo",
    "CR.42": "fighter",
    "MC.202": "fighter",
    "Re.2001": "fighter",
  },
};
// The sea catalogue gives the Axis one flag.
export const raiders = {
  planes: { ...planes.german, ...planes.italian, ...planes.japanese },
  ships: { ...hulls.italian, "I-58": "submarine" } as Record<string, Hull>,
};
export const fleets: Record<string, Record<string, Hull>> = {
  crete: { forced: "lightCruiser", forcec: "lightCruiser", escort: "escort" },
  iwo: { battleships: "battleship", gunboats: "escort", carriers: "carrier" },
  luzon: {
    lingayen: "destroyer",
    cover: "heavyCruiser",
    lamon: "destroyer",
    blockade: "escort",
    submarines: "submarine",
    boats: "torpedoBoat",
    patrol: "torpedoBoat",
  },
  grenada: { guam: "carrier", gunline: "destroyer", independence: "carrier" },
  falklands: { escort: "escort", carriers: "carrier", gunline: "destroyer" },
};
