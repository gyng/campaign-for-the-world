//! All that a player can do on the open sea. Orders are whole numbers, so that a save is short and the same everywhere.
use super::body::{v, V};
use super::{Craft, Fate, Of, Sea, Stand, Task, Turn, What};

/// Places are in steps of 10 m, and headings are thousandths.
const STEP: f32 = 0.01;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Order {
    /// Begins a new course for a group. `Mark` adds its points.
    Course(usize),
    Mark(usize, V),
    /// All ships of a group turn at once to a heading.
    Turn(usize, V),
    /// Back to the course.
    Resume(usize),
    /// The screen swings to this side, from 0 all round to 1 close together.
    Screen(usize, V, f32),
    /// A squadron against what a contact is about, and whether to climb above it first.
    Raid(usize, usize, bool),
    Place(usize, V),
    Land(usize),
    /// A squadron starts and waits over the ships.
    Start(usize),
    /// Back to the staff.
    Free(usize),
    /// A destroyer stands by a ship and tows her, or she goes on by herself close under the coast.
    Tow(usize),
    Coast(usize),
    /// What the staff do: 1 turns, 2 the screen, 4 the aircraft.
    Staff(u32),
    /// The nearest destroyer of the screen looks for the submarine of a contact.
    Hunt(usize),
    /// A star shell over the torpedo boats of a contact.
    Star(usize),
    /// A destroyer of a group lays smoke on this side.
    Smoke(usize, V),
    Retire(usize),
    Direct(usize),
    Signal(usize),
    Helm(usize, usize),
    Rescue(usize),
}

impl Order {
    pub fn read(op: i32, who: i32, a: i32, b: i32, c: i32) -> Option<Order> {
        let i = usize::try_from(who).ok()?;
        let at = v(a as f32 * STEP, b as f32 * STEP);
        let way = v(a as f32, b as f32);
        let way = (way.len() > 0.5).then(|| way.unit(v(1.0, 0.0)));
        Some(match op {
            0 => Order::Course(i),
            1 => Order::Mark(i, at),
            2 => Order::Turn(i, way?),
            3 => Order::Resume(i),
            4 => Order::Screen(i, way?, (c as f32 * 0.01).clamp(0.0, 1.0)),
            5 => Order::Raid(i, usize::try_from(a).ok()?, b > 0),
            6 => Order::Place(i, at),
            7 => Order::Land(i),
            8 => Order::Start(i),
            9 => Order::Free(i),
            10 => Order::Tow(i),
            11 => Order::Coast(i),
            13 => Order::Staff(who as u32),
            14 => Order::Hunt(i),
            15 => Order::Star(i),
            16 => Order::Smoke(i, way?),
            17 => Order::Retire(i),
            18 => Order::Direct(i),
            19 => Order::Signal(i),
            20 => Order::Helm(i, usize::try_from(a).ok()?),
            21 => Order::Rescue(i),
            _ => return None,
        })
    }
}

