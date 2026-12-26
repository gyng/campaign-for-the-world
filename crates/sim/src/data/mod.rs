//! Everything tunable, read from `data/*.toml`. The files are built in, and `load` swaps in others
//! while the program runs, so a new number needs no compiler. Notes on each number are in the files.
pub(crate) mod doc;
use crate::event::{EventRow, Names, Term};
use doc::Doc;
pub(crate) use doc::Table;
use std::cell::Cell;
use std::sync::atomic::{AtomicPtr, Ordering};

/// Files built into the program, one after the other.
macro_rules! files {
    ($($f:literal),*) => { concat!($(include_str!(concat!("../../../../data/", $f, ".toml")), "\n"),*) };
}
/// What every theatre has, unless its own files say otherwise.
const COMMON: &str = files!("rules", "text", "rulesets");
/// The theatres by name, each with its map, its units and its campaigns. A save knows a campaign by its place in
/// this order, so new ones go last.
const THEATRES: [(&str, &str); 24] = [
    (
        "africa",
        files!(
            "africa/theatre",
            "africa/map",
            "africa/units",
            "africa/scenarios",
            "africa/race",
            "africa/compass",
            "africa/crusader",
            "africa/gazala",
            "africa/alamein",
            "africa/skirmish",
            "africa/full",
            "africa/airfields"
        ),
    ),
    (
        "malaya",
        files!(
            "malaya/theatre",
            "malaya/map",
            "malaya/units",
            "malaya/campaign"
        ),
    ),
    (
        "holland",
        files!(
            "holland/theatre",
            "holland/map",
            "holland/units",
            "holland/campaign"
        ),
    ),
    (
        "china",
        files!(
            "china/theatre",
            "china/map",
            "china/units",
            "china/campaign"
        ),
    ),
    (
        "russia",
        files!(
            "russia/theatre",
            "russia/map",
            "russia/units",
            "russia/campaign"
        ),
    ),
    (
        "kyushu",
        files!(
            "kyushu/theatre",
            "kyushu/map",
            "kyushu/units",
            "kyushu/campaign"
        ),
    ),
    (
        "burma",
        files!(
            "burma/theatre",
            "burma/map",
            "burma/units",
            "burma/campaign"
        ),
    ),
    (
        "korea",
        files!(
            "korea/theatre",
            "korea/map",
            "korea/units",
            "korea/campaign"
        ),
    ),
    (
        "canada",
        files!(
            "canada/theatre",
            "canada/map",
            "canada/units",
            "canada/campaign"
        ),
    ),
    (
        "vietnam",
        files!(
            "vietnam/theatre",
            "vietnam/map",
            "vietnam/units",
            "vietnam/campaign"
        ),
    ),
    (
        "finland",
        files!(
            "finland/theatre",
            "finland/map",
            "finland/units",
            "finland/campaign"
        ),
    ),
    (
        "luzon",
        files!(
            "luzon/theatre",
            "luzon/map",
            "luzon/units",
            "luzon/campaign"
        ),
    ),
    (
        "falklands",
        files!(
            "falklands/theatre",
            "falklands/map",
            "falklands/units",
            "falklands/campaign"
        ),
    ),
    (
        "normandy",
        files!(
            "normandy/theatre",
            "normandy/map",
            "normandy/units",
            "normandy/campaign",
            "normandy/airfields"
        ),
    ),
    (
        "gulf",
        files!("gulf/theatre", "gulf/map", "gulf/units", "gulf/campaign"),
    ),
    (
        "fulda",
        files!(
            "fulda/theatre",
            "fulda/map",
            "fulda/units",
            "fulda/campaign"
        ),
    ),
    (
        "island",
        files!(
            "island/theatre",
            "island/map",
            "island/units",
            "island/campaign"
        ),
    ),
    (
        "emu",
        files!("emu/theatre", "emu/map", "emu/units", "emu/campaign"),
    ),
    (
        "cassino",
        files!(
            "cassino/theatre",
            "cassino/map",
            "cassino/units",
            "cassino/campaign"
        ),
    ),
    (
        "crete",
        files!(
            "crete/theatre",
            "crete/map",
            "crete/units",
            "crete/campaign",
            "crete/airfields"
        ),
    ),
    (
        "grenada",
        files!(
            "grenada/theatre",
            "grenada/map",
            "grenada/units",
            "grenada/campaign"
        ),
    ),
    (
        "iwo",
        files!("iwo/theatre", "iwo/map", "iwo/units", "iwo/campaign"),
    ),
    (
        "rhine",
        files!(
            "rhine/theatre",
            "rhine/map",
            "rhine/units",
            "rhine/campaign"
        ),
    ),
    (
        "afghan",
        files!(
            "afghan/theatre",
            "afghan/map",
            "afghan/units",
            "afghan/campaign"
        ),
    ),
];
/// Comes before the name of a theatre in text that has all the files in it.
const MARK: &str = "#### ";
pub const TICK_HZ: f32 = 10.0;
pub const DT: f32 = 1.0 / TICK_HZ;
/// Fuel, ammunition, stores and water, in tons.
pub type Goods = [f32; 4];
pub const FUEL: usize = 0;
pub const AMMO: usize = 1;
pub const STORES: usize = 2;
pub const WATER: usize = 3;

/// A struct whose fields are the keys of a table.
macro_rules! row {
    ($name:ident { $($f:ident: $t:ty),* $(,)? }) => {
        #[derive(Clone, Debug)]
        pub struct $name { $(pub $f: $t),* }
        impl $name {
            fn read(t: &Table) -> Result<$name, String> {
                let row = $name { $($f: t.get(stringify!($f))?),* };
                t.done()?;
                Ok(row)
            }
        }
    };
}

