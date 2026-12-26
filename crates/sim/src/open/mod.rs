//! The open sea: ships and aircraft that move freely, by places, headings and speeds, and not from hex to hex.
//! A second simulation beside `Game`, with its own state, orders and digest. A seed and a list of orders with the ticks
//! they came in are a whole battle, here as there. Nothing in it knows of one convoy or of one carrier: each side has
//! groups, each with ships and a course of its own, and decks on ships or on land.
pub mod body;
pub mod data;
mod fish;
mod fly;
mod know;
mod mission;
pub use mission::Passage;
mod order;
mod raid;
mod sail;
mod staff;
#[cfg(test)]
mod tests;
pub mod view;
mod weather;

use crate::rng::Rng;
use body::{v, Body, V};
use data::{Place, Rules};
use std::collections::VecDeque;
use std::rc::Rc;

pub use order::Order;
pub use raid::{Craft, Raider};

/// Seconds between looks at what changes slowly.
const LOOK: u32 = 5;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Fate {
    /// In her place, or on her way back to it.
    Sails,
    /// Too slow for the others, and on her way by herself.
    Behind,
    Sunk,
    /// Sent home on purpose, with her group.
    Left,
    /// Past the goal.
    Through,
}
pub struct Ship {
    pub row: usize,
    pub group: usize,
    pub side: usize,
    pub body: Body,
    pub fate: Fate,
    /// 0 to 1. See `harm` in the rules for the point of no return.
    pub flood: f32,
    pub fire: f32,
    /// Where she stands in the screen, as a direction from its middle.
    pub slot: V,
    pub seat: V,
    /// The straggler that she stands by.
    pub beside: Option<usize>,
    /// The contact that she looks for, and until when.
    pub hunts: Option<(usize, u32)>,
    /// On her way by herself, close under the coast.
    pub coast: bool,
    /// Asked about: a ship that fell out waits for a decision until this tick.
    pub asks: u32,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Turn {
    pub way: V,
    /// When it ends by itself.
    pub until: u32,
    /// Whether the player gave it.
    pub own: bool,
}
pub struct Group {
    pub row: usize,
    pub side: usize,
    /// The point that the others keep their places by.
    pub guide: Body,
    /// The way that the formation faces.
    pub front: V,
    pub path: Vec<V>,
    /// The next point of the path.
    pub next: usize,
    /// How many of its points were drawn by the player. The rest is the way that was planned.
    pub marks: usize,
    pub turn: Option<Turn>,
    pub screen: Screen,
    /// Still in the place of the group it sails with.
    pub joined: bool,
    pub through: bool,
}
#[derive(Clone, Copy)]
pub struct Screen {
    pub way: V,
    /// 0 all round, 1 as close together as they can.
    pub tight: f32,
    /// Until this tick the staff leave it as the player put it.
    pub held: u32,
    /// How many ships were in it when the seats were given out.
    pub seats: usize,
    pub stale: bool,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Task {
    /// Over the ships.
    Patrol,
    Place(V),
    /// Against a raid, and whether to climb above it first.
    Raid(usize, bool),
    Home,
    /// Bombers on the way to their target, by the raid they belong to.
    Attack,
    /// Fighters with bombers.
    Escort,
}
/// Where a squadron is in the work of the deck. Loading bombs or torpedoes has its own state, so that being caught with armed
/// aircraft on deck can matter. No squadron of The Narrows needs it yet.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Stand {
    /// Below or on deck with empty tanks, for so many seconds.
    Fuelling(f32),
    Arming(f32),
    /// Fuelled and ready to start.
    Ready,
    /// In the queue for the deck.
    Queued,
    Air,
    Gone,
}
pub struct Flight {
    pub side: usize,
    /// A row of the squadrons, or none for those that come from beyond the map.
    pub row: Option<usize>,
    pub craft: usize,
    pub deck: Option<usize>,
    pub raid: Option<usize>,
    pub body: Body,
    pub high: f32,
    /// Aircraft left, in parts, because losses come in parts.
    pub count: f32,
    pub stand: Stand,
    pub task: Task,
    /// Minutes in the air that are left.
    pub fuel: f32,
    pub rounds: f32,
    /// How much of its aim a formation has lost.
    pub shaken: f32,
    /// Seconds of this pass that are left, what it is at, and whether it came from well above.
    pub burst: f32,
    pub target: Option<usize>,
    pub fresh: bool,
    /// After a pass it draws off this way until this tick, and turns round.
    pub out: u32,
    pub off: V,
    /// How near the next aircraft of a formation is to letting its load go and turning back.
    pub fear: f32,
    /// The raid that its first pass was at.
    pub passed: Option<usize>,
    pub dives: bool,
    pub fights: bool,
    /// Its guns fire now.
    pub fires: bool,
    /// The player sent it, so the staff leave it alone until it lands.
    pub held: bool,
    pub downed: f32,
}
pub struct Deck {
    pub row: usize,
    pub busy: f32,
    pub queue: VecDeque<usize>,
    pub shut: bool,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Phase {
    /// Not sent yet, until this tick.
    Waits(u32),
    Comes,
    /// Broken up to attack, each aircraft by itself.
    Attacks,
    Done,
}
pub struct Raid {
    pub row: usize,
    pub side: usize,
    pub phase: Phase,
    pub feint: bool,
    /// Where it turns in, when it goes round first.
    pub round: Option<V>,
    pub waves: u32,
    /// Aircraft that fighters shot down, and that turned back.
    pub downed: u32,
    pub back: u32,
    /// Aircraft or boats that came, and hits they made, for the report.
    pub came: f32,
    pub hits: u32,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Of {
    Raid(usize),
    Raider(usize),
    /// Ships of the other side. Nobody searches for ships in The Narrows, but this is where such a sighting goes.
    Group(usize),
}
/// What one side knows of something of the other. It starts as a bearing and gets better.
pub struct Contact {
    pub side: usize,
    pub of: Of,
    /// 0 a bearing, 1 a place and a rough number, 2 number and height, 3 what it is.
    pub level: u32,
    pub since: u32,
    /// The last tick in which somebody saw it, and where it was then.
    pub seen: u32,
    pub at: V,
    pub way: V,
    /// How far off the truth it is, and which way, in parts of the greatest error.
    pub wrong: V,
    pub over: bool,
}
pub struct Fish {
    pub side: usize,
    pub raid: usize,
    pub body: Body,
    pub from: V,
    /// Km that it still runs.
    pub left: f32,
    pub seen: bool,
    /// The tick in which it was first seen.
    pub since: u32,
}
#[derive(Clone, Copy, PartialEq, Debug)]
#[repr(u8)]
pub enum What {
    /// A new contact, and one that is known for what it is. `a` is the contact.
    Contact,
    Named,
    /// `a` is the raid.
    Attack,
    /// Torpedoes in the water. `a` is how many.
    Torpedoes,
    /// `a` is the ship.
    Torpedoed,
    Bombed,
    Miss,
    Sunk,
    Behind,
    Rejoined,
    /// `a` is the ship and `b` the destroyer.
    Towed,
    Left,
    /// `a` is the flight, and `b` one more or less than none.
    Downed,
    Lost,
    Started,
    Landed,
    /// `a` is the deck.
    Shut,
    Open,
    /// `a` is the group.
    Parted,
    /// `a` is the raider.
    Driven,
    /// The staff turn. `a` is the group.
    Turned,
    Through,
    Over,
    /// Aircraft that had no deck to come home to.
    Ditched,
    Fires,
    /// One of a formation lets its load go and turns back. `a` is the raid.
    Dropped,
    /// What fighters did to a raid before it attacked: `a` is the raid, `b` a hundred for each one shot down, one for each that
    /// turned back, and ten thousand times the row of their aircraft. `Broken` is the same for a raid of which nothing is left.
    Toll,
    Broken,
    /// A squadron, `a`, has no ammunition left.
    Empty,
    /// A destroyer, `a`, goes after a contact, `b`.
    Hunts,
    /// A star shell burns, and a destroyer, `a`, lays smoke.
    Star,
    Smoke,
    Scouts,
    Landing,
    Checked,
    Signal,
    Shadow,
    Rescue,
    Recovered,
    Rain,
    LostSight,
}
#[derive(Clone, Copy, Debug)]
pub struct Event {
    pub tick: u32,
    pub what: What,
    pub side: usize,
    pub a: usize,
    pub b: usize,
    pub at: V,
}

/// What the staff of a side do by themselves.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Help {
    pub turns: bool,
    pub screen: bool,
    pub air: bool,
}

pub struct Sea {
    weather: weather::Weather,
    pub passage: Option<Passage>,
    pub rules: Rc<Rules>,
    pub tick: u32,
    pub rng: Rng,
    pub help: [Help; 2],
    pub groups: Vec<Group>,
    pub ships: Vec<Ship>,
    pub flights: Vec<Flight>,
    pub decks: Vec<Deck>,
    pub raids: Vec<Raid>,
    pub raiders: Vec<Raider>,
    pub fish: Vec<Fish>,
    pub contacts: Vec<Contact>,
    pub events: Vec<Event>,
    /// The light over the sea, until when, and how many shells each side has left.
    pub star: Option<(V, u32)>,
    pub shells: [u32; 2],
    /// Walls of smoke on the water, from and to, and until when. And how many each side can still lay.
    pub smoke: Vec<(V, V, u32)>,
    pub pots: [u32; 2],
    pub over: bool,
}

impl Sea {
    pub fn new(rules: Rc<Rules>, seed: u32) -> Sea {
        let r = rules.clone();
        let mut rng = Rng::new(seed);
        let mut groups: Vec<Group> = vec![];
        for (row, g) in r.groups.iter().enumerate() {
            let way = match g.with {
                Some(o) => groups[o].front,
                None => (g.path[0] - g.at).unit(v(1.0, 0.0)),
            };
            groups.push(Group {
                row,
                side: g.side,
                guide: Body {
                    at: g.with.map_or(g.at, |o| groups[o].guide.at),
                    way,
                    speed: g.speed,
                    rate: 0.0,
                },
                front: way,
                path: g.path.clone(),
                next: 0,
                marks: 0,
                turn: None,
                screen: Screen {
                    way,
                    tight: 0.0,
                    held: 0,
                    seats: 0,
                    stale: true,
                },
                joined: g.with.is_some(),
                through: false,
            });
        }
        let ships = r.ships.iter().enumerate().map(|(row, s)| {
            let g = &groups[s.group];
            Ship {
                row,
                group: s.group,
                side: g.side,
                body: Body {
                    at: g.guide.at + g.front * s.at.x + g.front.right() * s.at.y,
                    ..g.guide
                },
                fate: Fate::Sails,
                flood: 0.0,
                fire: 0.0,
                slot: v(0.0, 0.0),
                seat: v(0.0, 0.0),
                beside: None,
                hunts: None,
                coast: false,
                asks: 0,
            }
        });
        let ships: Vec<Ship> = ships.collect();
        let decks = (0..r.decks.len()).map(|row| Deck {
            row,
            busy: 0.0,
            queue: VecDeque::new(),
            shut: false,
        });
        let decks = decks.collect();
        let flights = r.squadrons.iter().map(|q| {
            let d = &r.decks[q.deck];
            let at = match d.place {
                Place::Ship(i) => ships[i].body.at,
                Place::Land(p) => p,
            };
            let part = rng.range(0.6, 1.0);
            Flight {
                side: d.side,
                row: None,
                craft: q.aircraft,
                deck: Some(q.deck),
                raid: None,
                body: Body {
                    at,
                    way: v(1.0, 0.0),
                    speed: r.aircraft[q.aircraft].speed,
                    rate: 0.0,
                },
                high: if q.up { 2.5 } else { 0.0 },
                count: q.count,
                stand: if q.up { Stand::Air } else { Stand::Ready },
                task: Task::Patrol,
                fuel: r.aircraft[q.aircraft].minutes * if q.up { part } else { 1.0 },
                rounds: 1.0,
                shaken: 0.0,
                burst: 0.0,
                target: None,
                fresh: false,
                out: 0,
                off: v(1.0, 0.0),
                fear: 0.0,
                passed: None,
                dives: false,
                fights: false,
                fires: false,
                held: false,
                downed: 0.0,
            }
        });
        let mut flights: Vec<Flight> = flights.collect();
        for (i, f) in flights.iter_mut().enumerate() {
            f.row = Some(i);
        }
        let mut raids: Vec<Raid> = vec![];
        let mut late: Vec<f32> = vec![];
        for (row, s) in r.sent.iter().enumerate() {
            // One that follows another comes as much later as that one does.
            let shared = s.after.map_or(0.0, |a| late[a]);
            let own = rng.range(-0.5, 1.0) * s.late;
            late.push(shared + own);
            raids.push(Raid {
                row,
                side: s.side,
                phase: Phase::Waits((s.at as f32 + shared + own).max(60.0) as u32),
                feint: rng.unit() < s.feint,
                round: None,
                waves: 0,
                downed: 0,
                back: 0,
                came: 0.0,
                hits: 0,
            });
        }
        let mut sea = Sea {
            weather: weather::Weather::new(&r, seed),
            passage: r.mission.as_ref().map(|_| Passage::new(ships.len(), seed)),
            tick: 0,
            rng,
            help: [Help {
                turns: true,
                screen: true,
                air: true,
            }; 2],
            groups,
            ships,
            flights,
            decks,
            raids,
            raiders: vec![],
            fish: vec![],
            contacts: vec![],
            events: vec![],
            star: None,
            shells: [rules.star.shells; 2],
            smoke: vec![],
            pots: [rules.smoke.times; 2],
            over: false,
            rules,
        };
        for g in 0..sea.groups.len() {
            sea.seat(g, true);
        }
        if let Some(m) = &r.mission {
            sea.passage.as_mut().unwrap().last = sea.middle(m.group);
            sea.tell(
                What::Scouts,
                sea.groups[m.group].side,
                m.group,
                0,
                sea.middle(m.group),
            );
        }
        sea
    }

