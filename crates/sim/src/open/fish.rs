//! Torpedoes. Each runs straight on until it meets a hull or has no more power. Nobody rolls for a hit.
use super::body::V;
use super::{Fate, Sea, What};

/// Parts of a second in which a torpedo is looked at, because it runs 20 m in one.
const PARTS: usize = 3;

impl Sea {
    /// Whether a point is inside the hull of a ship, as large as the rules draw it.
    pub fn within(&self, s: usize, at: V) -> bool {
        let class = &self.rules.classes[self.rules.ships[self.ships[s].row].class];
        let k = 0.5 * self.rules.tactics.hull;
        let b = &self.ships[s].body;
        let off = at - b.at;
        off.dot(b.way).abs() < class.length * k && b.way.cross(off).abs() < class.beam * k
    }
    pub(super) fn run(&mut self) {
        let sees = self.rules.sees(self.tick) * self.rules.sight.track;
        for i in 0..self.fish.len() {
            if self.fish[i].left <= 0.0 {
                continue;
            }
            let foe = 1 - self.fish[i].side;
            let step = self.fish[i].body.speed / PARTS as f32;
            let way = self.fish[i].body.way;
            'parts: for _ in 0..PARTS {
                let at = self.fish[i].body.at + way * step;
                self.fish[i].body.at = at;
                for s in 0..self.ships.len() {
                    if self.ships[s].side != foe || !self.afloat(s) || !self.within(s, at) {
                        continue;
                    }
                    self.fish[i].left = 0.0;
                    self.fish[i].seen = true;
                    self.raids[self.fish[i].raid].hits += 1;
                    let harm = self.rules.torpedo.harm;
                    let by = self.rng.range(harm[0], harm[1]);
                    let fire = self.rng.unit() * self.rules.torpedo.fire;
                    self.tell(What::Torpedoed, foe, s, 0, at);
                    self.hurt(s, by, fire);
                    break 'parts;
                }
            }
            let f = &mut self.fish[i];
            if f.left <= 0.0 {
                continue;
            }
            f.left -= f.body.speed;
            if !f.seen && self.tick.is_multiple_of(5) {
                let at = self.fish[i].body.at;
                let near = |s: &super::Ship| {
                    s.side == foe
                        && s.fate != Fate::Sunk
                        && s.body.at.to(at) < sees * self.look(s.body.at)
                };
                if self.ships.iter().any(near) {
                    let f = &mut self.fish[i];
                    f.seen = true;
                    f.since = self.tick;
                    // One report for all that are seen together.
                    let last = self
                        .events
                        .iter()
                        .rev()
                        .take_while(|e| e.tick + 40 > self.tick);
                    if !last.into_iter().any(|e| e.what == What::Torpedoes) {
                        self.tell(What::Torpedoes, foe, i, 0, at);
                    }
                }
            }
        }
        if self.tick.is_multiple_of(60) {
            self.fish.retain(|f| f.left > 0.0);
        }
    }
    /// Torpedoes that are seen and near a group: where most of them run, along the axis that is nearer to its heading.
    pub fn tracks(&self, side: usize, g: usize) -> Option<(V, u32)> {
        let middle = self.middle(g);
        let mut sum = V::default();
        let mut first = u32::MAX;
        let mut close = f32::MAX;
        // The nearest one says which way, and those that run much the same way help to say it well.
        for f in self.live(side) {
            let far = f.body.at.to(middle);
            if far < 6.5 && (middle - f.body.at).dot(f.body.way) > -2.2 {
                first = first.min(f.since);
                if far < close {
                    close = far;
                    sum = f.body.way;
                }
            }
        }
        let lead = sum;
        for f in self.live(side) {
            if f.body.at.to(middle) < 6.5 && f.body.way.dot(lead) > 0.8 {
                sum = sum + f.body.way;
            }
        }
        if first == u32::MAX {
            return None;
        }
        let way = sum.unit(lead);
        let along = way.dot(self.groups[g].guide.way) >= 0.0;
        Some((if along { way } else { way * -1.0 }, first))
    }
    /// Torpedoes of the enemy that this side has seen and that still run.
    pub fn live(&self, side: usize) -> impl Iterator<Item = &super::Fish> {
        self.fish
            .iter()
            .filter(move |f| f.side != side && f.seen && f.left > 0.0)
    }
}