row!(TheatreRow {
    name: String,
    sides: [String; 2],
    flags: [String; 2],
    nations: [String; 2],
    ends: [String; 2],
    days: f32,
    edge: String,
    fleet: bool,
    leader: String,
    regions: [String; 3],
    look: String,
    source: String,
    river: Vec<String>,
});
row!(RulesetRow {
    name: String,
    about: String,
    changes: Vec<String>
});
row!(MapSize {
    west: f32,
    north: f32,
    cols: usize,
    rows: usize,
    km_lon: f32,
    km_lat: f32,
    hex_km: f32
});
row!(Heights {
    step: f32,
    stands: f32,
    rows: Vec<String>
});
row!(Shape { points: Vec<[f32; 2]> });
row!(Ground { kind: String, points: Vec<[f32; 2]> });
// Country that a side does not go into. See `Game::barred`.
row!(ClosedRow { side: usize, points: Vec<[f32; 2]> });
row!(Loyalty {
    drift: f32,
    town: f32,
    here: f32,
    near: i32,
    calm: f32,
    strangers: f32,
    harm: f32,
    wing: f32,
    raid: f32,
    reach: f32,
    wild: f32,
});
row!(Patience {
    side: usize,
    people: String,
    loss: f32,
    stage: f32,
    harm: f32,
});
row!(TownRow {
    name: String,
    at: [f32; 2],
    port: f32,
    levels: f32,
    size: usize,
    streets: usize,
    fort: f32,
    wheat: f32,
    oasis: bool,
    bare: bool,
    empty: bool,
    cellars: f32,
    worth: f32,
});
row!(WayRow { kind: String, stops: Vec<String> });
row!(NameRow {
    text: String,
    kind: String,
    size: f32,
    points: Vec<[f32; 2]>
});
row!(BorderRow {
    kind: String,
    points: Vec<[f32; 2]>
});
row!(SheetRow {
    title: String,
    under: String,
    scale: String,
    corners: [String; 2],
    notes: Vec<String>,
});
row!(Time {
    stage_secs: f32,
    week: u32
});
row!(TerrainRow {
    name: String,
    foot: f32,
    motor: f32,
    wear: f32,
    shift: f32,
    hide: i32,
});
row!(Way {
    road_foot: f32,
    road_motor: f32,
    road_wear: f32,
    track_foot: f32,
    track_motor: f32,
    track_wear: f32,
    cliff_extra: f32,
    cliff_track: f32,
    ski: f32,
});
row!(Ice {
    from: u32,
    reach: u8,
    foot: f32,
    motor: f32,
});
row!(Effort {
    foot: f32,
    motor: f32,
    armour: f32,
    recon: f32,
    march: f32,
    push: f32,
    push_foot: f32,
    tired: f32,
    attack: f32,
    defend: f32,
    break_off: f32,
    engaged: f32,
    yields: f32,
    detach: f32,
    dump: f32,
    rest: f32,
    win: f32,
    best: f32,
    broken: f32,
    floor: f32,
});
row!(Grit {
    on: bool,
    round: f32,
    win: f32,
    most: f32,
    least: f32
});
row!(Handicap {
    losses: f32,
    rest: f32
});
row!(TraitRow {
    name: String,
    about: String,
    ground: Vec<String>,
    there: f32,
    streets: f32,
    attack: f32,
    hold: f32,
    stride: f32,
    rest: f32,
    delay: f32
});
row!(CommandRow {
    delay: [f32; 2],
    rommel_morale: f32,
    rommel_secs: f32,
    groups: usize,
    think_secs: f32,
    garrison: f32,
    nerve: [f32; 2],
    guard: [f32; 2],
    roam: [i32; 2]
});
row!(Fight {
    round_secs: f32,
    men_attack: f32,
    men_defence: f32,
    gun_barrage: f32,
    gun_defence: f32,
    at_gun: f32,
    at_defence: f32,
    car_attack: f32,
    car_defence: f32,
    scale: f32,
    steps: Vec<f32>,
    attacker: Vec<f32>,
    defender: Vec<f32>,
    retreat: Vec<f32>,
    pace: f32,
    double: f32,
    barrage_most: f32,
    tank_kill: f32,
    retreat_cost: f32,
    hold_loss: f32,
    shell: f32,
    front: f32,
    thirsty: f32,
    sight: i32,
    sight_recon: i32,
});
row!(Supply {
    goods: Vec<String>,
    fuel: f32,
    trucks_per: f32,
    ammo: f32,
    stores: f32,
    water: f32,
    pasta: f32,
    pasta_cohesion: f32,
    carry: [f32; 4],
    reach: f32,
    haul: f32,
    draw: f32,
    leak: [f32; 2],
    leak_hot: f32,
    leak_tins: f32,
    dump_town: f32,
    dump_open: f32,
    dumps: usize,
    dump_gap: i32,
    dump_stores: f32,
    capture: [f32; 4],
    lift: f32,
    convoy_effort: f32,
    column: f32,
    load_secs: f32,
    patience: f32,
    caught: f32,
    stock: f32,
    rail: f32,
    trains: [f32; 2],
    drop: f32,
    drop_bad: f32,
    lift_wait: u32,
    beach: f32,
    beach_bad: f32,
    fuel_in: [f32; 2],
    refit: f32,
    drafts: [f32; 2],
    workshop: f32,
    workshop_field: f32,
    ringed: f32,
    pack: [f32; 2],
    starve: [f32; 2],
    parachute: [f32; 2],
    sledges: [i32; 2],
});
row!(RailRow {
    relay: [f32; 2],
    trains: [f32; 2],
    station: usize,
    ride: [f32; 2],
    least: i32,
    ports: bool,
});
row!(Sealift {
    pace: [f32; 2],
    room: f32,
    least: i32,
    beaches: Vec<String>,
    from: [u32; 2],
    islands: bool,
});
// See `tunnel.rs`.
row!(Tunnels {
    pace: [f32; 2],
    lines: Vec<String>,
});
row!(Rear {
    well: f32,
    refill: f32,
    walk: f32,
    feed: f32,
    back: u32,
    train: f32,
});
row!(FleetRow {
    range: i32,
    lake: usize,
    refit: f32,
    harm: f32,
    bombed: f32,
    battery: f32,
});
row!(Seas {
    on: bool,
    reach: i32,
    sight: i32,
    patrol: f32,
    wing: f32,
    transports: f32,
    coast: i32,
    battery: f32,
    at_sea: f32,
    mend: f32,
    round_secs: f32,
    harm: f32,
    bombs: f32,
    breaks: f32,
    sinks: f32,
    dares: f32,
    big: f32,
});
row!(Jump {
    scatter: i32,
    reach: i32,
    harm: f32,
    most: f32,
    arms: f32,
    daze: f32,
    room: f32,
});
row!(Guerrillas {
    on: bool,
    near: i32,
    calm: f32,
    grow: f32,
    falls: f32,
    least: f32,
    eyes: f32,
    often: f32,
    cost: f32,
    cut: f32,
    harm: f32,
    worth: f32,
    bite: f32,
});
row!(WildRow {
    bite: f32,
    feed: f32,
    drink: f32,
    thirst: f32,
    rifles: f32,
    guns: f32,
    burst: f32,
    tire: f32,
    most: f32,
    half: f32,
    scrub: f32,
    aim: [f32; 2],
    steady: f32,
    fright: f32,
    shake: f32,
    bolts: i32,
    splits: f32,
    least: f32,
    jam: f32,
    jam_secs: f32,
    beat: i32,
});
row!(Streets {
    on: bool,
    cover: f32,
    ruins: f32,
    ringed: f32,
    tanks: f32,
    alone: f32,
    choke: f32,
    trap: f32,
    harm: f32,
    tire: f32,
    grip: Vec<f32>,
    hold: f32,
    slip: f32,
    wreck: f32,
    front: f32,
    good: f32,
    poor: f32,
});
row!(Bombing {
    on: bool,
    share: [f32; 2],
    harm: f32,
    shake: f32,
    moving: f32,
    dug: f32,
    town: f32,
    near: i32,
    far: i32,
    deep: f32,
    most: f32,
    wear: f32,
    half: f32,
    mend: f32,
    seek: f32,
});
// The numbers of an air war with airfields. See `skies.rs`.
row!(AirWar {
    on: bool,
    clash: f32,
    maul: f32,
    guard: f32,
    press: f32,
    spoil: f32,
    floor: f32,
    wear: f32,
    fire: f32,
    more: [f32; 2],
    shift: f32,
    near: i32,
    flee: f32,
    ready: f32,
    mend: f32,
    crater: f32,
    grab: f32,
    share: f32,
    harm: f32,
    hunt: f32,
    port: f32,
    burn: f32,
    round: i32,
});
// The aircraft of both sides in a campaign that has airfields: `[sky.CAMPAIGN]`.
row!(SkyRow {
    fighters: [f32; 2],
    bombers: [f32; 2],
    start: [f32; 2],
    fresh: [[f32; 2]; 2],
    worth: [f32; 2],
    reach: [[f32; 2]; 2],
    wing: [f32; 2],
    lane: [f32; 2],
    fire: [f32; 2],
    later: Vec<[f32; 4]>,
});
row!(Heli {
    on: bool,
    lift: f32,
    pace: f32,
    load: f32,
    range: i32,
    fuel: f32,
    rain: f32,
    keep: [f32; 3],
    wear: f32,
    hunted: f32,
    flak: f32,
    saves: f32,
    beds: f32,
    heal: f32,
    risk: f32,
    weight: f32,
    size: f32,
    least: i32,
    spare: f32,
    off: i32,
});
row!(Raiders {
    pace: f32,
    often: f32,
    worth: f32,
    luck: f32,
    harm: f32,
    port: f32,
    leader: f32,
    caught: f32,
    again: u32,
});
row!(Ships {
    landed: f32,
    tripoli: f32,
    risk: [f32; 3],
    relief: f32,
    mend: f32,
    open: [bool; 2],
});
row!(Air {
    strike: f32,
    interdict: f32,
    wreck: f32,
    ships: f32,
    port: f32,
    recon: usize,
    cover: f32,
});
row!(WeatherRow {
    rain_reach: u8,
    storm_cost: f32,
    hot_water: f32,
    hot_wear: f32,
    rain_cost: f32,
    frost: [f32; 2],
    wide: bool
});
row!(Works {
    men: f32,
    lay: f32,
    dummy: f32,
    dig: f32,
    mine_ammo: f32,
    mine_stores: f32,
    dummy_stores: f32,
    fort_stores: f32,
    crossing: f32,
    risk: f32,
    loss: f32,
    wear: f32,
    screen: f32,
    levels: f32,
    shift: Vec<f32>,
    batter: f32,
    poison: f32,
    sweeten: f32,
    patrol: f32,
    patrol_lost: f32,
    patrol_known: f32,
    decoy: f32,
    decoy_stores: f32,
    decoys: usize,
});
row!(Wear { rate: f32 });
row!(TankRow {
    name: String,
    gun: f32,
    armour: f32,
    attack: f32,
    defence: f32,
    fuel: f32,
    wear: f32
});

