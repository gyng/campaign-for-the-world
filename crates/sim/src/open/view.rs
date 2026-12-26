//! What the page can see: rows of numbers, and the names that never change. No rules live here.
use super::data::{Arm, Place, Sort};
use super::raid::Craft;
use super::{Fate, Of, Phase, Sea, Stand, Task};
use std::fmt::Write;

#[derive(Default)]
pub struct Views {
    pub ships: Vec<f32>,
    pub flights: Vec<f32>,
    pub contacts: Vec<f32>,
    pub raiders: Vec<f32>,
    pub fish: Vec<f32>,
    pub groups: Vec<f32>,
    pub course: Vec<f32>,
    pub decks: Vec<f32>,
    pub hud: Vec<f32>,
    pub events: Vec<f32>,
    pub passage: Vec<f32>,
    pub squalls: Vec<f32>,
    /// Events that the page has had.
    told: usize,
}
const NONE: f32 = -1.0;
fn or(i: Option<usize>) -> f32 {
    i.map_or(NONE, |i| i as f32)
}

impl Views {
    /// Fills all of it for one side. Another battle starts with new views.
    pub fn fill(&mut self, sea: &Sea, side: usize) {
        let r = &sea.rules;
        let knots = 1.0 / super::data::KNOT;
        self.passage.clear();
        if let (Some(p), Some(m)) = (&sea.passage, &r.mission) {
            self.passage.extend(sea.home(side).map(|n| n as f32));
            self.passage.extend([
                p.checked as u8 as f32,
                p.retired as u8 as f32,
                p.direct as u8 as f32,
                p.launch as f32,
                p.fix.x,
                p.fix.y,
                (sea.groups[m.group].next < m.turn && !p.direct) as u8 as f32,
                (sea.tick >= m.report && sea.tick < m.dawn && !p.direct && !p.checked) as u8 as f32,
            ]);
            for c in &p.crew {
                self.passage.extend([
                    c.water as f32,
                    c.until as f32,
                    c.aboard as f32,
                    c.helm.map_or(0, |t| t.until) as f32,
                ]);
            }
        }
        let w = &sea.weather;
        self.squalls.clear();
        for (at, radius) in w.squalls() {
            self.squalls
                .extend([at.x, at.y, radius, w.strength, w.wind.x, w.wind.y]);
        }
        self.ships.clear();
        for (i, s) in sea.ships.iter().enumerate() {
            let class = &r.classes[r.ships[s.row].class];
            self.ships.extend([
                i as f32,
                s.side as f32,
                s.body.at.x,
                s.body.at.y,
                s.body.way.x,
                s.body.way.y,
                s.body.speed * knots,
                s.fire,
                s.flood,
                s.fate as u32 as f32,
                sea.lead(s.group) as f32,
                s.body.rate / class.turn,
                or(s.beside),
                s.asks.saturating_sub(sea.tick) as f32,
                s.coast as u32 as f32,
                s.hunts.map_or(NONE, |h| h.0 as f32),
                (sea.afloat(i) && sea.raining(s.body.at)) as u8 as f32,
            ]);
        }
        self.contacts.clear();
        for (i, c) in sea.contacts.iter().enumerate() {
            if c.side != side || c.over {
                continue;
            }
            let (at, wide) = sea.guess(i);
            let (sort, row, count, high, raid) = match c.of {
                Of::Raid(n) => {
                    let row = &r.sent[sea.raids[n].row];
                    let (_, _, count, high) = sea.raid_at(n).unwrap_or_default();
                    // A first count is rounded, and a height is only low or high.
                    let count = if c.level > 1 {
                        count.ceil()
                    } else {
                        (count / 5.0).ceil() * 5.0
                    };
                    let kind = if sea.harmless(i) {
                        row.escort
                    } else {
                        row.aircraft
                    };
                    (0.0, kind as f32, count, high, n as f32)
                }
                Of::Raider(q) => {
                    let sub = sea.raiders[q].craft == Craft::Submarine;
                    let raid = sea.raiders[q].raid;
                    (
                        if sub { 1.0 } else { 2.0 },
                        sea.raids[raid].row as f32,
                        1.0,
                        0.0,
                        q as f32,
                    )
                }
                Of::Group(g) => (3.0, g as f32, 1.0, 0.0, g as f32),
            };
            self.contacts.extend([
                i as f32,
                sort,
                c.level as f32,
                at.x,
                at.y,
                wide,
                if c.level > 0 { count } else { NONE },
                if c.level > 1 { high } else { NONE },
                c.way.x,
                c.way.y,
                if c.level > 2 { row } else { NONE },
                raid,
                sea.harmless(i) as u32 as f32,
                (sea.tick - c.since) as f32,
            ]);
        }
        // Aircraft of the enemy show one by one only when a contact with them is that good.
        let clear = |n: usize| {
            sea.contacts
                .iter()
                .any(|c| c.side == side && c.of == Of::Raid(n) && c.level > 1)
        };
        self.flights.clear();
        for (i, f) in sea.flights.iter().enumerate() {
            if f.stand == Stand::Gone && f.row.is_none() {
                continue;
            }
            if f.side != side && !f.raid.is_some_and(clear) {
                continue;
            }
            let (task, x, y) = match f.task {
                Task::Patrol => (0.0, 0.0, 0.0),
                Task::Place(p) => (1.0, p.x, p.y),
                Task::Raid(n, above) => (2.0, n as f32, above as u32 as f32),
                Task::Home => (3.0, 0.0, 0.0),
                Task::Attack => (4.0, 0.0, 0.0),
                Task::Escort => (5.0, 0.0, 0.0),
            };
            let (stand, wait) = match f.stand {
                Stand::Fuelling(s) => (0.0, s),
                Stand::Arming(s) => (1.0, s),
                Stand::Ready => (2.0, 0.0),
                Stand::Queued => (3.0, 0.0),
                Stand::Air => (4.0, 0.0),
                Stand::Gone => (5.0, 0.0),
            };
            self.flights.extend([
                i as f32,
                f.side as f32,
                f.body.at.x,
                f.body.at.y,
                f.high,
                f.body.way.x,
                f.body.way.y,
                f.count.ceil(),
                stand,
                wait,
                task,
                x,
                y,
                f.fuel / r.aircraft[f.craft].minutes,
                f.rounds,
                f.craft as f32,
                or(f.raid),
                or(f.deck),
                f.held as u32 as f32,
                f.fights as u32 as f32,
                f.downed,
                f.body.speed * 1000.0,
                f.fires as u32 as f32,
                f.shaken,
                f.out.saturating_sub(sea.tick) as f32,
                (f.fresh || f.dives) as u32 as f32,
                f.body.rate,
            ]);
        }
        self.raiders.clear();
        for (i, q) in sea.raiders.iter().enumerate() {
            let hidden = q.side != side
                && matches!(q.craft, Craft::Submarine | Craft::Boat)
                && !sea.contacts.iter().any(|c| {
                    c.side == side
                        && c.of == Of::Raider(i)
                        && c.level > 0
                        && (c.level > 1 || q.craft == Craft::Boat)
                });
            if q.gone || hidden {
                continue;
            }
            self.raiders.extend([
                i as f32,
                q.side as f32,
                q.craft as u32 as f32,
                q.kind as f32,
                q.body.at.x,
                q.body.at.y,
                q.high,
                q.body.way.x,
                q.body.way.y,
                (q.away > 0) as u32 as f32,
                or(q.prey),
            ]);
        }
        self.fish.clear();
        for (i, f) in sea.fish.iter().enumerate() {
            if f.left > 0.0 && (f.seen || f.side == side) {
                self.fish.extend([
                    // Rows move when old ones are thrown out, so a torpedo is known by where it came from.
                    i as f32,
                    f.side as f32,
                    f.body.at.x,
                    f.body.at.y,
                    f.body.way.x,
                    f.body.way.y,
                    f.from.x,
                    f.from.y,
                    f.left,
                ]);
            }
        }
        self.groups.clear();
        self.course.clear();
        for (i, g) in sea.groups.iter().enumerate() {
            let m = sea.middle(i);
            let left = if g.joined { g.path.len() } else { g.next };
            let tracks = (g.side == side && !g.joined)
                .then(|| sea.tracks(side, i))
                .flatten();
            self.groups.extend([
                i as f32,
                g.side as f32,
                g.guide.at.x,
                g.guide.at.y,
                g.guide.way.x,
                g.guide.way.y,
                g.front.x,
                g.front.y,
                m.x,
                m.y,
                g.joined as u32 as f32,
                g.turn
                    .map_or(0.0, |t| t.until.saturating_sub(sea.tick) as f32),
                g.turn.map_or(0.0, |t| t.way.x),
                g.turn.map_or(0.0, |t| t.way.y),
                g.screen.way.x,
                g.screen.way.y,
                g.screen.tight,
                g.screen.seats as f32,
                tracks.is_some() as u32 as f32,
                tracks.map_or(0.0, |t| t.0.x),
                tracks.map_or(0.0, |t| t.0.y),
                g.path.len().saturating_sub(left) as f32,
                g.through as u32 as f32,
                (g.screen.held > sea.tick) as u32 as f32,
            ]);
            for p in g.path.iter().skip(left) {
                self.course.extend([p.x, p.y]);
            }
        }
        self.decks.clear();
        for (i, d) in sea.decks.iter().enumerate() {
            let at = sea.deck_at(i).map_or(super::V::default(), |p| p.0);
            self.decks.extend([
                i as f32,
                d.shut as u32 as f32,
                d.busy,
                d.queue.len() as f32,
                at.x,
                at.y,
            ]);
        }
        let [through, behind] = sea.tons(side);
        let sails = (0..sea.ships.len())
            .filter(|i| sea.ships[*i].side == side && sea.ships[*i].fate == Fate::Sails)
            .fold(0.0, |all, i| all + sea.cargo(i));
        self.hud.clear();
        let help = sea.help[side];
        self.hud.extend([
            sea.tick as f32,
            r.start as f32 + sea.tick as f32 / 60.0,
            sea.over as u32 as f32,
            sea.haste(side),
            r.gloom(sea.tick),
            sails,
            through,
            behind,
            r.sees(sea.tick),
            help.turns as u32 as f32
                + help.screen as u32 as f32 * 2.0
                + help.air as u32 as f32 * 4.0,
            sea.score(side),
            sea.shells[side] as f32,
            sea.star
                .map_or(0.0, |s| s.1.saturating_sub(sea.tick) as f32),
            sea.star.map_or(0.0, |s| s.0.x),
            sea.star.map_or(0.0, |s| s.0.y),
            sea.pots[side] as f32,
            w.cloud,
        ]);
        for s in sea.smoke.iter().filter(|s| s.2 > sea.tick) {
            let left = (s.2 - sea.tick) as f32;
            self.hud.extend([s.0.x, s.0.y, s.1.x, s.1.y, left]);
        }
        self.events.clear();
        for e in &sea.events[self.told.min(sea.events.len())..] {
            let far = |n: usize| if n == usize::MAX { NONE } else { n as f32 };
            self.events.extend([
                e.tick as f32,
                e.what as u8 as f32,
                e.side as f32,
                far(e.a),
                far(e.b),
                e.at.x,
                e.at.y,
            ]);
        }
        self.told = sea.events.len();
    }
}

