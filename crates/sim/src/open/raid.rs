//! What the plan of the day sends: raids that come as formations and break up near the ships, submarines that lie in wait, and
//! torpedo boats in the dark. After that each aircraft or boat goes for a ship of its own.
use super::body::{Body, V};
use super::data::{Aim, Arm, Sort, KNOT};
use super::{Fate, Fish, Flight, Of, Phase, Sea, Stand, Task, What};

/// Km from the ships at which a raid comes into being, and at which it is forgotten.
const FAR: f32 = 112.0;
const TARGET_RANGE: f32 = 25.0;
const MINUTE: f32 = 1.0 / 60.0;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Craft {
    Bomber,
    Torpedo,
    Submarine,
    Boat,
}
/// One aircraft, boat or submarine that attacks by itself.
pub struct Raider {
    pub side: usize,
    pub craft: Craft,
    /// A row of the aircraft, or of nothing.
    pub kind: usize,
    pub raid: usize,
    pub body: Body,
    pub high: f32,
    /// The ship that it goes for.
    pub prey: Option<usize>,
    pub shaken: f32,
    /// Torpedoes or bombs left.
    pub fish: usize,
    /// It has done what it came for, or was driven off.
    pub away: u32,
    pub gone: bool,
    pub circling: u32,
}

impl Sea {
    pub(super) fn send(&mut self) {
        for n in 0..self.raids.len() {
            if self.raids[n].phase == Phase::Waits(self.tick) {
                if self
                    .passage
                    .as_ref()
                    .is_some_and(|p| p.found == 0 || p.lost)
                    && self.rules.sent[n].sort == Sort::Raid
                {
                    self.raids[n].phase = Phase::Done;
                } else {
                    self.launch(n);
                }
            }
        }
        if self.tick.is_multiple_of(5) {
            for n in 0..self.raids.len() {
                self.follow(n);
            }
        }
    }
    /// The group that something is sent against.
    fn mark_of(&self, n: usize) -> Option<usize> {
        let s = &self.rules.sent[self.raids[n].row];
        let foe = 1 - s.side;
        let g = match s.aim {
            Aim::Group(g) => Some(g),
            Aim::Decks => {
                let of = (0..self.decks.len()).filter_map(|d| self.deck_ship(d));
                of.filter(|i| self.ships[*i].side == foe && self.afloat(*i))
                    .map(|i| self.lead(self.ships[i].group))
                    .next()
            }
        };
        g.filter(|g| {
            !self.groups[*g].through
                && (self.passage.is_none()
                    || self.ships.iter().enumerate().any(|(i, ship)| {
                        ship.group == *g
                            && self.afloat(i)
                            && !self.rules.classes[self.rules.ships[ship.row].class].screen
                            && ship.body.at.to(self.middle(*g)) < TARGET_RANGE
                    }))
        })
    }
    fn deck_ship(&self, d: usize) -> Option<usize> {
        match self.rules.decks[self.decks[d].row].place {
            super::Place::Ship(i) => Some(i),
            super::Place::Land(_) => None,
        }
    }
    fn launch(&mut self, n: usize) {
        let r = self.rules.clone();
        let s = &r.sent[self.raids[n].row];
        let Some(g) = self.mark_of(n) else {
            self.raids[n].phase = Phase::Done;
            return;
        };
        self.raids[n].phase = Phase::Comes;
        self.raids[n].waves += 1;
        let (home, front) = (self.middle(g), self.groups[g].guide.way);
        match s.sort {
            Sort::Raid => {
                let out = (s.from - home)
                    .unit(front.right())
                    .turned(self.rng.range(-0.35, 0.35));
                let start = home + out * FAR;
                // Round to one side first, if it comes that way.
                let side = if s.aside > 1.5 {
                    self.rng.range(-1.0, 1.0).round()
                } else {
                    s.aside
                };
                if side != 0.0 {
                    let off = front.right() * side + front * self.rng.range(-0.3, 0.6);
                    self.raids[n].round = Some(off.unit(front) * self.rng.range(34.0, 44.0));
                }
                let mut flight = |craft: usize, count: usize, task: Task, at: V, high: f32| {
                    let speed = r.aircraft[craft].speed;
                    self.flights.push(Flight {
                        side: s.side,
                        row: None,
                        craft,
                        deck: None,
                        raid: Some(n),
                        body: Body {
                            at,
                            way: out * -1.0,
                            speed,
                            rate: 0.0,
                        },
                        high,
                        count: count as f32,
                        stand: Stand::Air,
                        task,
                        fuel: 999.0,
                        rounds: 1.0,
                        shaken: 0.0,
                        burst: 0.0,
                        target: None,
                        fresh: false,
                        out: 0,
                        off: out,
                        fear: 0.0,
                        passed: None,
                        dives: false,
                        fights: false,
                        fires: false,
                        held: false,
                        downed: 0.0,
                    });
                };
                let high = r.aircraft[s.aircraft].high;
                if !self.raids[n].feint {
                    flight(s.aircraft, s.count, Task::Attack, start, high);
                    self.raids[n].came = s.count as f32;
                }
                if s.escorts > 0 {
                    let task = if self.raids[n].feint {
                        Task::Attack
                    } else {
                        Task::Escort
                    };
                    flight(s.escort, s.escorts, task, start - out * 1.5, high + 1.0);
                }
            }
            Sort::Submarine => {
                let aside = self.rng.range(r.submarine.aside[0], r.submarine.aside[1]);
                let aside = if self.rng.unit() < 0.5 { -aside } else { aside };
                let ahead = self.along(g, r.submarine.ahead);
                let way = (ahead - home).unit(front);
                self.raider(
                    n,
                    Craft::Submarine,
                    0,
                    ahead + way.right() * aside,
                    way * -1.0,
                );
            }
            Sort::Boats => {
                // From ahead, on one side or the other.
                let side = if self.rng.unit() < 0.5 { -1.0 } else { 1.0 };
                let out = front.turned(side * self.rng.range(0.4, 1.3));
                for k in 0..s.count {
                    let at = home + out * r.boat.from + out.right() * (k as f32 * 0.7);
                    if r.wet(at) {
                        self.raider(n, Craft::Boat, 0, at, out * -1.0);
                    }
                }
                self.raids[n].came += s.count as f32;
                if s.again > 0 {
                    self.raids[n].phase = Phase::Waits(self.tick + s.again);
                }
            }
        }
    }
    /// A point of the course, so many km on from the guide.
    fn along(&self, g: usize, mut left: f32) -> V {
        let q = &self.groups[g];
        let mut at = q.guide.at;
        for &p in q.path.iter().skip(q.next) {
            let far = at.to(p);
            if far >= left {
                return at + (p - at).unit(q.front) * left;
            }
            left -= far;
            at = p;
        }
        at
    }
    fn raider(&mut self, raid: usize, craft: Craft, kind: usize, at: V, way: V) -> usize {
        let r = &self.rules;
        let (speed, fish) = match craft {
            Craft::Submarine => (r.submarine.speed * KNOT, r.submarine.fish),
            Craft::Boat => (r.boat.speed * KNOT, r.boat.fish),
            _ => (r.aircraft[kind].speed, 1),
        };
        self.raiders.push(Raider {
            side: self.raids[raid].side,
            craft,
            kind,
            raid,
            body: Body {
                at,
                way,
                speed,
                rate: 0.0,
            },
            high: 0.0,
            prey: None,
            shaken: 0.0,
            fish,
            away: 0,
            gone: false,
            circling: 0,
        });
        self.raiders.len() - 1
    }
    /// Raids that are near break up. Those that have nobody left are over.
    fn follow(&mut self, n: usize) {
        let row = self.raids[n].row;
        if self.rules.sent[row].sort != Sort::Raid {
            return;
        }
        match self.raids[n].phase {
            Phase::Comes => {
                let foe = 1 - self.raids[n].side;
                let list: Vec<usize> = self.bombers(n).collect();
                if list.is_empty() {
                    self.raids[n].phase = Phase::Done;
                    self.send_home(n);
                    self.toll(n, What::Broken);
                }
                for f in list {
                    // Once it is on its side of the ships it comes in, and does not go round again.
                    let at = self.flights[f].body.at;
                    if let Some(off) = self.raids[n].round {
                        let home = self.nearest_group(foe, at).map_or(at, |g| self.middle(g.0));
                        let out = off.dot(at - home) / off.len();
                        if (home + off).to(at) < 5.0 || (out > 24.0 && home.to(at) < 44.0) {
                            self.raids[n].round = None;
                        }
                    }
                    let q = &self.flights[f];
                    let arm = self.rules.aircraft[q.craft].arm;
                    let near = self.nearest_group(foe, q.body.at).map_or(0.0, |x| x.1);
                    let [low, high] = self.rules.air.splits;
                    match arm {
                        Arm::Torpedo if near < low => self.split(n, f),
                        Arm::Bomb if near < high => self.split(n, f),
                        // A feint turns for home when it is close.
                        Arm::Guns if near < 11.0 => {
                            self.raids[n].phase = Phase::Done;
                            self.send_home(n);
                        }
                        _ => {}
                    }
                }
            }
            Phase::Attacks
                if !self
                    .raiders
                    .iter()
                    .any(|q| q.raid == n && !q.gone && q.away == 0) =>
            {
                self.raids[n].phase = Phase::Done;
            }
            _ => {}
        }
    }
    fn send_home(&mut self, n: usize) {
        for f in self.flights.iter_mut().filter(|f| f.raid == Some(n)) {
            f.task = Task::Home;
        }
    }
    /// A formation breaks up: every aircraft picks a ship.
    fn split(&mut self, n: usize, f: usize) {
        let (body, high, shaken, kind) = {
            let q = &self.flights[f];
            (q.body, q.high, q.shaken, q.craft)
        };
        let count = self.flights[f].count.ceil() as usize;
        self.flights[f].stand = Stand::Gone;
        let torpedo = self.rules.aircraft[kind].arm == Arm::Torpedo;
        let craft = if torpedo {
            Craft::Torpedo
        } else {
            Craft::Bomber
        };
        let gap = if torpedo { 0.62 } else { 0.3 };
        for k in 0..count {
            let off = k as f32 - (count as f32 - 1.0) * 0.5;
            let at = body.at + body.way.right() * (off * gap) - body.way * (off.abs() * 0.15);
            let i = self.raider(n, craft, kind, at, body.way);
            self.raiders[i].high = high;
            self.raiders[i].shaken = shaken;
            self.raiders[i].prey = self.pick(n, i);
        }
        self.raids[n].phase = Phase::Attacks;
        self.send_home(n);
        self.toll(n, What::Toll);
        self.tell(What::Attack, 1 - self.raids[n].side, n, count, body.at);
    }
    fn toll(&mut self, n: usize, what: What) {
        let q = &self.raids[n];
        let Some(at) = self
            .contacts
            .iter()
            .find(|c| c.of == Of::Raid(n))
            .map(|c| c.at)
        else {
            return;
        };
        if q.downed + q.back > 0 {
            self.tell(
                what,
                1 - q.side,
                n,
                self.rules.sent[q.row].aircraft * 10_000 + (q.downed * 100 + q.back) as usize,
                at,
            );
        }
    }
    /// One aircraft on its way home from a formation.
    pub(super) fn turn_back(&mut self, n: usize, kind: usize, at: V, way: V, high: f32) {
        let i = self.raider(n, Craft::Bomber, kind, at, way);
        self.raiders[i].high = high;
        self.raiders[i].fish = 0;
        self.raiders[i].away = self.tick + 260;
    }
    fn obscured(&self, i: usize, s: usize) -> bool {
        self.raiders[i].craft == Craft::Bomber && self.raining(self.ships[s].body.at)
    }
    /// Prefer the deck or a nearby ship with cargo.
    fn pick(&mut self, n: usize, i: usize) -> Option<usize> {
        let foe = 1 - self.raids[n].side;
        let at = self.raiders[i].body.at;
        if self.rules.sent[self.raids[n].row].aim == Aim::Decks {
            let decks: Vec<usize> = (0..self.decks.len())
                .filter_map(|d| self.deck_ship(d))
                .filter(|s| self.ships[*s].side == foe && self.afloat(*s) && !self.obscured(i, *s))
                .collect();
            if !decks.is_empty() && self.rng.unit() < 0.7 {
                return Some(decks[self.rng.below(decks.len())]);
            }
        }
        let mut near: Vec<(f32, usize)> = vec![];
        for s in 0..self.ships.len() {
            if self.ships[s].side != foe || !self.afloat(s) || self.obscured(i, s) {
                continue;
            }
            let class = &self.rules.classes[self.rules.ships[self.ships[s].row].class];
            let far = self.ships[s].body.at.to(at);
            if self.passage.is_some() && (class.screen || far > TARGET_RANGE) {
                continue;
            }
            // Small and quick ships are poor targets.
            let worth = if self.cargo(s) > 0.0 {
                0.0
            } else if class.screen {
                5.0
            } else {
                1.0
            };
            // Whoever has been picked by others already is left to them.
            let rest = self.raiders.iter();
            let same = rest.filter(|q| q.raid == n && !q.gone && q.away == 0 && q.prey == Some(s));
            let taken = same.count() as f32 * 1.4;
            near.push((far + worth + taken + self.rng.unit() * 2.6, s));
        }
        near.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
        near.first().map(|x| x.1)
    }