row!(SceneRow {
    kind: String,
    name: String,
    line: String,
    about: String,
    from: String,
    to: String,
    stages: u32,
    days: f32,
    goal: [String; 2],
    axis: Vec<String>,
    results: Vec<Vec<String>>,
    endings: Vec<String>,
    origin: String,
    rommel: String,
    leads: [Vec<String>; 2],
    rules: String,
    trucks: [f32; 2],
    trucks_new: [f32; 2],
    wings: [usize; 2],
    fixed: Vec<f32>,
    roll: Vec<f32>,
    turns: Vec<u32>,
    weather: [f32; 4],
    seasons: Vec<[f32; 5]>,
    dug: [f32; 2],
    sit: [u32; 2],
    towns: Vec<String>,
    rout: f32,
    computer: bool,
    rebuild: [u32; 2],
    rebuilt: f32,
    home_again: [bool; 2],
    beaten: [Vec<String>; 2],
    gives_up: f32,
    takes_rest: bool,
    one_kind: f32,
    small_port: f32,
    tins: u32,
    build: [u32; 2],
    drive: [u32; 2],
    fit: [f32; 2],
    mines: [Vec<String>; 2],
    forts: [Vec<String>; 3],
    warships: [f32; 2],
    raiders: [usize; 2],
    helis: [f32; 2],
    heli_trucks: f32,
    men: f32,
    flak: [f32; 2],
    tankers: [bool; 2],
});
row!(StockRow {
    side: usize,
    base: String,
    at: String,
    goods: Goods
});

