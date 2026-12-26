//! Ships and their groups. A group has a guide, a point that sails its course, and every ship keeps her place by it. The
//! screen is a ring of places round the middle, which can be pushed together towards one side.
use super::body::V;
use super::data::KNOT;
use super::{Fate, Sea, Stand, Task, What};

/// Km from a point of the course at which the next one counts.
const PASSED: f32 = 1.2;

impl Sea {
    /// Those of the planned way that lie nearer to the goal than the end of what the player drew.
    pub(super) fn homeward(&mut self, g: usize) {
        let goal = self.rules.goal;
        let q = &mut self.groups[g];
        let from = q.path.last().copied().unwrap_or(q.guide.at);
        let left = from.to(goal) - 4.0;
        let plan = &self.rules.groups[q.row].path;
        q.path
            .extend(plan.iter().copied().filter(|p| p.to(goal) < left));
        q.path.push(goal);
    }
    /// Where the formation has its middle.
    pub fn middle(&self, g: usize) -> V {
        let q = &self.groups[g];
        q.guide.at - q.front * self.rules.tactics.middle
    }
    /// The group whose ring a ship of this group stands in.
    pub(super) fn lead(&self, g: usize) -> usize {
        match self.rules.groups[self.groups[g].row].with {
            Some(o) if self.groups[g].joined => o,
            _ => g,
        }
    }

    /// Guides follow their courses, or a turn.
    pub(super) fn steer(&mut self) {
        let r = self.rules.clone();
        for g in 0..self.groups.len() {
            let row = &r.groups[self.groups[g].row];
            if self.groups[g].joined {
                let o = row.with.unwrap_or(g);
                let (guide, front) = (self.groups[o].guide, self.groups[o].front);
                (self.groups[g].guide, self.groups[g].front) = (guide, front);
                if self.tick >= row.leaves {
                    self.part(g);
                }
                continue;
            }
            let q = &mut self.groups[g];
            if q.through {
                continue;
            }
            if q.turn.is_some_and(|t| self.tick >= t.until) {
                q.turn = None;
            }
            let mut want = match q.turn {
                Some(t) => t.way,
                None => {
                    while q.next + 1 < q.path.len() && q.path[q.next].to(q.guide.at) < PASSED {
                        if self.passage.is_some() && q.marks > 0 {
                            q.path.remove(q.next);
                            q.marks -= 1;
                        } else {
                            q.next += 1;
                        }
                    }
                    let to = q.path.get(q.next).copied().unwrap_or(q.guide.at);
                    (to - q.guide.at).unit(q.guide.way)
                }
            };
            // The helmsman keeps off the land, whatever the course says.
            let at = q.guide.at;
            let clear =
                |w: V| r.wet(at + w * r.tactics.ahead) && r.wet(at + w * (r.tactics.ahead * 0.5));
            if !clear(want) {
                let ways = [0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.2, -2.2, 3.0];
                if let Some(w) = ways.iter().map(|a| want.turned(*a)).find(|w| clear(*w)) {
                    want = w;
                }
            }
            let most = if q.turn.is_some() || q.guide.way.dot(q.front) < 0.5 {
                r.tactics.swing
            } else {
                r.tactics.wheel
            };
            q.guide.steer(want, most, 8.0);
            q.guide.pace(row.speed, 0.000_02);
            q.guide.go();
            // Places turn with the course only in their own time. In a turn together they stay where they are.
            if q.turn.is_none() {
                let off = q.front.aside(q.guide.way);
                let by = (off * 0.02).clamp(-r.tactics.wheel * 0.7, r.tactics.wheel * 0.7);
                q.front = q.front.turned(by);
            }
        }
    }
    /// A group leaves the one it sailed with.
    fn part(&mut self, g: usize) {
        let o = self.lead(g);
        self.groups[g].joined = false;
        self.groups[g].screen.stale = true;
        self.groups[o].screen.stale = true;
        let (side, at) = (self.groups[g].side, self.groups[g].guide.at);
        self.tell(What::Parted, side, g, 0, at);
        for d in (0..self.decks.len())
            .filter(|d| self.withdrawn(*d))
            .collect::<Vec<_>>()
        {
            self.decks[d].queue.clear();
            for q in self.flights.iter_mut().filter(|q| q.deck == Some(d)) {
                match q.stand {
                    Stand::Queued => q.stand = Stand::Ready,
                    Stand::Air => q.task = Task::Home,
                    _ => {}
                }
            }
        }
    }

