//! What each side knows of the other. A contact begins as a bearing. It gets a place, then a number and a height, then a name.
use super::body::{v, V};
use super::data::{Arm, Sort};
use super::raid::Craft;
use super::{Contact, Of, Phase, Sea, Stand, What};

impl Sea {
    fn contact(&self, side: usize, of: Of) -> Option<usize> {
        self.contacts
            .iter()
            .position(|c| c.side == side && c.of == of && !c.over)
    }
    fn meet(&mut self, side: usize, of: Of, at: V, way: V) -> usize {
        let wrong = v(self.rng.range(-1.0, 1.0), self.rng.range(-1.0, 1.0));
        self.contacts.push(Contact {
            side,
            of,
            level: 0,
            since: self.tick,
            seen: self.tick,
            at,
            way,
            wrong,
            over: false,
        });
        let i = self.contacts.len() - 1;
        self.tell(What::Contact, side, i, 0, at);
        i
    }
    fn raise(&mut self, c: usize, level: u32) {
        if self.contacts[c].level >= level {
            return;
        }
        self.contacts[c].level = level;
        if level == 3 {
            let (side, at) = (self.contacts[c].side, self.contacts[c].at);
            self.tell(What::Named, side, c, 0, at);
        }
    }
    /// The middle of a raid, how many are in it, and how high its bombers fly.
    pub fn raid_at(&self, n: usize) -> Option<(V, V, f32, f32)> {
        let of = self.flights.iter();
        let all = of.filter(|f| f.raid == Some(n) && f.stand == Stand::Air);
        let (mut at, mut way, mut count, mut high) = (V::default(), V::default(), 0.0, 9.0f32);
        for f in all {
            at = at + f.body.at * f.count;
            way = way + f.body.way * f.count;
            count += f.count;
            high = high.min(f.high);
        }
        (count > 0.0).then(|| (at * (1.0 / count), way.unit(v(1.0, 0.0)), count, high))
    }

    pub(super) fn know(&mut self) {
        let r = self.rules.clone();
        for n in 0..self.raids.len() {
            if r.sent[self.raids[n].row].sort != Sort::Raid {
                continue;
            }
            let side = 1 - self.raids[n].side;
            let known = self.contact(side, Of::Raid(n));
            if self.raids[n].phase != Phase::Comes {
                if let Some(c) = known {
                    self.raise(c, 3);
                    self.contacts[c].over =
                        self.raids[n].phase == Phase::Done || self.raids[n].phase == Phase::Attacks;
                }
                continue;
            }
            let Some((at, way, _, high)) = self.raid_at(n) else {
                continue;
            };
            let nearest = self.nearest_group(side, at);
            let far = nearest.map_or(f32::MAX, |g| g.1);
            let reach = if high > 1.0 {
                r.radar.high
            } else {
                r.radar.low
            };
            let look = self.flights.iter().any(|f| {
                f.side == side
                    && f.stand == Stand::Air
                    && f.body.at.to(at) < r.radar.look * self.look(f.body.at).min(self.look(at))
            });
            let c = match known {
                Some(c) => c,
                None if far < reach || look => self.meet(side, Of::Raid(n), at, way),
                None => continue,
            };
            let k = &mut self.contacts[c];
            (k.at, k.way) = (at, way);
            if far < reach * 1.15 || look {
                k.seen = self.tick;
            }
            let age = self.tick - k.since;
            let level = if far
                < r.radar.near * nearest.map_or(1.0, |(g, _)| self.look(self.middle(g)))
                || look
            {
                3
            } else if age > r.radar.sure {
                2
            } else {
                (age > r.radar.rough) as u32
            };
            self.raise(c, level);
        }
        for i in 0..self.raiders.len() {
            self.watch(i, &r);
        }
    }
    /// Submarines are reported before they are found, and boats are seen as far as the night allows.
    fn watch(&mut self, i: usize, r: &super::Rules) {
        let q = &self.raiders[i];
        let side = 1 - q.side;
        let (at, way, craft, done) = (q.body.at, q.body.way, q.craft, q.gone || q.away > 0);
        let known = self.contact(side, Of::Raider(i));
        if done {
            if let Some(c) = known {
                self.contacts[c].over = true;
            }
            return;
        }
        match craft {
            Craft::Submarine => {
                let c = known.unwrap_or_else(|| self.meet(side, Of::Raider(i), at, way));
                self.contacts[c].at = at;
                let near = self.escorts(side, at, r.submarine.reach);
                let found =
                    near * r.submarine.found + self.hunters(at, r.submarine.reach) * r.hunt.finds;
                if self.contacts[c].level < 2 && self.rng.unit() < found / 12.0 {
                    self.contacts[c].seen = self.tick;
                    self.raise(c, 3);
                }
            }
            Craft::Boat => {
                let sees = r.sees(self.tick) * 1.15;
                let near = self.ships.iter().enumerate().any(|(s, q)| {
                    q.side == side
                        && self.afloat(s)
                        && q.body.at.to(at) < sees * self.look(q.body.at)
                });
                if !near && known.is_none() {
                    return;
                }
                let c = known.unwrap_or_else(|| self.meet(side, Of::Raider(i), at, way));
                (self.contacts[c].at, self.contacts[c].way) = (at, way);
                self.contacts[c].seen = self.tick;
                let age = self.tick - self.contacts[c].since;
                self.raise(c, if age > 60 { 3 } else { 1 });
            }
            // Aircraft that attack are in plain sight, each by itself.
            _ => {}
        }
    }
    /// Where a side thinks something is, and how far off that may be, in km.
    pub fn guess(&self, c: usize) -> (V, f32) {
        let k = &self.contacts[c];
        match k.of {
            Of::Raider(i) if self.raiders[i].craft == Craft::Submarine => {
                // A report grows old: whoever lay there may be anywhere within a widening ring.
                let wide = if k.level > 1 {
                    0.0
                } else {
                    self.rules.submarine.wrong
                };
                let old = (self.tick - k.since) as f32 * 0.0004;
                (
                    k.at + k.wrong * (wide * 0.6),
                    if wide > 0.0 { wide + old.min(2.0) } else { 0.5 },
                )
            }
            _ => {
                let far = self.nearest_group(k.side, k.at).map_or(0.0, |g| g.1);
                let part = [1.0, 0.45, 0.0, 0.0][k.level as usize] * self.rules.radar.error;
                let off = far * part;
                (k.at + k.wrong * (off * 0.6), off)
            }
        }
    }
    /// Whether the player's side has learnt that a contact has only fighters in it.
    pub fn harmless(&self, c: usize) -> bool {
        let k = &self.contacts[c];
        let Of::Raid(n) = k.of else { return false };
        k.level == 3
            && !self
                .bombers(n)
                .any(|f| self.rules.aircraft[self.flights[f].craft].arm != Arm::Guns)
    }
}