    /// Where a formation of bombers flies: round to its side first, then in.
    pub(super) fn inbound(&self, f: usize, _r: &super::Rules) -> (V, f32) {
        let q = &self.flights[f];
        let raid = &self.raids[q.raid.unwrap_or(0)];
        let foe = 1 - q.side;
        let home = self
            .nearest_group(foe, q.body.at)
            .map_or(q.body.at, |g| self.middle(g.0));
        let to = home + raid.round.unwrap_or_default();
        (to, q.high)
    }

    /// Every raider, one second on.
    pub(super) fn strike(&mut self) {
        let r = self.rules.clone();
        for i in 0..self.raiders.len() {
            if self.raiders[i].gone {
                continue;
            }
            match self.raiders[i].craft {
                Craft::Bomber | Craft::Torpedo => self.attack(i, &r),
                Craft::Submarine => self.lurk(i, &r),
                Craft::Boat => self.dash(i, &r),
            }
        }
    }
    /// Ahead of a ship by the time that something at this speed takes to get there.
    fn lead_on(&self, s: usize, at: V, speed: f32) -> V {
        let b = &self.ships[s].body;
        let mut to = b.at;
        for _ in 0..2 {
            to = b.at + b.way * (b.speed * at.to(to) / speed);
        }
        to
    }
    /// Lets one go, a little wide of where it should run.
    fn drop(&mut self, i: usize, run: f32, wrong: f32) {
        let speed = self.rules.torpedo.speed * KNOT;
        let q = &self.raiders[i];
        let Some(s) = q.prey else { return };
        let (at, side, raid) = (q.body.at, q.side, q.raid);
        let way = (self.lead_on(s, at, speed) - at)
            .unit(q.body.way)
            .turned(wrong);
        self.fish.push(Fish {
            side,
            raid,
            body: Body {
                at,
                way,
                speed,
                rate: 0.0,
            },
            from: at,
            left: run,
            seen: false,
            since: 0,
        });
        self.raiders[i].fish -= 1;
    }
    /// Whether smoke lies between two points.
    fn hidden(&self, a: V, b: V) -> bool {
        let side = |p: V, q: V, o: V| (q - p).cross(o - p) > 0.0;
        let crosses = |p: V, q: V| side(a, b, p) != side(a, b, q) && side(p, q, a) != side(p, q, b);
        self.smoke
            .iter()
            .any(|s| s.2 > self.tick && crosses(s.0, s.1))
    }
    /// Most errors are small: the mean of two rolls.
    fn slip(&mut self, by: f32) -> f32 {
        (self.rng.range(-1.0, 1.0) + self.rng.range(-1.0, 1.0)) * by
    }
    fn attack(&mut self, i: usize, r: &super::Rules) {
        let foe = 1 - self.raiders[i].side;
        let q = &self.raiders[i];
        let at = q.body.at;
        let flak = self.flak(foe, at) * if q.high > 1.5 { 0.7 } else { 1.0 };
        if q.away > 0 {
            // Out again, low and straight.
            let out = self
                .nearest_group(foe, at)
                .map_or(q.body.way, |g| (at - self.middle(g.0)).unit(q.body.way));
            let q = &mut self.raiders[i];
            q.high += (0.4 - q.high) * 0.05;
            q.body.steer(out, r.air.turn, 3.0);
            q.body.go();
            q.gone = self.tick > q.away;
            return;
        }
        if self.rng.unit() < flak * r.guns.flak * MINUTE {
            self.raiders[i].gone = true;
            self.tell(What::Downed, 1 - foe, usize::MAX, i, at);
            return;
        }
        let raid = self.raiders[i].raid;
        let mut prey = self.raiders[i].prey;
        if prey.is_none_or(|s| !self.afloat(s) || self.obscured(i, s)) {
            prey = self.pick(raid, i);
            self.raiders[i].prey = prey;
        }
        let Some(s) = prey else {
            let obscured = self.weather.active > 0
                && self.ships.iter().enumerate().any(|(s, ship)| {
                    ship.side == foe
                        && self.afloat(s)
                        && !r.classes[r.ships[ship.row].class].screen
                        && ship.body.at.to(at) <= TARGET_RANGE
                        && self.obscured(i, s)
                });
            let q = &mut self.raiders[i];
            if q.craft == Craft::Bomber && r.rain.circle > 0 && obscured {
                if q.circling == 0 {
                    q.circling = self.tick + r.rain.circle;
                }
                if self.tick < q.circling {
                    q.body.steer(q.body.way.right(), r.air.turn, 3.0);
                    q.body.go();
                    return;
                }
            }
            q.away = self.tick + 200;
            return;
        };
        let far = self.ships[s].body.at.to(at);
        let torpedo = self.raiders[i].craft == Craft::Torpedo;
        let speed = self.raiders[i].body.speed;
        let to = self.lead_on(s, at, speed);
        let q = &mut self.raiders[i];
        q.body
            .steer((to - at).unit(q.body.way), r.air.turn * 1.5, 3.0);
        q.body.go();
        if torpedo {
            q.high += (0.06 - q.high) * 0.02;
            if far < r.torpedo.drop + r.torpedo.early * flak {
                let blind = self.hidden(at, self.ships[s].body.at);
                let blind = if blind { r.smoke.wrong } else { 1.0 };
                let rain = if self.raining(self.ships[s].body.at) {
                    r.rain.wrong
                } else {
                    1.0
                };
                let wide =
                    self.slip(r.torpedo.wrong * blind * rain * (1.0 + self.raiders[i].shaken));
                self.drop(i, r.torpedo.air, wide);
                self.raiders[i].away = self.tick + 150;
            }
        } else {
            // Down in the last part of the way.
            if far < 3.5 && r.mission.is_none() {
                let want = 0.35 + far * 0.5;
                q.high += (want - q.high).clamp(-0.07, 0.0);
            }
            if far < 0.3 {
                self.bomb(i, s, r);
            }
        }
    }
    fn bomb(&mut self, i: usize, s: usize, r: &super::Rules) {
        self.raiders[i].away = self.tick + 120;
        self.raiders[i].fish = 0;
        let b = &self.ships[s].body;
        let (at, side) = (b.at, self.ships[s].side);
        let class = &r.classes[r.ships[self.ships[s].row].class];
        let hard = (b.rate.abs() / class.turn * 1.5).min(1.0);
        let evade = 1.0 + (r.bomb.turning - 1.0) * hard;
        let calm = (1.0 - self.raiders[i].shaken).max(r.bomb.worst);
        // Long ships are easier to hit.
        let size = (class.length / 0.15).min(1.6);
        if self.rng.unit() < r.bomb.hit * evade * calm * size {
            let flood = self.rng.range(r.bomb.harm[0], r.bomb.harm[1]);
            let fire = self.rng.range(r.bomb.fire[0], r.bomb.fire[1]);
            self.raids[self.raiders[i].raid].hits += 1;
            self.tell(What::Bombed, side, s, i, at);
            self.hurt(s, flood, fire + self.on_deck(s));
        } else {
            self.tell(What::Miss, side, s, i, at);
        }
    }
    /// Aircraft with fuel in them and bombs under them feed a fire.
    fn on_deck(&self, s: usize) -> f32 {
        let d = (0..self.decks.len()).find(|d| self.deck_ship(*d) == Some(s));
        let of = self.flights.iter().filter(|f| d.is_some() && f.deck == d);
        of.map(|f| match f.stand {
            Stand::Arming(_) => 0.35,
            Stand::Fuelling(_) | Stand::Queued => 0.12,
            _ => 0.0,
        })
        .sum()
    }

