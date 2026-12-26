//! Reconnaissance, shore cover and recovery.
use super::data::Sort;
use super::{Digest, Fate, Order, Phase, Sea, Stand, Task, Turn, What, V};

#[derive(Clone, Default)]
pub struct Crew {
    pub helm: Option<Turn>,
    pub until: u32,
    pub water: u32,
    pub aboard: u32,
}
#[derive(Default)]
pub struct Passage {
    pub retired: bool,
    pub direct: bool,
    pub checked: bool,
    pub launch: u32,
    pub fix: V,
    search: [f32; 3],
    pub found: u32,
    rain_since: u32,
    pub lost: bool,
    pub(super) last: V,
    pub crew: Vec<Crew>,
}
impl Passage {
    pub(super) fn new(n: usize, seed: u32) -> Self {
        let mut rng = super::Rng::new(!seed);
        Self {
            search: [rng.unit(), rng.unit(), rng.unit()],
            crew: vec![Crew::default(); n],
            ..Self::default()
        }
    }
    pub(super) fn digest(&self, d: &mut Digest) {
        for b in [self.retired, self.direct, self.checked] {
            d.int(b as u32);
        }
        for x in self.search {
            d.num(x);
        }
        d.int(self.launch);
        d.at(self.fix);
        d.int(self.found);
        d.int(self.rain_since);
        d.int(self.lost as u32);
        d.at(self.last);
        for c in &self.crew {
            d.int(c.until);
            d.int(c.water);
            d.int(c.aboard);
            d.int(c.helm.map_or(0, |t| t.until));
            d.at(c.helm.map_or(V::default(), |t| t.way));
        }
    }
}
impl Sea {
    pub(super) fn route(&mut self, g: usize, o: Order) -> Option<()> {
        let m = self.rules.mission.as_ref()?;
        if g != m.group {
            return None;
        }
        let at = self.middle(g);
        let q = &mut self.groups[g];
        let side = q.side;
        let p = self.passage.as_mut()?;
        match o {
            Order::Retire(_) if q.next < m.turn && !p.direct => {
                q.path.drain(q.next..q.next + q.marks);
                q.marks = 0;
                q.next = m.turn;
                p.retired = true;
            }
            Order::Direct(_)
                if self.tick >= m.report && !p.direct && !p.checked && self.tick < m.dawn =>
            {
                p.direct = true;
                q.path = m.direct.clone();
                q.path.push(self.rules.goal);
                q.next = 0;
                q.marks = 0;
            }
            Order::Signal(_) if p.launch == 0 => {
                p.launch = self.tick + m.delay;
                p.fix = at;

                self.tell(What::Signal, side, g, 0, at);
            }
            _ => return None,
        }
        Some(())
    }
    pub(super) fn watch_passage(&mut self) {
        let r = self.rules.clone();
        let m = r.mission.as_ref().unwrap();
        let g = m.group;
        let side = self.groups[g].side;
        let at = self.middle(g);
        let now = self.tick;
        if now == m.report {
            self.tell(What::Landing, side, g, 0, m.inspect);
        }
        if !self.passage.as_ref().unwrap().checked
            && at.to(m.inspect) < m.radius
            && self.ships.iter().any(|s| {
                s.group == g && s.fate == Fate::Sails && s.body.at.to(m.inspect) < m.radius
            })
        {
            self.passage.as_mut().unwrap().checked = true;
            self.tell(What::Checked, side, g, 0, m.inspect);
        }
        let rain = &r.rain;
        let range = r.sight.day * (1.0 - (self.weather.cloud - rain.clear).max(0.0));
        let mut capitals = self
            .ships
            .iter()
            .enumerate()
            .filter(|(i, s)| {
                s.group == g && self.afloat(*i) && !r.classes[r.ships[s.row].class].screen
            })
            .peekable();
        let afloat = capitals.peek().is_some();
        let wet = afloat && capitals.all(|(_, s)| self.raining(s.body.at));
        let p = self.passage.as_mut().unwrap();
        let tracking = r.start * 60 + now < rain.leave * 3600 || p.found != 0;
        let entered = wet && p.rain_since == 0;
        if entered {
            p.rain_since = now;
        }
        if !wet {
            p.rain_since = 0;
        }
        let mut news = entered.then_some(What::Rain);
        if afloat && tracking {
            if !p.lost && wet && now - p.rain_since >= rain.lose {
                p.lost = true;
                news = Some(What::LostSight);
            } else if !wet && (!p.lost || at.to(p.last) < range) {
                if p.lost {
                    news = Some(What::Shadow);
                }
                p.last = at;
                p.lost = false;
            }
        }
        if let Some(what) = news {
            self.tell(what, side, g, 0, at);
        }
        // A missed sweep delays the whole strike. A second miss cancels it.
        let p = self.passage.as_ref().unwrap();
        if (p.found == 0 || p.lost) && (now == m.search || now == m.search + m.retry) && afloat {
            let odds = m.chance
                - if p.retired { m.early } else { 0.0 }
                - if p.direct { m.bypass } else { 0.0 };
            let heard = p.launch != 0 && p.search[2] < m.hear && p.fix.to(at) < m.reach;
            // The roll is the distance of the sweep across its search strip.
            let (miss, chance) = if now == m.search {
                (p.search[0], odds)
            } else {
                (p.search[1], odds * m.second)
            };
            let sees = if wet { rain.near.min(range) } else { range };
            if (heard && !wet) || miss * r.sight.day < chance * sees {
                let p = self.passage.as_mut().unwrap();
                p.found = now;
                p.lost = false;
                p.last = at;
                if wet {
                    p.rain_since = now;
                }
                self.tell(What::Shadow, side, g, 0, at);
            } else if now == m.search {
                for a in &mut self.raids {
                    if r.sent[a.row].sort == Sort::Raid {
                        if let Phase::Waits(t) = &mut a.phase {
                            *t += m.retry;
                        }
                    }
                }
            }
        }
        let p = self.passage.as_ref().unwrap();
        if p.launch == now {
            for (i, f) in self.flights.iter_mut().enumerate() {
                if f.side == side && f.stand == Stand::Ready {
                    if let Some(d) = f.deck {
                        f.task = Task::Place(p.fix);
                        f.stand = Stand::Queued;
                        f.held = true;
                        self.decks[d].queue.push_back(i);
                    }
                }
            }
        }
        if now.is_multiple_of(5) && p.launch != 0 && now > p.launch {
            for i in 0..r.squadrons.len() {
                let f = &self.flights[i];
                if f.stand != Stand::Air || f.task == Task::Home || f.side != side {
                    continue;
                }
                if matches!(f.task, Task::Place(_)) && f.body.at.to(p.fix) > r.air.drawn {
                    continue;
                }
                let near = self
                    .flights
                    .iter()
                    .filter(|b| b.side != side && b.task == Task::Attack && b.stand == Stand::Air)
                    .filter(|b| {
                        b.body.at.to(p.fix)
                            < m.reach * self.look(b.body.at).min(self.look(f.body.at))
                    })
                    .min_by(|a, b| a.body.at.to(f.body.at).total_cmp(&b.body.at.to(f.body.at)));
                self.flights[i].task = near
                    .and_then(|b| b.raid)
                    .map_or(Task::Place(p.fix), |n| Task::Raid(n, false));
            }
        }
    }
    /// Capital ships, escorts, men home and rescued passengers home.
    pub fn home(&self, side: usize) -> [u32; 4] {
        let mut out = [0; 4];
        for (i, s) in self.ships.iter().enumerate() {
            if s.side == side && s.fate == Fate::Through {
                let row = &self.rules.ships[s.row];
                let aboard = self.passage.as_ref().map_or(0, |p| p.crew[i].aboard);
                out[self.rules.classes[row.class].screen as usize] += 1;
                out[2] += row.crew + aboard;
                out[3] += aboard;
            }
        }
        out
    }
    pub(super) fn arrivals(&mut self) {
        let r = self.rules.clone();
        let m = r.mission.as_ref().unwrap();
        for i in 0..self.ships.len() {
            let at = self.ships[i].body.at;
            if self.afloat(i) && at.to(r.goal) < r.within {
                self.ships[i].fate = Fate::Through;
                self.ships[i].body.speed = 0.0;
                self.ships[i].beside = None;
                for d in &mut self.ships {
                    if d.beside == Some(i) {
                        d.beside = None;
                    }
                }
            }
            if !self.tick.is_multiple_of(60) {
                continue;
            }
            let p = self.passage.as_mut().unwrap();
            if p.crew[i].water == 0 {
                continue;
            }
            for (d, s) in self.ships.iter_mut().enumerate() {
                if s.beside == Some(i) && s.fate == Fate::Sails && s.body.at.to(at) < 1.0 {
                    let n = p.crew[i].water.min(m.rate);
                    p.crew[i].water -= n;
                    p.crew[d].aboard += n;
                }
            }
            if self.tick >= p.crew[i].until || p.crew[i].water == 0 {
                let n = r.ships[i].survivors - p.crew[i].water;
                p.crew[i].water = 0;
                for s in &mut self.ships {
                    if s.beside == Some(i) {
                        s.beside = None;
                    }
                }
                self.tell(What::Recovered, self.ships[i].side, i, n as usize, at);
            }
        }
        if !(0..self.ships.len()).any(|i| self.afloat(i))
            && self
                .passage
                .as_ref()
                .unwrap()
                .crew
                .iter()
                .all(|c| c.water == 0)
        {
            self.over = true;
            self.tell(What::Over, 0, 0, 0, r.goal);
        }
    }
}
