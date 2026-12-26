//! What is done when nobody gives an order. The staff do it all, later than somebody who watches, and without any art.
use super::body::V;
use super::data::Arm;
use super::raid::Craft;
use super::{Of, Phase, Sea, Stand, Task, What};

impl Sea {
    pub(super) fn staff(&mut self) {
        for side in 0..2 {
            let help = self.help[side];
            for g in 0..self.groups.len() {
                let q = &self.groups[g];
                if q.side != side || q.joined || q.through {
                    continue;
                }
                self.after(side, g);
                if help.turns {
                    self.comb(side, g);
                }
                if help.screen {
                    self.guard(side, g);
                }
            }
            if help.air && self.passage.is_none() {
                self.direct(side);
            }
            if help.screen {
                self.stragglers(side);
            }
        }
    }
    /// A turn is over when the water is clear again. Nobody has to think of it.
    fn after(&mut self, side: usize, g: usize) {
        let Some(t) = self.groups[g].turn else {
            return;
        };
        let clear = self.rules.tactics.clear;
        if self.tracks(side, g).is_some() {
            let until = t.until.max(self.tick + clear);
            self.groups[g].turn = Some(super::Turn { until, ..t });
        } else if !t.own && t.until > self.tick + clear {
            self.groups[g].turn = Some(super::Turn {
                until: self.tick + clear,
                ..t
            });
        }
    }
    fn comb(&mut self, side: usize, g: usize) {
        if self.groups[g].turn.is_some_and(|t| t.own) {
            return;
        }
        let Some((way, since)) = self.tracks(side, g) else {
            return;
        };
        if self.tick < since + self.rules.staff.turns {
            return;
        }
        if self.groups[g].turn.is_none() {
            let at = self.groups[g].guide.at;
            self.tell(What::Turned, side, g, 0, at);
        }
        self.turn(g, way, false);
    }
    /// Where a group is threatened from by something that the screen can stop: torpedo aircraft, boats and submarines.
    pub fn threat(&self, side: usize, g: usize) -> Option<(V, u32)> {
        let middle = self.middle(g);
        let mut best: Option<(f32, V, u32)> = None;
        for c in self.contacts.iter().filter(|c| c.side == side && !c.over) {
            let low = match c.of {
                Of::Raid(n) => {
                    c.level >= 2 && self.raid_at(n).is_some_and(|(_, _, _, high)| high < 1.0)
                }
                Of::Raider(i) => c.level >= 1 || self.raiders[i].craft == Craft::Submarine,
                Of::Group(_) => false,
            };
            let far = c.at.to(middle);
            if low && far < 45.0 && best.is_none_or(|b| far < b.0) {
                best = Some((far, c.at, c.since));
            }
        }
        best.map(|(_, at, since)| ((at - middle).unit(self.groups[g].front), since))
    }
    fn guard(&mut self, side: usize, g: usize) {
        let s = self.groups[g].screen;
        if s.held > self.tick {
            return;
        }
        match self.threat(side, g) {
            Some((way, since)) if self.tick >= since + self.rules.staff.screen => {
                if s.tight < 0.3 || s.way.dot(way) < 0.9 {
                    self.swing(g, way, 0.45);
                }
            }
            Some(_) => {}
            None if s.tight > 0.0 && self.live(side).next().is_none() => {
                let front = self.groups[g].front;
                self.swing(g, front, 0.0);
            }
            None => {}
        }
    }
    /// After some minutes without an answer a destroyer goes to whoever fell out, while there are enough of them.
    fn stragglers(&mut self, side: usize) {
        for i in 0..self.ships.len() {
            let s = &self.ships[i];
            if s.side != side || s.asks == 0 || self.tick < s.asks {
                continue;
            }
            let g = self.lead(s.group);
            self.ships[i].asks = 0;
            if self.groups[g].screen.seats > 6 {
                self.stand_by(i);
            }
        }
    }
    /// Keeps two squadrons up, sends them straight at whatever is nearest, the others after them, and brings them home in time.
    fn direct(&mut self, side: usize) {
        let rule = self.rules.staff.clone();
        let near = |r: usize| {
            let at = self.raid_at(r).map_or(V::default(), |x| x.0);
            self.nearest_group(side, at).map_or(f32::MAX, |g| g.1)
        };
        // They wait a while, so that the player has the first word. The patrol goes first, and later everybody else.
        let known = |wait: u32| {
            self.contacts
                .iter()
                .filter(|c| c.side == side && !c.over && self.tick >= c.since + wait)
                .filter_map(|c| match c.of {
                    Of::Raid(n) if self.raids[n].phase == Phase::Comes => Some((near(n), n)),
                    _ => None,
                })
                .min_by(|a, b| a.0.total_cmp(&b.0))
                .map(|x| x.1)
        };
        let raid = known(rule.air);
        let all = known(rule.scramble).is_some();
        let own = |f: &super::Flight| {
            f.side == side && f.row.is_some() && self.rules.aircraft[f.craft].arm == Arm::Guns
        };
        let list: Vec<usize> = (0..self.flights.len())
            .filter(|f| own(&self.flights[*f]))
            .collect();
        let up = |f: &&usize| {
            let q = &self.flights[**f];
            matches!(q.stand, Stand::Air | Stand::Queued) && q.task != Task::Home
        };
        let mut flying = list.iter().filter(up).count();
        // A deck that is about to leave takes its aircraft along.
        let want = if all { list.len() } else { rule.patrol };
        for f in list {
            let q = &self.flights[f];
            if q.held || q.deck.is_some_and(|d| self.withdrawn(d)) {
                continue;
            }
            match q.stand {
                Stand::Ready if flying < want && q.deck.is_some_and(|d| self.open(d)) => {
                    flying += 1;
                    self.flights[f].stand = Stand::Queued;
                    self.flights[f].task = Task::Patrol;
                    if let Some(d) = self.flights[f].deck {
                        self.decks[d].queue.push_back(f);
                    }
                }
                Stand::Air if q.task != Task::Home => {
                    let task = match raid {
                        Some(n) => Task::Raid(n, false),
                        None => Task::Patrol,
                    };
                    let tired = q.fuel < 28.0 || q.rounds < 0.45;
                    self.flights[f].task = if raid.is_none() && tired {
                        Task::Home
                    } else {
                        task
                    };
                }
                _ => {}
            }
        }
    }
}