impl Sea {
    /// Seconds of the war that should go by in one of the player's: fast on an empty sea, and slower the nearer a threat is.
    /// Only advice to the clock of the page. The war is the same at any speed.
    pub fn haste(&self, side: usize) -> f32 {
        const EMPTY: f32 = 600.0;
        let mut pace = EMPTY;
        if let Some(m) = &self.rules.mission {
            pace = if self.tick < m.search { 95.0 } else { 260.0 };
            if self.tick < 900
                || (m.report..m.report + 900).contains(&self.tick)
                || (m.search..m.search + 1800).contains(&self.tick)
            {
                pace = 15.0;
            }
            if self.live(side).next().is_some() {
                return 3.0;
            }
        }
        let gap = |at: super::V| self.nearest_group(side, at).map_or(f32::MAX, |g| g.1);
        if self.live(side).any(|f| gap(f.body.at) < 7.0) {
            return 7.0;
        }
        // A fight in the air is worth looking at.
        for f in self
            .flights
            .iter()
            .filter(|f| f.side == side && f.row.is_some())
        {
            let Task::Raid(raid, _) = f.task else {
                continue;
            };
            let far = |t: &usize| self.flights[*t].body.at.to(f.body.at);
            let near = self.bombers(raid).map(|t| far(&t)).fold(f32::MAX, f32::min);
            if f.stand == Stand::Air && near < 9.0 {
                pace = pace.min(if f.fights { 9.0 } else { (near * 3.0).max(9.0) });
            }
        }
        for q in &self.raiders {
            if q.side == side || q.gone || q.away > 0 {
                continue;
            }
            let far = gap(q.body.at);
            match q.craft {
                Craft::Bomber | Craft::Torpedo => pace = pace.min(11.0),
                Craft::Boat if far < self.rules.sees(self.tick) + 5.0 => {
                    pace = pace.min(((far - 4.0) / q.body.speed / 13.0).clamp(8.0, 40.0));
                }
                Craft::Submarine => {
                    pace = pace.min(((far - 5.5) / 0.0075 / 9.0).clamp(16.0, 200.0));
                }
                _ => {}
            }
        }
        for c in self.contacts.iter().filter(|c| c.side == side && !c.over) {
            if let Of::Raid(n) = c.of {
                if self.raids[n].phase != Phase::Comes || self.harmless_far(n) {
                    continue;
                }
                let far = gap(c.at) - 6.0;
                pace = pace.min((far / 0.085 / 9.5).clamp(10.0, 60.0));
            }
        }
        // A decision that is open, and a while to breathe after the last blow.
        if self
            .ships
            .iter()
            .any(|s| s.side == side && s.asks > self.tick)
        {
            pace = pace.min(60.0);
        }
        let last = self.events.iter().rev().find(|e| {
            e.side == side
                && matches!(
                    e.what,
                    super::What::Torpedoed
                        | super::What::Bombed
                        | super::What::Miss
                        | super::What::Sunk
                )
        });
        if let Some(e) = last {
            let ago = (self.tick - e.tick) as f32;
            pace = pace.min(24.0 + ago * 1.2);
        }
        pace
    }
    fn harmless_far(&self, n: usize) -> bool {
        self.bombers(n).next().is_none()
    }
}

