use super::{v, Digest, Rng, Rules, Sea, V};

#[derive(Default)]
pub(super) struct Weather {
    pub cloud: f32,
    pub strength: f32,
    pub wind: V,
    growth: f32,
    pub cells: Vec<(V, f32)>,
    pub active: usize,
}

impl Weather {
    pub fn new(r: &Rules, seed: u32) -> Self {
        let mut rng = Rng::new(seed.rotate_left(16) ^ 0x5241494e);
        let q = &r.rain;
        let [west, north, east, south] = q.belt;
        let mut w = Self::default();
        for _ in 0..q.count {
            let at = v(rng.range(west, east), rng.range(north, south));
            w.cells.push((at, rng.range(q.radius[0], q.radius[1])));
        }
        w.update(r, 0);
        w
    }

    pub fn update(&mut self, r: &Rules, tick: u32) {
        let hour = (r.start as f32 + tick as f32 / 60.0) / 60.0;
        let i = r
            .hours
            .partition_point(|p| p[0] <= hour)
            .clamp(1, r.hours.len() - 1);
        let (a, b) = (&r.hours[i - 1], &r.hours[i]);
        let t = ((hour - a[0]) / (b[0] - a[0])).clamp(0.0, 1.0);
        let t = t * t * (3.0 - 2.0 * t);
        let mix = |k: usize| a[k] + (b[k] - a[k]) * t;
        self.cloud = mix(4);
        if self.cells.is_empty() {
            return;
        }
        let q = &r.rain;
        self.strength = mix(5);
        self.growth = q.growth * self.strength;
        self.active = (self.strength * q.count as f32).round() as usize;
        self.wind = v(q.wind[0], q.wind[1]) * (mix(2) * q.drift / 3600.0);
        let [west, north, east, south] = q.belt;
        if tick > 0 {
            for (at, _) in &mut self.cells[..self.active] {
                *at = *at + self.wind;
                if at.x > east {
                    at.x -= east - west
                }
                if at.y > south {
                    at.y -= south - north
                }
            }
        }
    }

    pub fn squalls(&self) -> impl Iterator<Item = (V, f32)> + '_ {
        self.cells[..self.active]
            .iter()
            .map(|&(at, r)| (at, r + self.growth))
    }

    pub fn digest(&self, d: &mut Digest) {
        if self.cells.is_empty() {
            return;
        }
        d.num(self.cloud);
        d.num(self.strength);
        d.at(self.wind);
        d.num(self.growth);
        d.int(self.active as u32);
        for &(at, radius) in &self.cells {
            d.at(at);
            d.num(radius);
        }
    }
}

impl Sea {
    pub fn raining(&self, at: V) -> bool {
        self.weather.squalls().any(|(p, r)| {
            let delta = p - at;
            delta.dot(delta) <= r * r
        })
    }
    pub(super) fn look(&self, at: V) -> f32 {
        if self.raining(at) {
            self.rules.rain.look
        } else {
            1.0
        }
    }
}