    fn lurk(&mut self, i: usize, r: &super::Rules) {
        let q = &self.raiders[i];
        let (at, side) = (q.body.at, q.side);
        let foe = 1 - side;
        if q.away > 0 {
            self.raiders[i].gone = self.tick > q.away;
            return;
        }
        let hunters = self.hunters(at, r.submarine.reach);
        let near = self.escorts(foe, at, r.submarine.reach) + hunters;
        let known = self
            .contacts
            .iter()
            .any(|c| c.of == Of::Raider(i) && c.level > 1);
        // An escort that has found it keeps it down.
        if known && self.rng.unit() < near * r.guns.depth * MINUTE {
            self.raiders[i].away = self.tick + 60;
            self.tell(What::Driven, foe, i, 0, at);
            return;
        }
        // The nearest ship worth four torpedoes.
        let far = |s: &usize| self.ships[*s].body.at.to(at);
        let screen =
            |s: &usize| self.rules.classes[self.rules.ships[self.ships[*s].row].class].screen;
        let prey = (0..self.ships.len())
            .filter(|s| self.ships[*s].side == foe && self.afloat(*s) && !screen(s))
            .min_by(|a, b| far(a).total_cmp(&far(b)));
        let Some(s) = prey else { return };
        self.raiders[i].prey = prey;
        let to = self.lead_on(s, at, self.raiders[i].body.speed.max(0.004));
        let dist = far(&s);
        let q = &mut self.raiders[i];
        q.body.steer((to - at).unit(q.body.way), 0.01, 10.0);
        q.body.go();
        if dist < r.submarine.fires {
            let n = self.raiders[i].fish;
            let aim = self.slip(0.02);
            for k in 0..n {
                self.drop(
                    i,
                    r.torpedo.sea,
                    aim + (k as f32 - (n as f32 - 1.0) * 0.5) * r.submarine.fan,
                );
            }
            self.raiders[i].away = self.tick + 240;
        } else if self.passed(foe, at) {
            self.raiders[i].away = self.tick + 1;
        }
    }
    /// The ships have gone by, and it cannot catch them.
    fn passed(&self, foe: usize, at: V) -> bool {
        self.nearest_group(foe, at).is_none_or(|(g, far)| {
            far > 9.0 && (at - self.middle(g)).dot(self.groups[g].guide.way) < 0.0
        })
    }
    fn dash(&mut self, i: usize, r: &super::Rules) {
        let q = &self.raiders[i];
        let (at, side, raid) = (q.body.at, q.side, q.raid);
        let foe = 1 - side;
        if q.away > 0 {
            let q = &mut self.raiders[i];
            q.body.go();
            q.gone = self.tick > q.away;
            return;
        }
        // In the light of a star shell guns reach further and hit better.
        let lit = self
            .star
            .is_some_and(|s| s.1 > self.tick && s.0.to(at) < r.star.wide);
        let near = self.escorts(foe, at, if lit { r.star.reach } else { 2.8 });
        let guns = r.guns.boats * if lit { r.star.guns } else { 1.0 };
        if self.rng.unit() < near * guns * MINUTE {
            let out = self.raiders[i].body.way * -1.0;
            self.raiders[i].body.way = out.turned(0.4);
            self.raiders[i].away = self.tick + 300;
            self.tell(What::Driven, foe, i, 1, at);
            return;
        }
        let mut prey = self.raiders[i].prey;
        if prey.is_none_or(|s| !self.afloat(s) || self.ships[s].fate == Fate::Sunk) {
            prey = self.pick(raid, i);
            self.raiders[i].prey = prey;
        }
        let Some(s) = prey else { return };
        let to = self.lead_on(s, at, self.raiders[i].body.speed);
        let dist = self.ships[s].body.at.to(at);
        let q = &mut self.raiders[i];
        q.body.steer((to - at).unit(q.body.way), 0.05, 3.0);
        q.body.go();
        // Through smoke they have to come closer, and still aim badly.
        let blind = self.hidden(at, self.ships[s].body.at);
        let [near, blind] = if blind {
            [-r.smoke.closer / r.torpedo.early, r.smoke.wrong]
        } else {
            [near, 1.0]
        };
        if dist < r.boat.fires + r.torpedo.early * near {
            let n = self.raiders[i].fish;
            for k in 0..n {
                let wide = self.slip(r.torpedo.wrong * 0.8 * blind) + (k as f32 - 0.5) * 0.05;
                self.drop(i, r.torpedo.air, wide);
            }
            let out = self.raiders[i].body.way.turned(2.4);
            self.raiders[i].body.way = out;
            self.raiders[i].away = self.tick + 360;
        }
    }
}