    /// Points the screen of a group to a side.
    pub(super) fn swing(&mut self, g: usize, way: V, tight: f32) {
        let s = &mut self.groups[g].screen;
        s.way = way;
        s.tight = tight;
        s.stale = true;
    }
    pub(super) fn stale(&mut self, g: usize) {
        let g = self.lead(g);
        self.groups[g].screen.stale = true;
    }
    /// Destroyers that stand in the ring of a group.
    pub(super) fn ring(&self, g: usize) -> Vec<usize> {
        let of = |i: &usize| {
            let s = &self.ships[*i];
            self.rules.classes[self.rules.ships[s.row].class].screen
                && s.fate == Fate::Sails
                && s.beside.is_none()
                && s.hunts.is_none()
                && self.lead(s.group) == g
        };
        (0..self.ships.len()).filter(of).collect()
    }
    /// Gives each of them a seat, so that nobody has to pass another.
    pub(super) fn seat(&mut self, g: usize, at_once: bool) {
        let all = self.ring(g);
        let n = all.len();
        let s = self.groups[g].screen;
        let even = std::f32::consts::TAU / n.max(1) as f32;
        let gap = even + (self.rules.tactics.close.min(even) - even) * s.tight;
        let seat = |i: usize| s.way.turned((i as f32 - (n as f32 - 1.0) * 0.5) * gap);
        let mut order: Vec<(f32, usize)> = all
            .iter()
            .map(|&i| (s.way.aside(self.ships[i].slot), i))
            .collect();
        order.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
        let middle = self.middle(g);
        for (k, (_, i)) in order.into_iter().enumerate() {
            self.ships[i].seat = seat(k);
            if at_once {
                self.ships[i].slot = seat(k);
                self.ships[i].body.at = middle + seat(k) * self.rules.tactics.ring;
            }
        }
        let s = &mut self.groups[g].screen;
        s.seats = n;
        s.stale = false;
    }

    /// The speed that is left in a hull.
    pub fn most(&self, i: usize) -> f32 {
        let s = &self.ships[i];
        let full = self.rules.classes[self.rules.ships[s.row].class].speed;
        full * (1.0 - s.flood * 0.95).max(0.12) * (1.0 - (s.fire - 0.4).max(0.0) * 0.5)
    }