impl Sea {
    /// Gives an order. False when it makes no sense now, and then nothing changes.
    pub fn order(&mut self, side: usize, o: Order) -> bool {
        self.heed(side, o).is_some()
    }
    fn own_group(&self, side: usize, g: usize) -> Option<usize> {
        let q = self.groups.get(g)?;
        (q.side == side && !q.through && !q.joined).then_some(g)
    }
    fn own_flight(&self, side: usize, f: usize) -> Option<usize> {
        if self.passage.is_some() {
            return None;
        }
        let q = self.flights.get(f)?;
        let here = q.stand != Stand::Gone && !q.deck.is_some_and(|d| self.withdrawn(d));
        (q.side == side && q.row.is_some() && here).then_some(f)
    }
    fn own_ship(&self, side: usize, i: usize) -> Option<usize> {
        let s = self.ships.get(i)?;
        (s.side == side && s.fate == Fate::Behind).then_some(i)
    }
    /// Sends a squadron that is ready to the deck, or says that it is in the air.
    fn rouse(&mut self, f: usize) {
        if self.flights[f].stand == Stand::Ready {
            self.flights[f].stand = Stand::Queued;
            if let Some(d) = self.flights[f].deck {
                self.decks[d].queue.push_back(f);
            }
        }
        self.flights[f].held = true;
    }
    fn heed(&mut self, side: usize, o: Order) -> Option<()> {
        if self.over {
            return None;
        }
        match o {
            Order::Retire(g) | Order::Direct(g) | Order::Signal(g) => {
                self.own_group(side, g)?;
                self.route(g, o)?;
            }
            Order::Helm(i, k) => {
                let s = self.ships.get(i)?;
                let f = self.fish.get(k)?;
                if s.side != side
                    || !self.afloat(i)
                    || !f.seen
                    || f.side == side
                    || f.left <= 0.0
                    || s.body.at.to(f.body.at) > 6.5
                {
                    return None;
                }
                let way = f.body.way;
                let way = if way.dot(s.body.way) < 0.0 {
                    way * -1.0
                } else {
                    way
                };
                self.passage.as_mut()?.crew[i].helm = Some(super::Turn {
                    way,
                    until: self.tick + self.rules.tactics.hold,
                    own: true,
                });
            }
            Order::Rescue(i) => {
                if self.ships.get(i)?.side != side || self.passage.as_ref()?.crew[i].water == 0 {
                    return None;
                }
                let d = self.nearest_escort(i)?;
                self.ships[d].beside = Some(i);
                self.stale(self.ships[d].group);
                self.tell(What::Rescue, side, i, d, self.ships[i].body.at);
            }

            Order::Course(g) => {
                let g = self.own_group(side, g)?;
                let q = &mut self.groups[g];
                if self.passage.is_some() {
                    q.path.drain(q.next..q.next + q.marks);
                    q.marks = 0;
                    q.turn = None;
                    return Some(());
                }
                q.path.clear();
                [q.next, q.marks] = [0, 0];
                q.turn = None;
                self.homeward(g);
            }
            Order::Mark(g, at) => {
                let g = self.own_group(side, g)?;
                let q = &mut self.groups[g];
                if q.marks > 200 || !self.rules.wet(at) {
                    return None;
                }
                if self.passage.is_some() {
                    q.path.insert(q.next + q.marks, at);
                    q.marks += 1;
                    return Some(());
                }
                q.path.truncate(q.marks);
                q.path.push(at);
                q.marks += 1;
                self.homeward(g);
            }
            Order::Turn(g, way) => {
                let g = self.own_group(side, g)?;
                self.turn(g, way, true);
            }
            Order::Resume(g) => {
                let g = self.own_group(side, g)?;
                self.groups[g].turn.take()?;
            }
            Order::Screen(g, way, tight) => {
                let g = self.own_group(side, g)?;
                self.swing(g, way, tight);
                self.groups[g].screen.held = self.tick + 1500;
            }
            Order::Raid(f, c, above) => {
                let f = self.own_flight(side, f)?;
                let c = self.contacts.get(c).filter(|c| c.side == side && !c.over)?;
                let Of::Raid(r) = c.of else {
                    return None;
                };
                self.rouse(f);
                self.flights[f].task = Task::Raid(r, above);
                self.flights[f].dives = false;
            }
            Order::Place(f, at) => {
                let f = self.own_flight(side, f)?;
                self.rouse(f);
                self.flights[f].task = Task::Place(at);
            }
            Order::Land(f) => {
                let f = self.own_flight(side, f)?;
                if self.flights[f].stand == Stand::Queued {
                    self.flights[f].stand = Stand::Ready;
                    self.decks
                        .iter_mut()
                        .for_each(|d| d.queue.retain(|q| *q != f));
                }
                self.flights[f].held = true;
                self.flights[f].task = Task::Home;
            }
            Order::Start(f) => {
                let f = self.own_flight(side, f)?;
                if self.flights[f].stand != Stand::Ready {
                    return None;
                }
                self.rouse(f);
                self.flights[f].task = Task::Patrol;
            }
            Order::Free(f) => {
                let f = self.own_flight(side, f)?;
                self.flights[f].held = false;
            }
            Order::Tow(i) => {
                let i = self.own_ship(side, i)?;
                self.ships[i].asks = 0;
                self.stand_by(i)?;
            }
            Order::Coast(i) => {
                let i = self.own_ship(side, i)?;
                if self.ships[i].coast {
                    return None;
                }
                self.ships[i].asks = 0;
                self.ships[i].coast = true;
                let was = self.ships.iter_mut().filter(|s| s.beside == Some(i));
                was.for_each(|s| s.beside = None);
                self.stale(self.ships[i].group);
                self.tell(What::Left, side, i, 0, self.ships[i].body.at);
            }
            Order::Hunt(c) => {
                let k = self.contacts.get(c).filter(|k| k.side == side && !k.over)?;
                let Of::Raider(q) = k.of else { return None };
                let sent = self.ships.iter().any(|s| s.hunts.is_some_and(|h| h.0 == c));
                if self.raiders[q].craft != Craft::Submarine || sent {
                    return None;
                }
                let at = self.guess(c).0;
                let g = self.nearest_group(side, at)?.0;
                let ring = self.ring(g);
                let far = |k: &usize| self.ships[*k].body.at.to(at);
                let near = ring.into_iter().min_by(|a, b| far(a).total_cmp(&far(b)))?;
                self.ships[near].hunts = Some((c, self.tick + self.rules.hunt.lasts));
                self.stale(g);
                self.tell(What::Hunts, side, near, c, self.ships[near].body.at);
            }
            Order::Star(c) => {
                let k = self.contacts.get(c).filter(|k| k.side == side && !k.over)?;
                let Of::Raider(q) = k.of else { return None };
                let burns = self.star.is_some_and(|s| s.1 > self.tick);
                if self.raiders[q].craft != Craft::Boat || burns || self.shells[side] == 0 {
                    return None;
                }
                let at = k.at + k.way * 0.6;
                self.shells[side] -= 1;
                self.star = Some((at, self.tick + self.rules.star.lasts));
                self.tell(What::Star, side, c, 0, at);
            }
            Order::Smoke(g, way) => {
                let g = self.own_group(side, g)?;
                let r = self.rules.clone();
                let burns = self.smoke.iter().any(|s| s.2 > self.tick);
                if self.pots[side] == 0 || burns {
                    return None;
                }
                // Between the ships and that side, and a little ahead, because they sail on and it does not.
                let on = self.groups[g].guide.way * self.groups[g].guide.speed;
                let at = self.middle(g)
                    + way * (r.tactics.ring * 0.8)
                    + on * (r.smoke.lasts as f32 * 0.4);
                let half = way.right() * (r.smoke.long * 0.5);
                let far = |k: &usize| self.ships[*k].body.at.to(at);
                let near = self
                    .ring(g)
                    .into_iter()
                    .min_by(|a, b| far(a).total_cmp(&far(b)))?;
                self.pots[side] -= 1;
                self.smoke
                    .push((at - half, at + half, self.tick + r.smoke.lasts));
                self.tell(What::Smoke, side, near, 0, at);
            }
            Order::Staff(bits) => {
                self.help[side] = super::Help {
                    turns: bits & 1 > 0,
                    screen: bits & 2 > 0,
                    air: bits & 4 > 0,
                };
            }
        }
        Some(())
    }
    /// All ships at once onto a heading.
    pub(super) fn turn(&mut self, g: usize, way: V, own: bool) {
        self.groups[g].turn = Some(Turn {
            way,
            until: self.tick + self.rules.tactics.hold,
            own,
        });
    }
}