/// One campaign.
#[derive(Clone, Debug)]
pub struct Scenario {
    pub key: String,
    pub row: SceneRow,
    pub stock: Vec<StockRow>,
    /// Towns whose worth, or whose port, is not what the map says: a row of `towns`, and the number.
    pub worth: Vec<(usize, f32)>,
    pub level: Vec<(usize, f32)>,
    /// What each line of `results` asks for, all of it together.
    pub needs: Vec<Vec<Need>>,
    /// Its aircraft, if it has airfields.
    pub sky: Option<SkyRow>,
    /// What the commander of each side is known for: rows of `traits`.
    pub leads: [Vec<usize>; 2],
    /// The ruleset that it is best played by, a row of `rulesets`.
    pub rules: usize,
}
/// One thing that a result asks for.
#[derive(Clone, Debug)]
pub enum Need {
    /// The first side holds so many of these towns, rows of `towns`.
    Towns(usize, Vec<usize>),
    /// One of these conditions of an event is true at the end.
    Facts(Vec<Term>),
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Arm {
    Armour,
    Motor,
    Foot,
    Recon,
}

#[derive(Clone, Debug)]
pub struct UnitRow {
    /// Once in each scenario, not once in the table.
    pub key: String,
    pub scenario: usize,
    pub name: String,
    pub short: String,
    pub side: usize,
    pub nation: String,
    pub arm: Arm,
    pub tank: usize,
    /// Men, tanks, guns, anti-tank guns, armoured cars.
    pub force: [f32; 5],
    pub morale: f32,
    /// Rows of `traits`.
    pub traits: Vec<usize>,
    /// Those of the officer who leads it, which count for this unit alone.
    pub chief: Vec<usize>,
    pub size: f32,
    /// Its effort in a stage against others of its kind. More than 1 is men on bicycles.
    pub stride: f32,
    /// It goes on skis, and deep snow does not hold it up.
    pub skis: bool,
    pub stage: u32,
    /// It comes by air, and waits for the weather.
    pub lift: bool,
    /// Airfields, rows of `towns`: it comes in transport aircraft that land on one that its side holds.
    pub lands: Vec<usize>,
    /// Animals: they need no supplies, hold no ground, and eat wheat. See `wild.rs`.
    pub wild: bool,
    /// The stage in which it is sent to another front, or 0.
    pub leaves: u32,
    /// Points of morale that it lacks until it has trained.
    pub green: f32,
    /// New tanks: from which stage, which, and how many points of them.
    pub rearm: Vec<(u32, usize, f32)>,
    pub at: String,
    /// The town its orders name, a row of `towns`. Only the computer looks at it.
    pub aim: Option<usize>,
    /// Where the computer has it stand: from which stage, and a row of `towns`.
    pub posts: Vec<(Since, usize)>,
    /// It comes only after an event has sent for it, and not before its stage.
    pub waits: bool,
}

/// From when something holds: a stage, or an event, which is a row of `Rules::happenings`.
#[derive(Clone, Copy, Debug)]
pub enum Since {
    Stage(u32),
    Event(usize),
}

/// Warships of one side that keep together. See `squadron.rs`.
#[derive(Clone, Debug)]
pub struct SquadronRow {
    pub key: String,
    /// A row of the theatre's own campaigns.
    pub scenario: usize,
    pub name: String,
    pub short: String,
    pub side: usize,
    /// Points of guns, share of the bombers its flak keeps off, and what it can take.
    pub guns: f32,
    pub flak: f32,
    pub hull: f32,
    /// Hexes in a stage.
    pub speed: f32,
    /// A port, or a point at the edge of the map.
    pub home: String,
    pub stage: u32,
    /// The stage in which it is sent to another sea, or 0.
    pub leaves: u32,
}
impl SquadronRow {
    fn read(t: &Table, scenario: usize, key: String) -> Result<Self, String> {
        let row = Self {
            key,
            scenario,
            name: t.get("name")?,
            short: t.get("short")?,
            side: t.get("side")?,
            guns: t.get("guns")?,
            flak: t.get("flak")?,
            hull: t.get("hull")?,
            speed: t.get("speed")?,
            home: t.get("home")?,
            stage: t.get("stage")?,
            leaves: t.get("leaves")?,
        };
        t.done()?;
        Ok(row)
    }
}

/// A part of the country whose people are for one side or the other. See `loyalty.rs`.
#[derive(Clone, Debug)]
pub struct DistrictRow {
    pub key: String,
    /// A row of the theatre's own campaigns.
    pub scenario: usize,
    pub name: String,
    /// Its middle, or its main town.
    pub at: String,
    /// The share that is for the first side at the start, and the share that it goes back to.
    pub start: f32,
    pub lean: f32,
    /// How many live there, against the others.
    pub people: f32,
}
impl DistrictRow {
    fn read(t: &Table, scenario: usize, key: String) -> Result<Self, String> {
        let row = Self {
            key,
            scenario,
            name: t.get("name")?,
            at: t.get("at")?,
            start: t.get("start")?,
            lean: t.get("lean")?,
            people: t.get("people")?,
        };
        t.done()?;
        Ok(row)
    }
}

/// Guerrillas in one part of the country. See `guerrilla.rs`.
#[derive(Clone, Debug)]
pub struct BandRow {
    pub key: String,
    /// A row of the theatre's own campaigns.
    pub scenario: usize,
    pub name: String,
    /// Whom they help.
    pub side: usize,
    pub at: String,
    /// When they begin, and how much faster than others they grow.
    pub stage: u32,
    pub keen: f32,
}
impl BandRow {
    fn read(t: &Table, scenario: usize, key: String) -> Result<Self, String> {
        let row = Self {
            key,
            scenario,
            name: t.get("name")?,
            side: t.get("side")?,
            at: t.get("at")?,
            stage: t.get("stage")?,
            keen: t.get("keen")?,
        };
        t.done()?;
        Ok(row)
    }
}

/// A place that aircraft fly from. See `skies.rs`.
#[derive(Clone, Debug)]
pub struct FieldRow {
    pub key: String,
    /// A row of the theatre's own campaigns.
    pub scenario: usize,
    pub name: String,
    /// Whoever holds this town has it: a row of `towns`. None is a field beyond the map, which nobody can take.
    pub town: Option<usize>,
    /// For a field beyond the map: whose it is, and where, as a longitude and a latitude.
    pub side: usize,
    pub at: [f32; 2],
    /// Aircraft that it has room for.
    pub room: f32,
    /// The stage in which it is built.
    pub stage: u32,
}
impl FieldRow {
    fn read(
        t: &Table,
        scenario: usize,
        key: String,
        towns: &[(String, TownRow)],
    ) -> Result<Self, String> {
        let town: String = t.get("town")?;
        let row = Self {
            scenario,
            name: t.get("name")?,
            town: towns.iter().position(|(k, _)| *k == town),
            side: t.get("side")?,
            at: t.get("at")?,
            room: t.get("room")?,
            stage: t.get("stage")?,
            key,
        };
        if row.town.is_none() && !town.is_empty() {
            return Err(format!("[airfield] {}: there is no town `{town}`", row.key));
        }
        t.done()?;
        Ok(row)
    }
}

pub struct Rules {
    /// The theatre these are for, its place in the list, and the place of its first campaign among all of them.
    pub key: String,
    pub theatre: usize,
    pub first: usize,
    pub place: TheatreRow,
    /// Which of `rulesets` this is.
    pub ruleset: usize,
    pub rulesets: Vec<RulesetRow>,
    pub map: MapSize,
    pub heights: Heights,
    pub land: Shape,
    pub ground: Vec<Ground>,
    pub cliffs: Vec<Shape>,
    pub wadis: Vec<Shape>,
    pub rivers: Vec<Shape>,
    pub towns: Vec<(String, TownRow)>,
    pub ways: Vec<WayRow>,
    /// Only for the page: what is written on the map, and the margin of the printed one.
    pub names: Vec<NameRow>,
    pub borders: Vec<BorderRow>,
    pub sheet: SheetRow,
    pub time: Time,
    /// In the order of `map::Terrain`.
    pub terrain: Vec<TerrainRow>,
    pub way: Way,
    pub ice: Ice,
    pub effort: Effort,
    pub command: CommandRow,
    pub grit: Grit,
    pub handicap: Handicap,
    pub traits: Vec<(String, TraitRow)>,
    pub fight: Fight,
    pub supply: Supply,
    pub rail: RailRow,
    pub sealift: Sealift,
    pub tunnels: Tunnels,
    pub ships: Ships,
    pub air: Air,
    pub weather: WeatherRow,
    pub wear: Wear,
    pub works: Works,
    pub rear: Rear,
    pub fleet: FleetRow,
    pub seas: Seas,
    pub squadrons: Vec<SquadronRow>,
    pub jump: Jump,
    pub guerrillas: Guerrillas,
    pub bombing: Bombing,
    pub streets: Streets,
    pub wild: WildRow,
    pub heli: Heli,
    pub airwar: AirWar,
    pub airfields: Vec<FieldRow>,
    pub bands: Vec<BandRow>,
    pub loyalty: Loyalty,
    pub patience: Patience,
    pub districts: Vec<DistrictRow>,
    pub closed: Vec<ClosedRow>,
    /// See `event.rs`.
    pub happenings: Vec<EventRow>,
    pub raiders: Raiders,
    pub tanks: Vec<TankRow>,
    /// Of every scenario, the first one's first.
    pub units: Vec<UnitRow>,
    pub scenarios: Vec<Scenario>,
    pub refusals: Vec<String>,
}

pub const TERRAINS: [&str; 14] = [
    "sea", "clear", "gravel", "rough", "mountain", "sand", "marsh", "delta", "cliff", "wadi",
    "jungle", "wood", "paddy", "river",
];

impl Rules {
    /// Days in a stage of a campaign, a row of `scenarios`.
    pub fn days(&self, scenario: usize) -> f32 {
        let own = self.scenarios[scenario].row.days;
        if own > 0.0 {
            own
        } else {
            self.place.days
        }
    }
    fn read(doc: &Doc) -> Result<Rules, String> {
        let one = |name: &str| doc.table(&[name]);
        let all = |group: &str| doc.group(group);
        let tanks = all("tank");
        let scenes = all("scenario");
        let streets = Streets::read(&one("streets")?)?;
        let town = |(key, table): (String, String)| {
            let mut row = TownRow::read(&doc.table(&["town", &table])?)?;
            if !streets.on {
                row.fort += row.cellars;
            }
            Ok((key, row))
        };
        let grit = Grit::read(&one("grit")?)?;
        let traits: Vec<(String, TraitRow)> = all("trait")
            .into_iter()
            .map(|(k, t)| Ok((k, TraitRow::read(&doc.table(&["trait", &t])?)?)))
            .collect::<Result<_, String>>()?;
        if let Some(g) = traits
            .iter()
            .flat_map(|(_, t)| &t.ground)
            .find(|g| !TERRAINS.contains(&&***g))
        {
            return Err(format!("[trait] there is no ground `{g}`"));
        }
        // By rules without them nobody has any.
        let trait_rows = |keys: Vec<String>, table: &str| -> Result<Vec<usize>, String> {
            let row = |key: &String| {
                let at = traits.iter().position(|(k, _)| k == key);
                at.ok_or(format!("[{table}] there is no trait `{key}`"))
            };
            let rows = keys.iter().map(row).collect::<Result<Vec<_>, _>>()?;
            Ok(if grit.on { rows } else { vec![] })
        };
        let towns: Vec<(String, TownRow)> = all("town")
            .into_iter()
            .map(town)
            .collect::<Result<_, String>>()?;
        let row = |table: &str, town: &str| {
            let at = towns.iter().position(|(k, _)| k == town);
            at.ok_or(format!("[{table}] there is no {town}"))
        };
        // Tables that belong to one campaign each: its place in the list, and the key and the whole name of the table.
        let own = |what: &'static str| {
            let all = &all;
            scenes.iter().enumerate().flat_map(move |(i, (scene, _))| {
                let rows = all(&format!("{what}.{scene}")).into_iter();
                rows.map(move |(key, table)| (i, key, table))
            })
        };
        let events: Vec<(usize, String, String)> = own("event").collect();
        let event_row = |scenario: usize, name: &str| {
            let mine = |e: &(usize, String, String)| e.0 == scenario && e.1 == name;
            events.iter().position(mine)
        };
        let units = own("unit").map(|(scenario, key, table)| {
            let t = doc.table(&["unit", &table])?;
            let (kind, tank): (String, String) = (t.get("kind")?, t.get("tank")?);
            let tank_row = |name: &str| {
                let at = tanks.iter().position(|(k, _)| k == name);
                at.ok_or(format!("[{table}] there is no {name}"))
            };
            let rearm = t.get::<Vec<String>>("rearm")?.into_iter().map(|line| {
                let words: Vec<&str> = line.split(' ').collect();
                let bad = || format!("[{table}] `{line}` is not a stage, a tank and its points");
                let [stage, name, points] = words[..] else {
                    return Err(bad());
                };
                Ok((
                    stage.parse().map_err(|_| bad())?,
                    tank_row(name)?,
                    points.parse().map_err(|_| bad())?,
                ))
            });
            let rearm = rearm.collect::<Result<_, String>>()?;
            let row = UnitRow {
                key,
                scenario,
                name: t.get("name")?,
                short: t.get("short")?,
                side: t.get("side")?,
                nation: t.get("nation")?,
                arm: match kind.as_str() {
                    "armour" => Arm::Armour,
                    "motor" => Arm::Motor,
                    "foot" => Arm::Foot,
                    "recon" => Arm::Recon,
                    _ => return Err(format!("[{table}] `{kind}` is not a kind of unit")),
                },
                tank: tank_row(&tank)?,
                force: t.get("force")?,
                morale: t.get("morale")?,
                traits: trait_rows(t.get("traits")?, &table)?,
                chief: trait_rows(t.get("chief")?, &table)?,
                size: t.get("size")?,
                stride: t.get("stride")?,
                skis: t.get("skis")?,
                stage: t.get("stage")?,
                lift: t.get("lift")?,
                lands: {
                    let towns = t.get::<Vec<String>>("lands")?.into_iter();
                    towns
                        .map(|town| row(&table, &town))
                        .collect::<Result<_, String>>()?
                },
                wild: t.get("wild")?,
                leaves: t.get("leaves")?,
                green: t.get("green")?,
                rearm,
                at: t.get("at")?,
                aim: match t.get::<String>("aim")?.as_str() {
                    "" => None,
                    town => Some(row(&table, town)?),
                },
                posts: {
                    let lines = t.get::<Vec<String>>("posts")?.into_iter();
                    let read = |line: String| {
                        let bad =
                            || format!("[{table}] `{line}` is not a stage or an event, and a town");
                        let (stage, town) = line.split_once(' ').ok_or_else(bad)?;
                        let since = match stage.parse() {
                            Ok(stage) => Since::Stage(stage),
                            Err(_) => Since::Event(event_row(scenario, stage).ok_or_else(bad)?),
                        };
                        Ok((since, row(&table, town)?))
                    };
                    lines.map(read).collect::<Result<_, String>>()?
                },
                waits: t.get("waits")?,
            };
            t.done()?;
            Ok(row)
        });
        let units = units.collect::<Result<Vec<_>, String>>()?;
        // What squadrons have in common. Most theatres have none that read it.
        one("squadron")?;
        one("airfield")?;
        one("sky")?;
        one("band")?;
        one("district")?;
        one("event")?;
        let names = |scenario: usize| {
            let (towns, units, event_row, own) = (&towns, &units, &event_row, &own);
            let mine = move |u: &UnitRow, name: &str| u.scenario == scenario && u.key == name;
            Names {
                town: Box::new(|name| towns.iter().position(|(k, _)| k == name)),
                unit: Box::new(move |name| units.iter().position(|u| mine(u, name))),
                event: Box::new(move |name| event_row(scenario, name)),
                squadron: Box::new(move |name| {
                    own("squadron").position(|s| s.0 == scenario && s.1 == name)
                }),
            }
        };
        let happenings = events.iter().map(|(scenario, key, table)| {
            let table = doc.table(&["event", table])?;
            EventRow::read(&table, *scenario, key.clone(), &names(*scenario))
        });
        let happenings = happenings.collect::<Result<Vec<_>, String>>()?;
        let bands = own("band")
            .map(|(i, key, table)| BandRow::read(&doc.table(&["band", &table])?, i, key))
            .collect::<Result<Vec<_>, String>>()?;
        let airfields = own("airfield")
            .map(|(i, key, table)| {
                FieldRow::read(&doc.table(&["airfield", &table])?, i, key, &towns)
            })
            .collect::<Result<Vec<_>, String>>()?;
        let districts = own("district")
            .map(|(i, key, table)| DistrictRow::read(&doc.table(&["district", &table])?, i, key))
            .collect::<Result<Vec<_>, String>>()?;
        let squadrons = own("squadron")
            .map(|(i, key, table)| SquadronRow::read(&doc.table(&["squadron", &table])?, i, key))
            .collect::<Result<Vec<_>, String>>()?;
        let changes = |table: String| -> Result<Vec<(usize, f32)>, String> {
            if !doc.has(&table) {
                return Ok(vec![]);
            }
            let all = one(&table)?.numbers()?;
            all.into_iter()
                .map(|(k, v)| Ok((row(&table, &k)?, v)))
                .collect()
        };
        let scenarios = scenes.iter().map(|(key, table)| {
            let s = SceneRow::read(&doc.table(&["scenario", table])?)?;
            if !["campaign", "skirmish", "lesson", "draft"].contains(&s.kind.as_str()) {
                return Err(format!("[{table}] `{}` is not a kind of war", s.kind));
            }
            // One line for each result, or none where the goals say enough.
            if ![0, 6].contains(&s.endings.len()) {
                return Err(format!("[{table}] has to have six endings, or none"));
            }
            for town in s
                .axis
                .iter()
                .chain(&s.towns)
                .chain(s.beaten.iter().flatten())
            {
                row(table, town)?;
            }
            let scenario = scenes.iter().position(|(k, _)| k == key).unwrap_or(0);
            let need = |text: &String| -> Result<Need, String> {
                let all = |list: &str| -> Result<Vec<usize>, String> {
                    list.split(' ').map(|t| row(table, t)).collect()
                };
                if let Some((many, list)) = text.split_once(" of ") {
                    let many = many.parse().map_err(|_| format!("[{table}] `{text}`"))?;
                    return Ok(Need::Towns(many, all(list)?));
                }
                if !text.contains(' ') {
                    return Ok(Need::Towns(1, all(text)?));
                }
                Term::any(text, &names(scenario))
                    .map(Need::Facts)
                    .map_err(|part| format!("[{table}] `{part}` is not a condition"))
            };
            let needs = s.results.iter().map(|line| line.iter().map(need).collect());
            let needs = needs.collect::<Result<Vec<Vec<Need>>, String>>()?;
            let leads = [&s.leads[0], &s.leads[1]].map(|l| trait_rows(l.clone(), key));
            let [first, second] = leads;
            Ok(Scenario {
                leads: [first?, second?],
                rules: all("ruleset")
                    .iter()
                    .position(|(k, _)| *k == s.rules)
                    .ok_or(format!(
                        "[scenario.{key}] there is no ruleset `{}`",
                        s.rules
                    ))?,
                key: key.clone(),
                row: s,
                stock: all(&format!("stock.{key}"))
                    .iter()
                    .map(|(_, t)| StockRow::read(&one(t)?))
                    .collect::<Result<_, _>>()?,
                sky: {
                    let table = format!("sky.{key}");
                    let read = |t: &str| SkyRow::read(&doc.table(&["sky", t])?);
                    doc.has(&table).then(|| read(&table)).transpose()?
                },
                worth: changes(format!("worth.{key}"))?,
                level: changes(format!("level.{key}"))?,
                needs,
            })
        });
        let scenarios = scenarios.collect::<Result<_, String>>()?;
        let tunnels = Tunnels::read(&one("tunnels")?)?;
        for key in tunnels.lines.iter().flat_map(|l| l.split(' ')) {
            if !towns.iter().any(|(k, _)| k == key) {
                return Err(format!("[tunnels] there is no town `{key}`"));
            }
        }
        let rules = Rules {
            key: String::new(),
            theatre: 0,
            first: 0,
            ruleset: 0,
            place: TheatreRow::read(&one("theatre")?)?,
            rulesets: all("ruleset")
                .iter()
                .map(|(_, t)| RulesetRow::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            map: MapSize::read(&one("map")?)?,
            heights: Heights::read(&one("heights")?)?,
            land: Shape::read(&one("shape.land")?)?,
            ground: all("ground")
                .iter()
                .map(|(_, t)| Ground::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            cliffs: all("cliff")
                .iter()
                .map(|(_, t)| Shape::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            wadis: all("wadi")
                .iter()
                .map(|(_, t)| Shape::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            rivers: all("river")
                .iter()
                .map(|(_, t)| Shape::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            towns,
            scenarios,
            ways: all("road")
                .iter()
                .map(|(_, t)| WayRow::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            names: all("name")
                .iter()
                .map(|(_, t)| NameRow::read(&doc.table(&["name", t])?))
                .collect::<Result<_, _>>()?,
            borders: all("border")
                .iter()
                .map(|(_, t)| BorderRow::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            sheet: SheetRow::read(&one("sheet")?)?,
            time: Time::read(&one("time")?)?,
            terrain: TERRAINS
                .iter()
                .map(|t| TerrainRow::read(&doc.table(&["terrain", &format!("terrain.{t}")])?))
                .collect::<Result<_, _>>()?,
            way: Way::read(&one("way")?)?,
            ice: Ice::read(&one("ice")?)?,
            effort: Effort::read(&one("effort")?)?,
            command: CommandRow::read(&one("command")?)?,
            grit,
            handicap: Handicap::read(&one("handicap")?)?,
            traits,
            fight: Fight::read(&one("fight")?)?,
            supply: Supply::read(&one("supply")?)?,
            rail: RailRow::read(&one("rail")?)?,
            sealift: Sealift::read(&one("sealift")?)?,
            tunnels,
            ships: Ships::read(&one("ships")?)?,
            air: Air::read(&one("air")?)?,
            weather: WeatherRow::read(&one("weather")?)?,
            wear: Wear::read(&one("wear")?)?,
            works: Works::read(&one("works")?)?,
            rear: Rear::read(&one("rear")?)?,
            fleet: FleetRow::read(&one("fleet")?)?,
            seas: Seas::read(&one("seas")?)?,
            squadrons,
            jump: Jump::read(&one("jump")?)?,
            guerrillas: Guerrillas::read(&one("guerrillas")?)?,
            bombing: Bombing::read(&one("bombing")?)?,
            streets,
            wild: WildRow::read(&one("wild")?)?,
            heli: Heli::read(&one("heli")?)?,
            airwar: AirWar::read(&one("airwar")?)?,
            airfields,
            bands,
            loyalty: Loyalty::read(&one("loyalty")?)?,
            patience: Patience::read(&one("patience")?)?,
            districts,
            closed: all("closed")
                .iter()
                .map(|(_, t)| ClosedRow::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            happenings,
            raiders: Raiders::read(&one("raiders")?)?,
            units,
            tanks: tanks
                .iter()
                .map(|(_, t)| TankRow::read(&one(t)?))
                .collect::<Result<_, _>>()?,
            refusals: one("refusals")?.get("lines")?,
        };
        doc.done()?;
        Ok(rules)
    }
}

/// Every theatre under every ruleset.
type Library = Vec<Vec<&'static Rules>>;
static LIBRARY: AtomicPtr<Library> = AtomicPtr::new(std::ptr::null_mut());
thread_local!(static NOW: Cell<Option<&'static Rules>> = const { Cell::new(None) });

/// The rules in force on this thread: those of the war it last touched.
pub fn rules() -> &'static Rules {
    NOW.get().unwrap_or_else(|| {
        let first = library()[0][0];
        NOW.set(Some(first));
        first
    })
}
pub(crate) fn enter(rules: &'static Rules) {
    NOW.set(Some(rules));
}

fn library() -> &'static Library {
    let now = LIBRARY.load(Ordering::Acquire);
    if now.is_null() {
        load(None, &[]).expect("the rules in data/ do not read");
        return library();
    }
    // Rules are leaked, never freed, so this lives as long as the program.
    unsafe { &*now }
}
/// Each theatre, with its standard rules.
pub fn theatres() -> impl Iterator<Item = &'static Rules> {
    library().iter().map(|t| t[0])
}
/// The rules for a campaign, counted through all theatres, and its place in them.
pub fn campaign(scenario: usize, ruleset: usize) -> (&'static Rules, usize) {
    let all = library();
    let last = |r: &Rules| r.first + r.scenarios.len();
    let theatre = all.iter().position(|t| scenario < last(t[0]));
    let sets = &all[theatre.unwrap_or(0)];
    let r = sets[ruleset.min(sets.len() - 1)];
    (r, theatre.map_or(0, |_| scenario - r.first))
}

/// The common files, then each theatre's. Text from outside has its theatres in it, each after a line with its name.
fn parts(text: Option<&str>) -> (&str, Vec<(&str, &str)>) {
    let Some(text) = text else {
        return (COMMON, THEATRES.to_vec());
    };
    let mut all = text.split(MARK);
    let common = all.next().unwrap_or_default();
    (common, all.filter_map(|t| t.split_once('\n')).collect())
}

/// Swaps the rules in, with changes like `fight.pace=0.5` on top. Start a new war after it.
pub fn load(text: Option<&str>, changes: &[String]) -> Result<(), String> {
    let (common, theatres) = parts(text);
    let mut library: Library = vec![];
    let mut first = 0;
    // A change can be about one theatre only, but it has to be about something.
    let mut unused: Vec<&String> = changes.iter().collect();
    // Reading the text is most of the work, so it is done once and not for every ruleset.
    let shared = Doc::read(common)?;
    for (theatre, (key, own)) in theatres.into_iter().enumerate() {
        let key = key.trim();
        let mut known = shared.clone();
        known.lay(Doc::read(own).map_err(|e| format!("{key}: {e}"))?);
        let read = |ruleset: &[String]| -> Result<Rules, String> {
            let mut doc = known.clone();
            for c in ruleset {
                doc.set(c)?;
            }
            for c in changes
                .iter()
                .filter(|c| doc_has(&doc, c))
                .cloned()
                .collect::<Vec<_>>()
            {
                doc.set(&c)?;
            }
            Rules::read(&doc)
        };
        unused.retain(|c| !doc_has(&known, c));
        let plain = read(&[]).map_err(|e| format!("{key}: {e}"))?;
        let names = plain.rulesets.clone();
        // The standard rules change nothing, so they are what was read just now.
        let mut plain = Some(plain);
        let mut sets: Vec<&'static Rules> = vec![];
        for (ruleset, row) in names.iter().enumerate() {
            let rules = match plain.take_if(|_| row.changes.is_empty()) {
                Some(rules) => rules,
                None => read(&row.changes).map_err(|e| format!("{key}, {}: {e}", row.name))?,
            };
            sets.push(Box::leak(Box::new(Rules {
                key: key.into(),
                theatre,
                first,
                ruleset,
                ..rules
            })));
        }
        first += sets.first().ok_or("there is no ruleset")?.scenarios.len();
        library.push(sets);
    }
    if let Some(c) = unused.first() {
        return Err(format!("`{c}` changes nothing"));
    }
    if library.is_empty() {
        return Err("there is no theatre".into());
    }
    LIBRARY.store(Box::leak(Box::new(library)), Ordering::Release);
    NOW.set(None);
    Ok(())
}
/// Whether a change is about a table that is there. One that names no table is for `set` to complain about.
fn doc_has(doc: &Doc, change: &str) -> bool {
    let path = change.split('=').next().unwrap_or_default();
    path.rsplit_once('.')
        .is_none_or(|(table, _)| doc.has(table.trim()))
}

/// A straight-line reading of a table given as matching lists of places and values.
pub fn curve(at: &[f32], value: &[f32], x: f32) -> f32 {
    let n = at.len().min(value.len());
    if n == 0 {
        return 0.0;
    }
    for i in 1..n {
        if x < at[i] {
            let t = ((x - at[i - 1]) / (at[i] - at[i - 1])).max(0.0);
            return value[i - 1] + (value[i] - value[i - 1]) * t;
        }
    }
    value[n - 1]
}
