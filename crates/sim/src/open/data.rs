//! Reads the sea battles. Everything is turned into km, seconds and rows here, so the rest needs no names.
use super::body::{v, V};
use crate::data::doc::{Doc, Table};
use std::rc::Rc;

macro_rules! battles {
    ($($folder:literal),*) => {
        pub const BATTLES: &[(&str,&str)] = &[$( ($folder, concat!(
            include_str!(concat!("../../../../data/", $folder, "/rules.toml")), "\n",
            include_str!(concat!("../../../../data/", $folder, "/sea.toml")), "\n",
            include_str!(concat!("../../../../data/", $folder, "/forces.toml")), "\n",
            include_str!(concat!("../../../../data/", $folder, "/day.toml")), "\n[weather]\n",
            include_str!(concat!("../../../../data/", $folder, "/weather.toml"))
        )) ),* ];
    }
}
battles!("pedestal", "forcez");
/// Km a second in a knot.
pub const KNOT: f32 = 0.000_514_444;

macro_rules! numbers {
    ($name:ident, $table:literal, $($field:ident: $kind:ty),*) => {
        #[derive(Clone, Default)]
        pub struct $name { $(pub $field: $kind),* }
        impl $name {
            fn read(doc: &Doc) -> Result<Self, String> {
                let t = doc.table(&[$table])?;
                Ok(Self { $($field: t.get(stringify!($field))?),* })
            }
        }
    };
}
numbers!(Tactics, "tactics", hull: f32, wheel: f32, swing: f32, ahead: f32, hold: u32, clear: u32, middle: f32, ring: f32,
    shift: f32, close: f32, falls: f32, tow: f32);
numbers!(Radar, "radar", high: f32, low: f32, rough: u32, sure: u32, near: f32, look: f32, error: f32);
numbers!(Sight, "sight", day: f32, dusk: f32, night: f32, track: f32);
numbers!(Air, "air", turn: f32, climb: f32, dive: f32, up: f32, down: f32, reach: f32, level: f32, bounce: f32, above: f32,
    burst: f32, away: u32, tight: f32, zoom: f32, room: usize, kill: f32, gunner: f32, escort: f32, turned: f32,
    nerve: f32, shake: f32, harried: f32, near: f32, rounds: f32, drawn: f32, splits: [f32; 2], patrol: f32);
numbers!(Star, "star", shells: u32, lasts: u32, wide: f32, reach: f32, guns: f32);
numbers!(Smoke, "smoke", times: u32, lasts: u32, long: f32, wrong: f32, closer: f32);
numbers!(Hunt, "hunt", lasts: u32, finds: f32, round: f32);
numbers!(DeckRule, "deck", start: f32, land: f32, fuel: f32, home: f32);
numbers!(Torpedo, "torpedo", speed: f32, air: f32, sea: f32, drop: f32, early: f32, wrong: f32, harm: [f32; 2], fire: f32);
numbers!(Bomb, "bomb", hit: f32, turning: f32, worst: f32, harm: [f32; 2], fire: [f32; 2]);
numbers!(Guns, "guns", flak: f32, boats: f32, depth: f32);
numbers!(Submarine, "submarine", speed: f32, ahead: f32, aside: [f32; 2], fires: f32, fan: f32, fish: usize, found: f32,
    reach: f32, wrong: f32);
numbers!(Boat, "boat", speed: f32, from: f32, fires: f32, fish: usize);
numbers!(Harm, "harm", lost: f32, gains: f32, pumps: f32, burns: f32, quench: f32, alone: f32, guarded: f32,
    coast: f32, saved: f32, strained: f32, arrives: [f32; 2]);