fn quote(s: &str) -> String {
    format!("\"{}\"", s.replace('"', "'"))
}
/// The names and numbers that never change, as JSON.
pub fn catalog(sea: &Sea) -> String {
    let r = &sea.rules;
    let mut o = String::from("{");
    let list = |rows: Vec<String>| format!("[{}]", rows.join(","));
    let line = |p: &[super::V]| list(p.iter().map(|p| format!("[{},{}]", p.x, p.y)).collect());
    let _ = write!(
        o,
        "\"name\":{},\"from\":{},\"sides\":[{},{}],\"flags\":[{},{}],\"size\":[{},{}],\"corner\":{:?},\"goal\":[{},{}],\"hull\":{},\"ring\":{},\"dusk\":{},\"dark\":{},\"start\":{}",
        quote(&r.name), quote(&r.from), quote(&r.sides[0]), quote(&r.sides[1]), quote(&r.flags[0]), quote(&r.flags[1]),
        r.size.x, r.size.y, r.corner, r.goal.x, r.goal.y, r.tactics.hull, r.tactics.ring, r.dusk, r.dark, r.start,
    );
    let classes = r.classes.iter().map(|c| {
        format!(
            "{{\"key\":{},\"model\":{},\"length\":{},\"beam\":{},\"screen\":{}}}",
            quote(&c.key),
            quote(&c.model),
            c.length,
            c.beam,
            c.screen
        )
    });
    let _ = write!(o, ",\"classes\":{}", list(classes.collect()));
    let ships = r.ships.iter().map(|s| {
        format!(
            "{{\"key\":{},\"name\":{},\"class\":{},\"group\":{},\"crew\":{},\"cargo\":{},\"fuel\":{}}}",
            quote(&s.key),
            quote(&s.name),
            s.class,
            s.group,
            s.crew,
            s.cargo,
            s.fuel
        )
    });
    let _ = write!(o, ",\"ships\":{}", list(ships.collect()));
    let groups = r.groups.iter().map(|g| {
        format!(
            "{{\"name\":{},\"side\":{},\"leaves\":{},\"withdraws\":{}}}",
            quote(&g.name),
            g.side,
            g.leaves,
            g.withdraws
        )
    });
    let _ = write!(o, ",\"groups\":{}", list(groups.collect()));
    let decks = r.decks.iter().map(|d| match d.place {
        Place::Ship(i) => format!("{{\"ship\":{i},\"side\":{}}}", d.side),
        Place::Land(_) => format!("{{\"ship\":-1,\"side\":{}}}", d.side),
    });
    let _ = write!(o, ",\"decks\":{}", list(decks.collect()));
    let craft = r.aircraft.iter().map(|a| {
        let arm = match a.arm {
            Arm::Guns => "guns",
            Arm::Bomb => "bomb",
            Arm::Torpedo => "torpedo",
        };
        format!(
            "{{\"name\":{},\"model\":{},\"speed\":{},\"arm\":\"{arm}\"}}",
            quote(&a.name),
            quote(&a.model),
            a.speed
        )
    });
    let _ = write!(o, ",\"aircraft\":{}", list(craft.collect()));
    let squadrons = r.squadrons.iter().map(|q| {
        format!(
            "{{\"name\":{},\"aircraft\":{},\"deck\":{},\"count\":{}}}",
            quote(&q.name),
            q.aircraft,
            q.deck,
            q.count
        )
    });
    let _ = write!(o, ",\"squadrons\":{}", list(squadrons.collect()));
    let sent = r.sent.iter().map(|s| {
        let sort = match s.sort {
            Sort::Raid => "raid",
            Sort::Submarine => "submarine",
            Sort::Boats => "boats",
        };
        format!("{{\"name\":{},\"sort\":\"{sort}\"}}", quote(&s.name))
    });
    let _ = write!(o, ",\"sent\":{}", list(sent.collect()));
    let coasts = r.coasts.iter().map(|c| {
        format!(
            "{{\"name\":{},\"shoal\":{},\"points\":{}}}",
            quote(&c.name),
            c.shoal,
            line(&c.points)
        )
    });
    let _ = write!(o, ",\"coasts\":{}", list(coasts.collect()));
    let places = r
        .places
        .iter()
        .map(|(n, p)| format!("{{\"name\":{},\"at\":[{},{}]}}", quote(n), p.x, p.y));
    let _ = write!(o, ",\"places\":{}}}", list(places.collect()));
    o
}