    pub(super) fn sail(&mut self) {
        let r = self.rules.clone();
        let t = &r.tactics;
        if self.tick.is_multiple_of(20) {
            for g in 0..self.groups.len() {
                if self.groups[g].screen.stale || self.groups[g].screen.seats != self.ring(g).len()
                {
                    self.seat(g, false);
                }
            }
        }
        for i in 0..self.ships.len() {
            let s = &self.ships[i];
            if s.fate == Fate::Sunk || (self.passage.is_some() && s.fate == Fate::Through) {
                continue;
            }
            let row = &r.ships[s.row];
            let class = &r.classes[row.class];
            let q = &self.groups[s.group];
            let ring = class.screen && s.fate == Fate::Sails;
            let most = self.most(i);
            let helm = self
                .passage
                .as_ref()
                .and_then(|p| p.crew[i].helm)
                .filter(|h| h.until > self.tick);
            let (want, pace) = if let Some(h) = helm {
                (h.way, most)
            } else if let Some(o) = s.beside {
                // Round the ship that she looks after, close by.
                let to = self.ships[o].body.at + self.ships[o].body.way.right() * 0.45;
                let far = to - s.body.at;
                let speed = if self.ships[o].fate == Fate::Sunk {
                    0.0
                } else {
                    self.ships[o].body.speed
                } + (far.len() * 0.02).min(0.01);
                (far.unit(s.body.way), speed)
            } else if q.through && self.passage.is_some() {
                ((r.goal - s.body.at).unit(s.body.way), most)
            } else if let Some((c, _)) = s.hunts {
                // To where it is thought to be, and then round and round.
                let (to, _) = self.guess(c);
                let round = if self.contacts[c].level > 1 {
                    0.5
                } else {
                    r.hunt.round
                };
                let out = (s.body.at - to).unit(s.body.way).turned(0.7) * round;
                ((to + out - s.body.at).unit(s.body.way), class.speed * 0.8)
            } else if s.fate == Fate::Behind {
                let towed = self.ships.iter().any(|d| d.beside == Some(i));
                let floor = if towed { t.tow * KNOT } else { 0.0 };
                (self.alone(i), most.min(q.guide.speed).max(floor))
            } else {
                let g = self.lead(s.group);
                let q = &self.groups[g];
                let to = if ring {
                    // Seats move round the ring, so that nobody cuts through the convoy.
                    let off = s.slot.aside(s.seat);
                    let slot = s.slot.turned((off * 0.05).clamp(-t.shift, t.shift));
                    let to = q.guide.at - q.front * t.middle + slot * t.ring;
                    self.ships[i].slot = slot;
                    to
                } else {
                    q.guide.at + q.front * row.at.x + q.front.right() * row.at.y
                };
                let s = &self.ships[i];
                let off = to - s.body.at;
                let (on, out) = (off.dot(q.guide.way), off.dot(q.guide.way.right()));
                // Far from her place she sails for it. Near to it she keeps the common heading and edges over.
                let far = off.len();
                if far > 1.4 {
                    (
                        (q.guide.way * q.guide.speed * 60.0 + off).unit(q.guide.way),
                        class.speed,
                    )
                } else {
                    let edge = (out * if ring { 1.2 } else { 0.7 }).clamp(-0.6, 0.6);
                    let gain = (on * if ring { 0.8 } else { 0.35 }).clamp(-0.4, 0.6);
                    let way = (q.guide.way + q.guide.way.right() * edge).unit(q.guide.way);
                    (way, q.guide.speed * (1.0 + gain))
                }
            };
            let body = &mut self.ships[i].body;
            body.steer(want, class.turn, if class.screen { 5.0 } else { 9.0 });
            // A turn takes the way off a ship.
            let drag = 1.0 - 0.25 * (body.rate.abs() / class.turn).min(1.0);
            body.pace(pace.min(most) * drag, class.speed * 0.006);
            body.go();
        }
        if self.tick.is_multiple_of(10) {
            self.hunt_ends();
            self.drop_out();
        }
    }
    fn hunt_ends(&mut self) {
        for i in 0..self.ships.len() {
            let Some((c, until)) = self.ships[i].hunts else {
                continue;
            };
            if self.contacts[c].over || self.tick > until || !self.afloat(i) {
                self.ships[i].hunts = None;
                self.stale(self.ships[i].group);
            }
        }
    }
    /// Destroyers sent after a submarine that are close to a place.
    pub(super) fn hunters(&self, at: V, reach: f32) -> f32 {
        let near = |s: &&super::Ship| s.hunts.is_some() && s.body.at.to(at) < reach;
        self.ships.iter().filter(near).count() as f32
    }
    /// Where a ship by herself steers: to the next point of the planned way that is nearer to the goal than she is.
    fn alone(&self, i: usize) -> V {
        let s = &self.ships[i];
        let goal = self.rules.goal;
        let left = s.body.at.to(goal) - 3.0;
        let plan = if s.coast {
            &self.rules.shore
        } else {
            &self.rules.groups[self.lead(s.group)].path
        };
        let to = plan.iter().copied().find(|p| p.to(goal) < left);
        let way = (to.unwrap_or(goal) - s.body.at).unit(s.body.way);
        let clear = |w: &V| self.rules.wet(s.body.at + *w * 3.0);
        let ways = [0.0, 0.6, -0.6, 1.2, -1.2, 2.0, -2.0].map(|a| way.turned(a));
        ways.into_iter().find(clear).unwrap_or(way)
    }
    /// Who cannot keep up falls out, and who can again comes back when she has caught up.
    fn drop_out(&mut self) {
        for i in 0..self.ships.len() {
            let g = self.lead(self.ships[i].group);
            let pace = self.groups[g].guide.speed;
            let (fate, side, at) = (
                self.ships[i].fate,
                self.ships[i].side,
                self.ships[i].body.at,
            );
            let most = self.most(i);
            if fate == Fate::Sails && most < pace * self.rules.tactics.falls {
                self.ships[i].fate = Fate::Behind;
                // Only ships with cargo are worth a question. A warship looks after herself.
                if self.cargo(i) > 0.0
                    || (self.passage.is_some()
                        && !self.rules.classes[self.rules.ships[i].class].screen)
                {
                    self.ships[i].asks = self.tick + 420;
                }
                self.stale(g);
                self.tell(What::Behind, side, i, 0, at);
            } else if fate == Fate::Behind
                && !self.ships[i].coast
                && most > pace
                && at.to(self.middle(g)) < 6.0
            {
                self.ships[i].fate = Fate::Sails;
                self.ships[i].asks = 0;
                self.ships
                    .iter_mut()
                    .filter(|s| s.beside == Some(i))
                    .for_each(|s| s.beside = None);
                self.stale(g);
                self.tell(What::Rejoined, side, i, 0, at);
            }
        }
    }
    pub(super) fn nearest_escort(&self, i: usize) -> Option<usize> {
        let g = self.lead(self.ships[i].group);
        let at = self.ships[i].body.at;
        let far = |k: usize| self.ships[k].body.at.to(at);
        let ring = self.ring(g).into_iter().filter(|k| *k != i);
        ring.min_by(|a, b| far(*a).total_cmp(&far(*b)))
    }
    /// The nearest destroyer goes to a ship that fell out.
    pub(super) fn stand_by(&mut self, i: usize) -> Option<()> {
        if self.ships.iter().any(|s| s.beside == Some(i)) {
            return None;
        }
        let near = self.nearest_escort(i)?;
        self.ships[near].beside = Some(i);
        self.stale(self.ships[i].group);
        self.tell(
            What::Towed,
            self.ships[i].side,
            i,
            near,
            self.ships[i].body.at,
        );
        Some(())
    }