numbers!(Staff, "staff", turns: u32, screen: u32, air: u32, scramble: u32, patrol: usize);

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Arm {
    Guns,
    Bomb,
    Torpedo,
}
#[derive(Clone)]
pub struct Class {
    pub key: String,
    pub model: String,
    pub length: f32,
    pub beam: f32,
    pub speed: f32,
    pub turn: f32,
    pub strength: f32,
    pub flak: f32,
    pub reach: f32,
    pub screen: bool,
}
#[derive(Clone)]
pub struct Group {
    pub key: String,
    pub name: String,
    pub side: usize,
    /// Another group that it keeps its place in, until the tick `leaves`.
    pub with: Option<usize>,
    pub leaves: u32,
    /// Its part is over when it leaves: its aircraft land and stay on board.
    pub withdraws: bool,
    pub at: V,
    pub speed: f32,
    pub path: Vec<V>,
}
#[derive(Clone)]
pub struct Ship {
    pub key: String,
    pub name: String,
    pub class: usize,
    pub group: usize,
    pub cargo: f32,
    pub crew: u32,
    pub survivors: u32,
    pub fuel: bool,
    /// How far ahead and how far to the right.
    pub at: V,
}
#[derive(Clone, Copy, PartialEq)]
pub enum Place {
    Ship(usize),
    Land(V),
}
#[derive(Clone)]
pub struct Deck {
    pub key: String,
    pub side: usize,
    pub place: Place,
}
#[derive(Clone)]
pub struct Aircraft {
    pub key: String,
    pub name: String,
    pub model: String,
    pub arm: Arm,
    /// Km a second.
    pub speed: f32,
    pub minutes: f32,
    /// The height it comes at, in km.
    pub high: f32,
}
#[derive(Clone)]
pub struct Squadron {
    pub name: String,
    pub aircraft: usize,
    pub deck: usize,
    pub count: f32,
    pub up: bool,
}
#[derive(Clone, Copy, PartialEq)]
pub enum Aim {
    Group(usize),
    /// The decks of the enemy, wherever they are.
    Decks,
}
#[derive(Clone, Copy, PartialEq)]
pub enum Sort {
    Raid,
    Submarine,
    Boats,
}
/// Something the plan of the day sends: a raid, a submarine or a wave of boats.
#[derive(Clone)]
pub struct Sent {
    pub key: String,
    pub name: String,
    pub sort: Sort,
    pub side: usize,
    pub at: u32,
    pub late: f32,
    /// The row that it follows, whose delay it shares.
    pub after: Option<usize>,
    pub aim: Aim,
    pub from: V,
    pub aircraft: usize,
    pub count: usize,
    pub escort: usize,
    pub escorts: usize,
    /// -1, 0 or 1, or 2 when chance decides.
    pub aside: f32,
    pub feint: f32,
    pub again: u32,
}
#[derive(Clone)]
pub struct Shape {
    pub name: String,
    pub points: Vec<V>,
    pub shoal: bool,
}
pub struct Mission {
    pub group: usize,
    pub turn: usize,
    pub direct: Vec<V>,
    pub report: u32,
    pub inspect: V,
    pub radius: f32,
    pub dawn: u32,
    pub search: u32,
    pub retry: u32,
    pub chance: f32,
    pub early: f32,
    pub bypass: f32,
    pub hear: f32,
    pub delay: u32,
    pub reach: f32,
    pub reserve: f32,
    pub rescue: u32,
    pub rate: u32,
    pub second: f32,
    pub combs: usize,
    pub history: u32,
    pub call: u32,
}
numbers!(Rain, "weather", wind: [f32; 2], drift: f32, belt: [f32; 4], count: usize, radius: [f32; 2],
    growth: f32, circle: u32, leave: u32, clear: f32, near: f32, lose: u32, look: f32, wrong: f32);
pub struct Rules {
    pub hours: Vec<[f32; 8]>,
    pub rain: Rain,
    pub mission: Option<Mission>,
    pub name: String,
    pub from: String,
    pub sides: [String; 2],
    pub flags: [String; 2],
    /// Minutes after midnight.
    pub start: u32,
    pub end: u32,
    pub dusk: f32,
    pub dark: f32,
    pub size: V,
    /// Degrees north and west of the corner, and km in a degree.
    pub corner: [f32; 4],
    pub goal: V,
    pub within: f32,
    pub tactics: Tactics,
    pub radar: Radar,
    pub sight: Sight,
    pub air: Air,
    pub deck: DeckRule,
    pub torpedo: Torpedo,
    pub bomb: Bomb,
    pub guns: Guns,
    pub star: Star,
    pub smoke: Smoke,
    pub hunt: Hunt,
    /// The way under the coast for a ship that goes on by herself.
    pub shore: Vec<V>,
    pub submarine: Submarine,
    pub boat: Boat,
    pub harm: Harm,
    pub staff: Staff,
    pub classes: Vec<Class>,
    pub groups: Vec<Group>,
    pub ships: Vec<Ship>,
    pub decks: Vec<Deck>,
    pub aircraft: Vec<Aircraft>,
    pub squadrons: Vec<Squadron>,
    pub sent: Vec<Sent>,
    pub coasts: Vec<Shape>,
    pub places: Vec<(String, V)>,
}