    /// One second of the war.
    pub fn step(&mut self) {
        if self.over {
            return;
        }
        self.tick += 1;
        self.weather.update(&self.rules, self.tick);
        if self.passage.is_some() {
            self.watch_passage();
        }
        self.send();
        if self.tick.is_multiple_of(LOOK) {
            self.know();
            self.staff();
        }
        self.steer();
        self.sail();
        self.work();
        self.fly();
        self.fight();
        self.strike();
        self.run();
        self.mend();
        self.judge();
    }

    fn tell(&mut self, what: What, side: usize, a: usize, b: usize, at: V) {
        self.events.push(Event {
            tick: self.tick,
            what,
            side,
            a,
            b,
            at,
        });
    }

    /// Whether a ship is still there to be hit.
    pub fn afloat(&self, i: usize) -> bool {
        matches!(self.ships[i].fate, Fate::Sails | Fate::Behind)
    }
    pub fn cargo(&self, i: usize) -> f32 {
        self.rules.ships[self.ships[i].row].cargo
    }
    /// Tons that are through, and those in ships that are afloat behind the others.
    pub fn tons(&self, side: usize) -> [f32; 2] {
        let sum = |fate: Fate| {
            let of = self.ships.iter().enumerate();
            of.filter(|(_, s)| s.side == side && s.fate == fate)
                .fold(0.0, |all, (i, _)| all + self.cargo(i))
        };
        [sum(Fate::Through), sum(Fate::Behind)]
    }
    /// What counts in the end. Whoever is late and still afloat may yet arrive: under the coast more likely than not.
    pub fn score(&self, side: usize) -> f32 {
        if self.passage.is_some() {
            return self.home(side)[0] as f32;
        }
        let [there, _] = self.tons(side);
        let late = (0..self.ships.len())
            .filter(|i| self.ships[*i].side == side && self.ships[*i].fate == Fate::Behind);
        late.fold(there, |all, i| {
            let h = &self.rules.harm;
            let part = if self.ships[i].coast {
                h.arrives[0]
            } else {
                h.arrives[1]
            };
            all + self.cargo(i) * part
        })
    }

