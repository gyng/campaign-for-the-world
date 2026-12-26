//! Places, headings and turns. A heading is a line of length 1, turned by small steps and brought back to length 1 with a
//! square root, so that every machine gets the same answer. No trigonometry.
use std::ops::{Add, Mul, Sub};

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct V {
    pub x: f32,
    pub y: f32,
}
pub const fn v(x: f32, y: f32) -> V {
    V { x, y }
}
impl Add for V {
    type Output = V;
    fn add(self, o: V) -> V {
        v(self.x + o.x, self.y + o.y)
    }
}
impl Sub for V {
    type Output = V;
    fn sub(self, o: V) -> V {
        v(self.x - o.x, self.y - o.y)
    }
}
impl Mul<f32> for V {
    type Output = V;
    fn mul(self, k: f32) -> V {
        v(self.x * k, self.y * k)
    }
}
impl V {
    pub fn dot(self, o: V) -> f32 {
        self.x * o.x + self.y * o.y
    }
    /// Above zero when `o` lies to the right, because south is down the page.
    pub fn cross(self, o: V) -> f32 {
        self.x * o.y - self.y * o.x
    }
    pub fn len(self) -> f32 {
        self.dot(self).sqrt()
    }
    pub fn to(self, o: V) -> f32 {
        (o - self).len()
    }
    /// Made to length 1, or `or` when it has none.
    pub fn unit(self, or: V) -> V {
        let n = self.len();
        if n > 1e-6 {
            v(self.x / n, self.y / n)
        } else {
            or
        }
    }
    /// What lies to the right of this heading.
    pub fn right(self) -> V {
        v(-self.y, self.x)
    }
    /// Turned to the right by so many radians, up to about half a circle.
    pub fn turned(self, by: f32) -> V {
        // The tangent of half the angle gives a whole turn without sine or cosine. Above one radian it goes in two steps.
        if by.abs() > 1.0 {
            return self.turned(by * 0.5).turned(by * 0.5);
        }
        let h = by * 0.5;
        let t = h * (1.0 + h * h * (1.0 / 3.0 + h * h * (2.0 / 15.0)));
        let n = 1.0 + t * t;
        let (c, s) = ((1.0 - t * t) / n, 2.0 * t / n);
        v(self.x * c - self.y * s, self.x * s + self.y * c).unit(self)
    }
    /// Where `o` lies as seen along this heading: 0 ahead, up to 2 to the right and down to -2 to the left. It grows with the
    /// angle, so it sorts bearings.
    pub fn aside(self, o: V) -> f32 {
        let (d, c) = (self.dot(o), self.cross(o));
        let n = d.abs() + c.abs();
        if n < 1e-9 {
            0.0
        } else if d >= 0.0 {
            c / n
        } else if c >= 0.0 {
            2.0 - c / n
        } else {
            -2.0 - c / n
        }
    }
}

/// Something that moves: a ship, a squadron, a torpedo.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Body {
    pub at: V,
    pub way: V,
    /// Km a second.
    pub speed: f32,
    /// Radians a second that it turns now, to the right above zero.
    pub rate: f32,
}
impl Body {
    /// Turns towards a heading. The rudder takes `ease` seconds to bite, and the turn never gets tighter than `most`.
    pub fn steer(&mut self, want: V, most: f32, ease: f32) {
        let c = self.way.cross(want);
        let off = if self.way.dot(want) > 0.0 {
            c
        } else if c < 0.0 {
            -1.0
        } else {
            1.0
        };
        let aim = (off * 0.4 / ease).clamp(-most, most);
        let step = most / ease;
        self.rate += (aim - self.rate).clamp(-step, step);
        self.way = self.way.turned(self.rate);
    }
    pub fn go(&mut self) {
        self.at = self.at + self.way * self.speed;
    }
    /// The speed comes and goes slowly, by `step` a second.
    pub fn pace(&mut self, want: f32, step: f32) {
        self.speed += (want - self.speed).clamp(-step, step);
    }
}

/// Whether a point is inside a closed line.
pub fn inside(line: &[V], p: V) -> bool {
    let mut odd = false;
    let mut b = line[line.len() - 1];
    for &a in line {
        if (a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x {
            odd = !odd;
        }
        b = a;
    }
    odd
}