/// Minutes after midnight in "18:35". Hours above 24 are those of the next day.
fn hour(text: &str) -> Result<u32, String> {
    let (h, m) = text.split_once(':').ok_or(format!("`{text}` is no hour"))?;
    let n = |s: &str| s.parse::<u32>().map_err(|_| format!("`{text}` is no hour"));
    Ok(n(h)? * 60 + n(m)?)
}
fn or<T: crate::data::doc::Value>(t: &Table, key: &str, other: T) -> Result<T, String> {
    if t.has(key) {
        t.get(key)
    } else {
        Ok(other)
    }
}
struct Names(&'static str, Vec<String>);
impl Names {
    fn of(doc: &Doc, group: &'static str) -> Names {
        Names(
            group,
            doc.group(group).into_iter().map(|(k, _)| k).collect(),
        )
    }
    fn find(&self, key: &str) -> Result<usize, String> {
        self.1
            .iter()
            .position(|k| k == key)
            .ok_or(format!("there is no {} `{key}`", self.0))
    }
}

impl Rules {
    /// With some values changed, as in `torpedo.drop=2`.
    pub fn load(changes: &[String]) -> Result<Rc<Rules>, String> {
        Self::battle(BATTLES[0].0, changes)
    }
    pub fn battle(folder: &str, changes: &[String]) -> Result<Rc<Rules>, String> {
        let text = BATTLES
            .iter()
            .find(|b| b.0 == folder)
            .ok_or_else(|| format!("unknown battle {folder}"))?
            .1;
        let mut doc = Doc::read(text)?;
        for c in changes {
            doc.set(c)?;
        }
        let w = doc.table(&["war"])?;
        let corner: [f32; 4] = [
            w.get("north")?,
            w.get("west")?,
            w.get("lat")?,
            w.get("lon")?,
        ];
        let spot =
            |[lat, lon]: [f32; 2]| v((lon - corner[1]) * corner[3], (corner[0] - lat) * corner[2]);
        let line = |t: &Table, key: &str| -> Result<Vec<V>, String> {
            Ok(t.get::<Vec<[f32; 2]>>(key)?.into_iter().map(spot).collect())
        };
        let start = hour(&w.get::<String>("start")?)?;
        let tick = |text: &str| Ok::<u32, String>(hour(text)?.saturating_sub(start) * 60);
        let [class, group, ship, deck, kind] =
            ["class", "group", "ship", "deck", "aircraft"].map(|n| Names::of(&doc, n));
        let mission = if let Ok(t) = doc.table(&["mission"]) {
            Some(Mission {
                group: group.find(&t.get::<String>("group")?)?,
                turn: t.get("turn")?,
                direct: line(&t, "direct")?,
                report: tick(&t.get::<String>("report")?)?,
                inspect: spot(t.get("inspect")?),
                radius: t.get("radius")?,
                dawn: tick(&t.get::<String>("dawn")?)?,
                search: tick(&t.get::<String>("search")?)?,
                retry: t.get("retry")?,
                chance: t.get("chance")?,
                early: t.get("early")?,
                bypass: t.get("bypass")?,
                hear: t.get("hear")?,
                delay: t.get("delay")?,
                reach: t.get("reach")?,
                reserve: t.get("reserve")?,
                rescue: t.get("rescue")?,
                rate: t.get("rate")?,
                second: t.get("second")?,
                combs: ship.find(&t.get::<String>("combs")?)?,
                history: tick(&t.get::<String>("history")?)?,
                call: tick(&t.get::<String>("call")?)?,
            })
        } else {
            None
        };
        let weather = doc.table(&["weather"])?;
        let mut r = Rules {
            hours: weather.get("hours")?,
            rain: if weather.get::<usize>("count")? == 0 {
                Rain::default()
            } else {
                Rain::read(&doc)?
            },
            mission,
            name: w.get("name")?,
            from: w.get("from")?,
            sides: w.get("sides")?,
            flags: w.get("flags")?,
            start,
            end: tick(&w.get::<String>("end")?)?,
            dusk: tick(&w.get::<String>("dusk")?)? as f32,
            dark: tick(&w.get::<String>("dark")?)? as f32,
            size: w.get::<[f32; 2]>("size").map(|[x, y]| v(x, y))?,
            corner,
            goal: spot(w.get("goal")?),
            within: w.get("within")?,
            tactics: Tactics::read(&doc)?,
            radar: Radar::read(&doc)?,
            sight: Sight::read(&doc)?,
            air: Air::read(&doc)?,
            deck: DeckRule::read(&doc)?,
            torpedo: Torpedo::read(&doc)?,
            bomb: Bomb::read(&doc)?,
            guns: Guns::read(&doc)?,
            star: Star::read(&doc)?,
            smoke: Smoke::read(&doc)?,
            hunt: Hunt::read(&doc)?,
            shore: line(&doc.table(&["shore"])?, "path")?,
            submarine: Submarine::read(&doc)?,
            boat: Boat::read(&doc)?,
            harm: Harm::read(&doc)?,
            staff: Staff::read(&doc)?,
            classes: vec![],
            groups: vec![],
            ships: vec![],
            decks: vec![],
            aircraft: vec![],
            squadrons: vec![],
            sent: vec![],
            coasts: vec![],
            places: vec![],
        };
        for (key, name) in doc.group("class") {
            let t = doc.table(&[&name])?;
            r.classes.push(Class {
                key,
                model: t.get("model")?,
                length: t.get::<f32>("length")? * 0.001,
                beam: t.get::<f32>("beam")? * 0.001,
                speed: t.get::<f32>("speed")? * KNOT,
                turn: t.get("turn")?,
                strength: t.get("strength")?,
                flak: t.get("flak")?,
                reach: t.get("reach")?,
                screen: or(&t, "screen", false)?,
            });
        }
        for (key, name) in doc.group("group") {
            let t = doc.table(&[&name])?;
            let with = match t.has("with") {
                true => Some(group.find(&t.get::<String>("with")?)?),
                false => None,
            };
            r.groups.push(Group {
                key,
                name: t.get("name")?,
                side: t.get("side")?,
                with,
                leaves: match with {
                    Some(_) => tick(&t.get::<String>("leaves")?)?,
                    None => 0,
                },
                withdraws: or(&t, "withdraws", false)?,
                at: if with.is_some() {
                    V::default()
                } else {
                    spot(t.get("at")?)
                },
                speed: t.get::<f32>("speed")? * KNOT,
                path: line(&t, "path")?,
            });
        }
        for (key, name) in doc.group("ship") {
            let t = doc.table(&[&name])?;
            r.ships.push(Ship {
                key,
                name: t.get("name")?,
                class: class.find(&t.get::<String>("class")?)?,
                group: group.find(&t.get::<String>("group")?)?,
                crew: or(&t, "crew", 0)?,
                survivors: or(&t, "survivors", 0)?,
                cargo: or(&t, "cargo", 0.0)?,
                fuel: or(&t, "fuel", false)?,
                at: or(&t, "at", [0.0; 2]).map(|[x, y]| v(x, y))?,
            });
        }
        for (key, name) in doc.group("deck") {
            let t = doc.table(&[&name])?;
            let (place, side) = if t.has("ship") {
                let i = ship.find(&t.get::<String>("ship")?)?;
                (Place::Ship(i), r.groups[r.ships[i].group].side)
            } else {
                (Place::Land(spot(t.get("at")?)), t.get("side")?)
            };
            r.decks.push(Deck { key, side, place });
        }
        for (key, name) in doc.group("aircraft") {
            let t = doc.table(&[&name])?;
            r.aircraft.push(Aircraft {
                key,
                name: t.get("name")?,
                model: t.get("model")?,
                arm: match t.get::<String>("weapon")?.as_str() {
                    "guns" => Arm::Guns,
                    "bomb" => Arm::Bomb,
                    "torpedo" => Arm::Torpedo,
                    other => return Err(format!("[{name}] `{other}` is no weapon")),
                },
                speed: t.get::<f32>("speed")? / 60.0,
                minutes: or(&t, "minutes", 180.0)?,
                high: or(&t, "high", 3.0)?,
            });
        }
        for (_, name) in doc.group("squadron") {
            let t = doc.table(&[&name])?;
            r.squadrons.push(Squadron {
                name: t.get("name")?,
                aircraft: kind.find(&t.get::<String>("aircraft")?)?,
                deck: deck.find(&t.get::<String>("deck")?)?,
                count: t.get("count")?,
                up: or(&t, "up", false)?,
            });
        }
        for (table, sort) in [
            ("raid", Sort::Raid),
            ("submarine", Sort::Submarine),
            ("boats", Sort::Boats),
        ] {
            for (key, name) in doc.group(table) {
                let t = doc.table(&[&name])?;
                let raid = sort == Sort::Raid;
                let craft = |k: &str| -> Result<usize, String> {
                    if t.has(k) {
                        kind.find(&t.get::<String>(k)?)
                    } else {
                        Ok(usize::MAX)
                    }
                };
                let after: String = or(&t, "after", String::new())?;
                r.sent.push(Sent {
                    name: or(&t, "name", String::new())?,
                    sort,
                    side: t.get("side")?,
                    at: tick(&t.get::<String>("at")?)?,
                    late: t.get::<f32>("late")? * 60.0,
                    after: r.sent.iter().position(|s: &Sent| s.key == after),
                    aim: match t.get::<String>("aim")?.as_str() {
                        "deck" => Aim::Decks,
                        g => Aim::Group(group.find(g)?),
                    },
                    from: if raid {
                        spot(t.get("from")?)
                    } else {
                        V::default()
                    },
                    aircraft: craft("aircraft")?,
                    count: or(&t, "count", 1)?,
                    escort: craft("escort")?,
                    escorts: or(&t, "escorts", 0)?,
                    aside: or(&t, "aside", 2.0)?,
                    feint: or(&t, "feint", 0.0)?,
                    again: or::<u32>(&t, "again", 0)? * 60,
                    key,
                });
            }
        }
        for (table, shoal) in [("coast", false), ("shoal", true)] {
            for (_, name) in doc.group(table) {
                let t = doc.table(&[&name])?;
                r.coasts.push(Shape {
                    name: t.get("name")?,
                    points: line(&t, "points")?,
                    shoal,
                });
            }
        }
        for (_, name) in doc.group("place") {
            let t = doc.table(&[&name])?;
            r.places.push((t.get("name")?, spot(t.get("at")?)));
        }
        // The planned way of a group that is bound for the goal ends there. Others sail off the map.
        let goal = r.goal;
        for g in &mut r.groups {
            if g.path.last().is_some_and(|p| p.to(goal) < 30.0) {
                g.path.push(goal);
            }
        }
        doc.done()?;
        Ok(Rc::new(r))
    }

    /// 0 by day, 1 in the middle of the dusk, 2 in the dark.
    pub fn gloom(&self, tick: u32) -> f32 {
        let tick = if let Some(m) = &self.mission {
            let day = tick % 86400;
            if day >= m.dawn {
                return (2.0 - 2.0 * (day - m.dawn) as f32 / (self.dark - self.dusk)).max(0.0);
            }
            day
        } else {
            tick
        };
        ((tick as f32 - self.dusk) / (self.dark - self.dusk) * 2.0).clamp(0.0, 2.0)
    }
    /// How far a ship sees another now.
    pub fn sees(&self, tick: u32) -> f32 {
        let (g, s) = (self.gloom(tick), &self.sight);
        if g < 1.0 {
            s.day + (s.dusk - s.day) * g
        } else {
            s.dusk + (s.night - s.dusk) * (g - 1.0)
        }
    }
    pub fn wet(&self, p: V) -> bool {
        !self
            .coasts
            .iter()
            .any(|c| super::body::inside(&c.points, p))
    }
}