    /// Fire and water, once a minute.
    pub(super) fn mend(&mut self) {
        if !self.tick.is_multiple_of(60) {
            return;
        }
        let h = self.rules.harm.clone();
        for i in 0..self.ships.len() {
            if !self.afloat(i) || self.ships[i].flood + self.ships[i].fire <= 0.0 {
                continue;
            }
            let helped = self.ships.iter().any(|s| s.beside == Some(i));
            let twice = if helped { 2.0 } else { 1.0 };
            let s = &mut self.ships[i];
            let hour = 1.0 / 60.0;
            // With a destroyer's pumps and hands a crew can save more, and less while she steams on by herself.
            let limit = match (helped, s.coast) {
                (true, _) => h.saved,
                (_, true) => h.strained,
                _ => h.lost,
            };
            s.flood += hour
                * if s.flood > limit {
                    h.gains / twice
                } else {
                    -h.pumps * twice
                };
            s.fire += hour
                * if s.fire > 0.6 {
                    h.burns / twice
                } else {
                    -h.quench * twice
                };
            s.flood = s.flood.max(0.0);
            if s.fire > 0.9 {
                s.flood += hour * h.burns;
            }
            s.fire = s.fire.clamp(0.0, 1.0);
            // A ship by herself is found sooner or later.
            let (behind, at, side) = (s.fate == Fate::Behind, s.body.at, s.side);
            let risk = if helped {
                h.guarded
            } else if self.ships[i].coast {
                h.coast
            } else {
                h.alone
            };
            if behind && self.rng.unit() < risk * hour {
                let by = self.rng.range(0.4, 0.9);
                self.hurt(i, by, 0.3);
                self.tell(What::Torpedoed, side, i, 1, at);
            }
            if self.ships[i].flood >= 1.0 && self.afloat(i) {
                self.sink(i);
            }
        }
    }
    /// Harm to a ship: water and fire, as for one of strength 1.
    pub(super) fn hurt(&mut self, i: usize, flood: f32, fire: f32) {
        let k = 1.0 / self.rules.classes[self.rules.ships[self.ships[i].row].class].strength;
        let s = &mut self.ships[i];
        s.flood += flood * k;
        s.fire = (s.fire + fire * k).min(1.0);
        if self.ships[i].flood >= 1.0 {
            self.sink(i);
        }
    }
    fn sink(&mut self, i: usize) {
        let (side, at, g) = (
            self.ships[i].side,
            self.ships[i].body.at,
            self.ships[i].group,
        );
        self.ships[i].fate = Fate::Sunk;
        if let (Some(p), Some(m)) = (&mut self.passage, &self.rules.mission) {
            p.crew[i].water = self.rules.ships[i].survivors;
            p.crew[i].until = self.tick + m.rescue;
            self.ships[i].asks = 0;
        }
        self.ships[i].beside = None;
        self.ships
            .iter_mut()
            .filter(|s| s.beside == Some(i))
            .for_each(|s| s.beside = None);
        self.stale(g);
        self.tell(What::Sunk, side, i, 0, at);
    }
    /// The middle of the ships of a side that a point is nearest to, and how far that is.
    pub(super) fn nearest_group(&self, side: usize, at: V) -> Option<(usize, f32)> {
        let of = (0..self.groups.len()).filter(|g| {
            let q = &self.groups[*g];
            q.side == side && !q.joined && !q.through
        });
        of.map(|g| (g, self.middle(g).to(at)))
            .min_by(|a, b| a.1.total_cmp(&b.1))
    }
    /// How many points of flak reach a place, and how many ships of the screen are near it.
    pub(super) fn flak(&self, side: usize, at: V) -> f32 {
        let mut sum = 0.0;
        for (i, s) in self.ships.iter().enumerate() {
            let class = &self.rules.classes[self.rules.ships[s.row].class];
            if s.side == side && self.afloat(i) && s.body.at.to(at) < class.reach {
                sum += class.flak * self.look(s.body.at);
            }
        }
        sum
    }
    pub(super) fn escorts(&self, side: usize, at: V, reach: f32) -> f32 {
        let near = |s: &&super::Ship| {
            let class = &self.rules.classes[self.rules.ships[s.row].class];
            s.side == side
                && class.screen
                && matches!(s.fate, Fate::Sails | Fate::Behind)
                && s.body.at.to(at) < reach
        };
        self.ships.iter().filter(near).count() as f32
    }
}
