//! Aircraft: the work of the decks, how squadrons fly, and what happens where two of them meet.
use super::body::{v, V};
use super::data::{Arm, Place};
use super::{Fate, Flight, Phase, Sea, Stand, Task, What};

const MINUTE: f32 = 1.0 / 60.0;

impl Sea {
    /// Where a deck is now, and which way it points. None when it is gone.
    pub fn deck_at(&self, d: usize) -> Option<(V, V)> {
        match self.rules.decks[self.decks[d].row].place {
            Place::Land(p) => Some((p, v(1.0, 0.0))),
            Place::Ship(i) => {
                let s = &self.ships[i];
                matches!(s.fate, Fate::Sails | Fate::Behind).then_some((s.body.at, s.body.way))
            }
        }
    }
    /// Whether the group of a deck has left for good.
    pub(super) fn withdrawn(&self, d: usize) -> bool {
        match self.rules.decks[self.decks[d].row].place {
            Place::Land(_) => false,
            Place::Ship(i) => {
                let g = self.ships[i].group;
                self.rules.groups[g].withdraws && !self.groups[g].joined
            }
        }
    }
    pub(super) fn open(&self, d: usize) -> bool {
        !self.decks[d].shut && self.deck_at(d).is_some()
    }
    /// A deck burns or lists too much, or works again.
    fn look_after(&mut self, d: usize) {
        let Place::Ship(i) = self.rules.decks[self.decks[d].row].place else {
            return;
        };
        let (fire, flood, side) = (self.ships[i].fire, self.ships[i].flood, self.ships[i].side);
        let bad = fire > 0.12 || flood > 0.35 || !self.afloat(i);
        if bad == self.decks[d].shut {
            return;
        }
        self.decks[d].shut = bad;
        let at = self.ships[i].body.at;
        self.tell(if bad { What::Shut } else { What::Open }, side, d, i, at);
        if bad {
            for f in std::mem::take(&mut self.decks[d].queue) {
                self.flights[f].stand = Stand::Ready;
            }
        }
    }
    /// The deck does one thing at a time: a squadron starts, or a squadron lands.
    pub(super) fn work(&mut self) {
        let r = self.rules.clone();
        for d in 0..self.decks.len() {
            self.look_after(d);
            self.decks[d].busy = (self.decks[d].busy - 1.0).max(0.0);
            if self.decks[d].busy > 0.0 || !self.open(d) {
                continue;
            }
            let Some((at, way)) = self.deck_at(d) else {
                continue;
            };
            // Whoever is low on fuel cannot wait, so landing goes first.
            let side = r.decks[self.decks[d].row].side;
            let back = (0..self.flights.len()).find(|&f| {
                let q = &self.flights[f];
                q.side == side
                    && q.deck == Some(d)
                    && q.stand == Stand::Air
                    && q.task == Task::Home
                    && q.body.at.to(at) < 2.5
            });
            if let Some(f) = back {
                let q = &mut self.flights[f];
                q.stand = Stand::Fuelling(r.deck.fuel);
                q.held = false;
                q.high = 0.0;
                q.shaken = 0.0;
                q.passed = None;
                q.fear = 0.0;
                q.out = 0;
                q.burst = 0.0;
                self.decks[d].busy = r.deck.land;
                self.tell(What::Landed, side, f, d, at);
            } else if let Some(f) = self.decks[d].queue.pop_front() {
                let full = r.aircraft[self.flights[f].craft].minutes;
                let q = &mut self.flights[f];
                q.stand = Stand::Air;
                q.body.at = at;
                q.body.way = way;
                [q.high, q.fuel, q.rounds, q.burst] = [0.1, full, 1.0, 0.0];
                if q.task == Task::Home {
                    q.task = Task::Patrol;
                }
                self.decks[d].busy = r.deck.start;
                self.tell(What::Started, side, f, d, at);
            }
        }
    }
    /// The nearest deck of its side that works.
    fn haven(&self, f: usize) -> Option<usize> {
        let q = &self.flights[f];
        let of = (0..self.decks.len())
            .filter(|d| self.rules.decks[self.decks[*d].row].side == q.side && self.open(*d));
        let far = |d: usize| self.deck_at(d).map_or(f32::MAX, |(p, _)| p.to(q.body.at));
        of.min_by(|a, b| far(*a).total_cmp(&far(*b)))
    }
    /// Bombers of a raid that still fly together.
    pub(super) fn bombers(&self, r: usize) -> impl Iterator<Item = usize> + '_ {
        (0..self.flights.len()).filter(move |f| {
            let q = &self.flights[*f];
            q.raid == Some(r) && q.stand == Stand::Air && q.task == Task::Attack
        })
    }
    fn raiders_of(&self, r: usize) -> impl Iterator<Item = usize> + '_ {
        (0..self.flights.len()).filter(move |f| {
            let q = &self.flights[*f];
            q.raid == Some(r) && q.stand == Stand::Air
        })
    }

    pub(super) fn fly(&mut self) {
        let r = self.rules.clone();
        for f in 0..self.flights.len() {
            match self.flights[f].stand {
                Stand::Fuelling(left) if left > 1.0 => {
                    self.flights[f].stand = Stand::Fuelling(left - 1.0);
                }
                Stand::Fuelling(_) => self.flights[f].stand = Stand::Ready,
                Stand::Arming(left) if left > 1.0 => {
                    self.flights[f].stand = Stand::Arming(left - 1.0);
                }
                Stand::Arming(_) => self.flights[f].stand = Stand::Ready,
                Stand::Air => self.wing(f, &r),
                _ => {}
            }
        }
    }
    fn wing(&mut self, f: usize, r: &super::Rules) {
        let kind = &r.aircraft[self.flights[f].craft];
        let own = self.flights[f].row.is_some();
        if own {
            let fights = self.flights[f].fights;
            let reserve = r.mission.as_ref().map_or(r.deck.home, |m| {
                let q = &self.flights[f];
                m.reserve
                    + q.deck
                        .and_then(|d| self.deck_at(d))
                        .map_or(0.0, |d| d.0.to(q.body.at) / kind.speed / 60.0)
            });
            let q = &mut self.flights[f];
            q.fuel -= MINUTE * if fights { 3.0 } else { 1.0 };
            // They come home in time by themselves, whatever they were told.
            if q.fuel < reserve || q.rounds < 0.1 {
                q.task = Task::Home;
            }
            if q.fuel <= 0.0 {
                q.stand = Stand::Gone;
                let (side, at) = (q.side, q.body.at);
                self.tell(What::Ditched, side, f, 0, at);
                return;
            }
        }
        let (at, high) = (self.flights[f].body.at, self.flights[f].high);
        let side = self.flights[f].side;
        // Where to, how high, and how tight.
        let out = self.flights[f].out > self.tick && self.flights[f].task != Task::Home;
        let mut tight = out;
        let (to, z) = match self.flights[f].task {
            // After a pass: away, up again, and round.
            _ if out => (at + self.flights[f].off * 9.0, high + 0.5),
            Task::Home => {
                let d = self.haven(f);
                if d.is_none() && own {
                    // No deck is left. They stay up as long as they can.
                    let (g, _) = self.nearest_group(side, at).unwrap_or((0, 0.0));
                    (self.round(f, self.middle(g), 4.0), 1.0)
                } else if let Some(d) = d {
                    self.flights[f].deck = Some(d);
                    let p = self.deck_at(d).map_or(at, |p| p.0);
                    if p.to(at) < 2.0 {
                        (self.round(f, p, 1.6), 0.4)
                    } else {
                        (p, if p.to(at) < 12.0 { 0.4 } else { 2.0 })
                    }
                } else {
                    // Back over the edge of the map.
                    (self.home_of(f), 3.0)
                }
            }
            Task::Patrol => {
                let (g, _) = self.nearest_group(side, at).unwrap_or((0, 0.0));
                let n = f as f32;
                (
                    self.round(f, self.middle(g), 9.5 + n * 0.5),
                    r.air.patrol.min(2.8 + n * 0.1),
                )
            }
            Task::Place(p) => (self.round(f, p, 3.0), r.air.patrol),
            Task::Raid(raid, above) => match self.prey(f, raid) {
                Some(t) => {
                    tight = self.flights[t].body.at.to(at) < 6.0;
                    self.chase(f, t, above, r)
                }
                None => {
                    // It is over. The staff may have them again.
                    self.flights[f].task = Task::Patrol;
                    self.flights[f].held = false;
                    (at + self.flights[f].body.way, high)
                }
            },
            Task::Attack => self.inbound(f, r),
            Task::Escort => {
                let raid = self.flights[f].raid.unwrap_or(0);
                let near = self.closest(f, r.air.drawn);
                let lead = self.bombers(raid).next();
                match (near, lead) {
                    (Some(e), _) => {
                        let e = &self.flights[e];
                        tight = e.body.at.to(at) < 5.0;
                        (e.body.at, e.high + 0.5)
                    }
                    (None, Some(b)) => {
                        let b = &self.flights[b];
                        (b.body.at + b.body.way * 1.2, b.high + 1.0)
                    }
                    (None, None) => {
                        self.flights[f].task = Task::Home;
                        (self.home_of(f), 3.0)
                    }
                }
            }
        };
        let q = &mut self.flights[f];
        let climb = if out { r.air.zoom } else { r.air.climb };
        let up = (z - q.high).clamp(-r.air.dive, climb);
        q.high = (q.high + up).max(0.05);
        let pace = if up > 0.001 {
            r.air.up
        } else if up < -0.003 {
            r.air.down
        } else {
            1.0
        };
        let full = kind.speed
            * if kind.arm == Arm::Guns && q.task == Task::Escort {
                0.9
            } else {
                1.0
            };
        q.body.pace(full * pace, 0.0025);
        let want = (to - at).unit(q.body.way);
        let turn = if tight { r.air.tight } else { r.air.turn };
        q.body.steer(want, turn, 4.0);
        q.body.go();
        // Those that came from beyond the map leave the way they came.
        if !own && q.task == Task::Home && self.raid_far(f) {
            self.flights[f].stand = Stand::Gone;
        }
    }
    fn home_of(&self, f: usize) -> V {
        let raid = self.flights[f].raid.unwrap_or(0);
        self.rules.sent[self.raids[raid].row].from
    }
    fn raid_far(&self, f: usize) -> bool {
        let at = self.flights[f].body.at;
        self.nearest_group(1 - self.flights[f].side, at)
            .is_none_or(|(_, far)| far > 60.0)
    }
    /// A point ahead of it on a circle round a place, so that it goes on turning.
    fn round(&self, f: usize, p: V, wide: f32) -> V {
        let b = &self.flights[f].body;
        let out = (b.at - p).unit(b.way);
        // Half to the left and half to the right, or the picture would look like a merry-go-round.
        let way = if f.is_multiple_of(2) { 0.7 } else { -0.7 };
        p + out.turned(way) * wide
    }
    /// The nearest enemy fighters within reach.
    fn closest(&self, f: usize, reach: f32) -> Option<usize> {
        let q = &self.flights[f];
        let far = |e: usize| self.flights[e].body.at.to(q.body.at);
        let foes = (0..self.flights.len()).filter(|e| {
            let o = &self.flights[*e];
            o.side != q.side
                && o.stand == Stand::Air
                && self.rules.aircraft[o.craft].arm == Arm::Guns
                && far(*e) < reach
        });
        foes.min_by(|a, b| far(*a).total_cmp(&far(*b)))
    }
    /// What a squadron goes for in a raid: its bombers, or its fighters when there are none.
    fn prey(&self, f: usize, raid: usize) -> Option<usize> {
        if self.raids[raid].phase != Phase::Comes {
            return None;
        }
        let at = self.flights[f].body.at;
        let far = |e: &usize| self.flights[*e].body.at.to(at);
        let first = self.bombers(raid).min_by(|a, b| far(a).total_cmp(&far(b)));
        first.or_else(|| {
            self.raiders_of(raid)
                .min_by(|a, b| far(a).total_cmp(&far(b)))
        })
    }
    /// Flies to where the prey will be. From above, it climbs first and turns in when it is high enough or the prey is close
    /// to the ships.
    fn chase(&mut self, f: usize, t: usize, above: bool, r: &super::Rules) -> (V, f32) {
        let prey = self.flights[t].body;
        let deep = self.flights[t].high;
        let foe = 1 - self.flights[t].side;
        let q = &self.flights[f];
        let far = prey.at.to(q.body.at);
        // It aims where both arrive at the same time.
        let ahead = (far / q.body.speed.max(0.01) * 0.6).min(300.0);
        let to = prey.at + prey.way * (prey.speed * ahead);
        let high = q.high;
        if !above {
            return (to, deep + 0.05);
        }
        let near = self.nearest_group(foe, prey.at).map_or(0.0, |n| n.1);
        if high > deep + r.air.above + 0.4 || near < 17.0 {
            self.flights[f].dives = true;
        }
        if self.flights[f].dives {
            return (
                to,
                if far > r.air.reach + 0.2 {
                    deep + 0.8
                } else {
                    deep
                },
            );
        }
        // Between the raid and the ships, turning, until it is high enough.
        let (g, _) = self.nearest_group(foe, prey.at).unwrap_or((0, 0.0));
        let home = self.middle(g);
        let wait = home + (prey.at - home).unit(prey.way) * 12.0;
        let to = if wait.to(self.flights[f].body.at) < 3.0 {
            self.round(f, wait, 3.0)
        } else {
            wait
        };
        (to, deep + r.air.above + 0.8)
    }

    /// Whoever comes from above or from behind has the better of it.
    fn better(a: &Flight, b: &Flight) -> f32 {
        let g = 1.0 + 0.45 * (a.high - b.high).clamp(-1.5, 1.5);
        (g * (1.0 + 0.25 * a.body.way.dot(b.body.way))).max(0.3)
    }
    /// Whether the guns of a squadron bear on another.
    fn bears(&self, f: usize, t: usize) -> bool {
        let (q, p, a) = (&self.flights[f], &self.flights[t], &self.rules.air);
        let to = p.body.at - q.body.at;
        let far = to.len();
        p.side != q.side
            && p.stand == Stand::Air
            && far < a.reach * self.look(q.body.at).min(self.look(p.body.at))
            && (q.high - p.high).abs() < a.level
            && (far < 0.25 || to.dot(q.body.way) > 0.4 * far)
    }
    /// What a squadron fires at now. On their way to bombers they do not stop for the escort. It comes after them.
    fn target(&self, f: usize) -> Option<usize> {
        let q = &self.flights[f];
        match q.task {
            Task::Home => None,
            Task::Raid(raid, _) => self.prey(f, raid).filter(|t| self.bears(f, *t)),
            _ => {
                let far = |t: &usize| self.flights[*t].body.at.to(q.body.at);
                (0..self.flights.len())
                    .filter(|t| self.bears(f, *t))
                    .min_by(|a, b| far(a).total_cmp(&far(b)))
            }
        }
    }
    /// Fighters of the enemy that are free to trouble it.
    fn harried(&self, f: usize) -> bool {
        let q = &self.flights[f];
        self.flights.iter().any(|e| {
            e.side != q.side
                && e.stand == Stand::Air
                && e.task == Task::Escort
                && e.body.at.to(q.body.at) < self.rules.air.near
        })
    }
    /// Fighters attack in passes. Each lasts some seconds and uses up a part of the ammunition. Then they draw off, turn
    /// round and come again. Only so many can be at one formation at once.
    pub(super) fn fight(&mut self) {
        let r = self.rules.clone();
        let a = &r.air;
        for f in &mut self.flights {
            f.fires = false;
            f.fights = f.out > self.tick;
        }
        for f in 0..self.flights.len() {
            let q = &self.flights[f];
            if q.stand != Stand::Air
                || r.aircraft[q.craft].arm != Arm::Guns
                || q.out > self.tick
                || q.rounds <= 0.0
            {
                continue;
            }
            let t = match q.target.filter(|_| q.burst > 0.0) {
                Some(t) if self.flights[t].stand == Stand::Air => t,
                _ => {
                    let Some(t) = self.target(f) else { continue };
                    let others = self.flights.iter();
                    let busy = others
                        .filter(|o| o.burst > 0.0 && o.target == Some(t))
                        .count();
                    if busy >= a.room {
                        // No room yet. They sheer off and come round again.
                        self.draw_off(f, a.away / 3);
                        continue;
                    }
                    let p = &self.flights[t];
                    let first = q.row.is_some() && q.passed != p.raid;
                    let fresh = first && q.high - p.high > a.above;
                    let raid = p.raid;
                    let q = &mut self.flights[f];
                    q.passed = raid.or(q.passed);
                    q.fresh = fresh;
                    q.burst = a.burst;
                    q.target = Some(t);
                    t
                }
            };
            let (q, p) = (&self.flights[f], &self.flights[t]);
            let own = q.row.is_some();
            let bomber = r.aircraft[p.craft].arm != Arm::Guns;
            let g = Self::better(q, p);
            let k = if q.fresh {
                a.bounce
            } else if own && self.harried(f) {
                a.harried
            } else {
                1.0
            };
            let part = q.count * g * k / a.burst;
            let back = p.count / a.burst * if bomber { a.gunner } else { a.turned / g };
            let rate = if own || bomber { a.kill } else { a.escort };
            let q = &mut self.flights[f];
            q.fights = true;
            q.fires = true;
            q.burst -= 1.0;
            let done = q.burst <= 0.0;
            self.flights[t].shaken += part * a.shake;
            self.flights[t].fights = true;
            self.down(t, part * rate, f);
            if bomber {
                self.scare(t, part * a.nerve);
            }
            self.down(f, back, t);
            if done {
                self.draw_off(f, a.away);
                let q = &mut self.flights[f];
                q.rounds -= a.rounds;
                let (side, at, empty) = (q.side, q.body.at, own && q.rounds < 0.1);
                if empty && q.stand == Stand::Air {
                    self.tell(What::Empty, side, f, 0, at);
                }
            }
        }
    }
    fn draw_off(&mut self, f: usize, long: u32) {
        let until = self.tick + long;
        let q = &mut self.flights[f];
        let side = if f.is_multiple_of(2) { 0.8 } else { -0.8 };
        q.off = q.body.way.turned(side);
        q.out = until;
        q.burst = 0.0;
        q.target = None;
        q.fresh = false;
    }
    /// Bombers under attack let their load go into the sea and turn back, one after the other.
    fn scare(&mut self, t: usize, by: f32) {
        self.flights[t].fear += by;
        while self.flights[t].fear >= 1.0 && self.flights[t].stand == Stand::Air {
            let q = &mut self.flights[t];
            q.fear -= 1.0;
            q.count -= 1.0;
            if q.count < 0.35 {
                q.count = 0.0;
                q.stand = Stand::Gone;
            }
            let Some(n) = q.raid else { return };
            let (side, high, craft) = (q.side, q.high, q.craft);
            // To one side or the other, so that they do not fly inside one another.
            let k = self.raids[n].back;
            let hand = if k.is_multiple_of(2) { 1.0 } else { -1.0 };
            let way = q.body.way.turned(0.6 * hand);
            let at = q.body.at + way.right() * (hand * (0.5 + 0.3 * (k % 5) as f32));
            self.raids[n].back += 1;
            self.turn_back(n, craft, at, way, high);
            self.tell(What::Dropped, 1 - side, n, 0, at);
        }
    }
    /// Aircraft are lost, in parts. Each whole one that goes down is news.
    pub(super) fn down(&mut self, f: usize, by: f32, foe: usize) {
        let q = &mut self.flights[f];
        let was = q.count.ceil();
        q.count = (q.count - by).max(0.0);
        if q.count < 0.35 {
            q.count = 0.0;
        }
        let now = q.count.ceil();
        let (side, at) = (q.side, q.body.at);
        if q.count <= 0.0 {
            q.stand = Stand::Gone;
        }
        let lost = was - now;
        if let Some(n) = q.raid {
            self.raids[n].downed += lost as u32;
        }
        for _ in 0..lost as usize {
            self.tell(What::Downed, side, f, foe, at);
        }
        if let Some(w) = self.flights.get_mut(foe) {
            w.downed += lost;
        }
    }
}