    /// Hits by each row of the plan of the day.
    pub fn harm_by(&self) -> Vec<f32> {
        self.raids.iter().map(|r| r.hits as f32).collect()
    }

    /// The day ends when every group with cargo is through or gone, or with the dawn.
    fn judge(&mut self) {
        let r = self.rules.clone();
        for g in 0..self.groups.len() {
            let q = &self.groups[g];
            if q.joined || q.through || q.guide.at.to(r.goal) > r.within {
                continue;
            }
            let side = q.side;
            self.groups[g].through = true;
            for i in 0..self.ships.len() {
                if self.passage.is_none()
                    && self.ships[i].group == g
                    && self.ships[i].fate == Fate::Sails
                {
                    self.ships[i].fate = Fate::Through;
                }
            }
            if self.passage.is_none() {
                self.tell(What::Through, side, g, 0, r.goal);
            }
        }
        if self.passage.is_some() {
            self.arrivals();
            return;
        }
        let waits =
            (0..self.ships.len()).any(|i| self.cargo(i) > 0.0 && self.ships[i].fate == Fate::Sails);
        if !waits || self.tick >= r.end {
            self.over = true;
            self.tell(What::Over, 0, 0, 0, r.goal);
        }
    }

    /// One number for the whole state. Two machines in step get the same.
    pub fn digest(&self) -> u32 {
        let mut d = Digest(0x811C_9DC5);
        d.int(self.tick);
        d.int(self.rng.state());
        self.weather.digest(&mut d);
        for g in &self.groups {
            d.body(&g.guide);
            d.at(g.front);
            g.path.iter().for_each(|p| d.at(*p));
            d.int(g.next as u32);
            if self.passage.is_some() {
                d.int(g.marks as u32);
            }
            d.at(g.turn.map_or(V::default(), |t| t.way));
            d.int(g.turn.map_or(0, |t| t.until));
            d.at(g.screen.way);
            d.num(g.screen.tight);
            d.int(g.screen.held);
        }
        for s in &self.ships {
            d.body(&s.body);
            d.num(s.flood);
            d.num(s.fire);
            d.at(s.slot);
            d.int(s.fate as u32);
            d.int(s.beside.map_or(0, |b| b as u32 + 1));
            d.int(s.hunts.map_or(0, |h| h.0 as u32 + 1) * 2 + s.coast as u32);
        }
        for f in &self.flights {
            d.body(&f.body);
            for n in [f.high, f.count, f.fuel, f.rounds, f.shaken, f.burst, f.fear] {
                d.num(n);
            }
            d.int(f.out);
            d.int(f.held as u32 * 4 + f.fresh as u32 * 2 + f.dives as u32);
            match f.stand {
                Stand::Fuelling(s) | Stand::Arming(s) => d.num(s),
                Stand::Ready => d.int(1),
                Stand::Queued => d.int(2),
                Stand::Air => d.int(3),
                Stand::Gone => d.int(4),
            }
            match f.task {
                Task::Place(p) => d.at(p),
                Task::Raid(r, a) => d.int(16 + r as u32 * 2 + a as u32),
                Task::Patrol => d.int(1),
                Task::Home => d.int(2),
                Task::Attack => d.int(3),
                Task::Escort => d.int(4),
            }
        }
        for k in &self.decks {
            d.num(k.busy);
            d.int(k.queue.len() as u32 * 2 + k.shut as u32);
        }
        for q in &self.raiders {
            d.body(&q.body);
            d.num(q.high);
            if q.circling != 0 {
                d.int(q.circling);
            }
            d.int(q.fish as u32 * 2 + q.gone as u32);
        }
        for f in &self.fish {
            d.body(&f.body);
            d.num(f.left);
        }
        for c in &self.contacts {
            d.at(c.at);
            d.int(c.level);
        }
        d.at(self.star.map_or(V::default(), |s| s.0));
        d.int(self.shells[0] * 16 + self.shells[1]);
        d.int(self.pots[0] * 16 + self.pots[1]);
        self.smoke.iter().for_each(|s| d.at(s.0));
        d.int(self.events.len() as u32);
        if let Some(p) = &self.passage {
            p.digest(&mut d);
            for r in &self.raids {
                if let Phase::Waits(t) = r.phase {
                    d.int(t);
                }
            }
        }
        d.0
    }
}

/// FNV-1a over the bits of the state.
struct Digest(u32);
impl Digest {
    fn int(&mut self, n: u32) {
        for b in n.to_le_bytes() {
            self.0 = (self.0 ^ b as u32).wrapping_mul(0x0100_0193);
        }
    }
    fn num(&mut self, n: f32) {
        self.int(n.to_bits());
    }
    fn at(&mut self, p: V) {
        self.num(p.x);
        self.num(p.y);
    }
    fn body(&mut self, b: &Body) {
        self.at(b.at);
        self.at(b.way);
        self.num(b.speed);
        self.num(b.rate);
    }
}
