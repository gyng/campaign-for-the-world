//! Plays the open sea many times without a page: with the staff alone, with nobody, and with a scripted player who watches.
//! `cna sea 100` prints the table, and `cna sea 7 player` tells day 7 as it goes, or `staff` or `nobody`.
use cna_sim::open::data::Rules;
use cna_sim::open::{Craft, Fate, Of, Order, Phase, Sea, Stand, Task, What};
use std::collections::HashMap;
use std::rc::Rc;

/// How the fighters are used.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Air {
    Staff,
    /// All at the nearest raid, straight in or from above, or shared out between all raids.
    Straight,
    Above,
    Shared,
}
/// What to do about a ship that falls behind.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Slow {
    Staff,
    Tow,
    Coast,
    /// As her state asks for.
    Look,
}
/// Somebody who gives some orders and leaves the rest to the staff.
#[derive(Clone, Copy)]
pub struct Hand {
    pub name: &'static str,
    pub staff: u32,
    pub turns: bool,
    pub screen: bool,
    pub air: Air,
    pub slow: Slow,
    /// Hunts submarines and lights up boats.
    pub night: bool,
    /// Seconds of the player's time that everything takes.
    pub late: f32,
}
const STAFF: Hand = Hand {
    name: "Staff",
    staff: 7,
    turns: false,
    screen: false,
    air: Air::Staff,
    slow: Slow::Staff,
    night: false,
    late: 3.0,
};
const PLAYER: Hand = Hand {
    name: "Player",
    turns: true,
    screen: true,
    air: Air::Shared,
    slow: Slow::Look,
    night: true,
    ..STAFF
};
#[rustfmt::skip]
const HANDS: [Hand; 14] = [
    STAFF,
    Hand { name: "Nobody", staff: 0, ..STAFF },
    PLAYER,
    Hand { name: "Late player", late: 7.0, ..PLAYER },
    Hand { name: "+ turns", turns: true, ..STAFF },
    Hand { name: "+ screen", screen: true, ..STAFF },
    Hand { name: "+ slow ships", slow: Slow::Look, ..STAFF },
    Hand { name: "+ fighters", air: Air::Shared, ..STAFF },
    Hand { name: "+ night", night: true, ..STAFF },
    Hand { name: "all straight", air: Air::Straight, ..STAFF },
    Hand { name: "all above", air: Air::Above, ..STAFF },
    Hand { name: "always tow", slow: Slow::Tow, ..STAFF },
    Hand { name: "always coast", slow: Slow::Coast, ..STAFF },
    Hand { name: "no fighters", staff: 3, ..STAFF },
];

/// He sees only contacts and tracks, and needs some seconds of his own time for everything.
struct Player {
    hand: Hand,
    combed: u32,
    swung: u32,
    /// When he first saw something, by what it is.
    saw: HashMap<(u8, usize), f32>,
}
impl Player {
    /// Whether he has had the time to answer to something.
    fn ready(&mut self, kind: u8, i: usize, real: f32) -> bool {
        real - *self.saw.entry((kind, i)).or_insert(real) >= self.hand.late
    }
    fn watch(&mut self, sea: &mut Sea, real: f32) {
        let side = 0;
        for g in 0..sea.groups.len() {
            if sea.groups[g].side != side || sea.groups[g].joined || sea.groups[g].through {
                continue;
            }
            if let Some((way, since)) = sea.tracks(side, g).filter(|_| self.hand.turns) {
                let turned = sea.groups[g].turn.map(|t| t.way);
                let off = turned.is_none_or(|t| t.dot(way) < 0.85);
                if self.ready(0, since as usize, real) && off && sea.tick > self.combed + 25 {
                    sea.order(side, Order::Turn(g, way));
                    self.combed = sea.tick;
                }
            }
            if let Some((way, since)) = sea.threat(side, g).filter(|_| self.hand.screen) {
                let s = sea.groups[g].screen;
                let new = s.way.dot(way) < 0.93 || s.tight < 0.6;
                if self.ready(1, since as usize, real) && new && sea.tick > self.swung + 60 {
                    sea.order(side, Order::Screen(g, way, 0.75));
                    self.swung = sea.tick;
                }
            }
        }
        if self.hand.air != Air::Staff {
            self.air(sea, side, real);
        }
        if self.hand.night {
            self.night(sea, side, real);
        }
        for i in 0..sea.ships.len() {
            let s = &sea.ships[i];
            if s.side != side || s.asks <= sea.tick || !self.ready(2, i, real) {
                continue;
            }
            let flood = s.flood;
            match self.hand.slow {
                Slow::Staff => continue,
                Slow::Tow => sea.order(side, Order::Tow(i)),
                Slow::Coast => sea.order(side, Order::Coast(i)),
                // Between those that will be back soon and those that only a destroyer can save.
                Slow::Look if flood > 0.3 && flood < 0.54 => sea.order(side, Order::Coast(i)),
                Slow::Look => sea.order(side, Order::Tow(i)),
            };
            self.saw.remove(&(2, i));
        }
    }
    fn night(&mut self, sea: &mut Sea, side: usize, real: f32) {
        // Smoke against torpedo aircraft at dusk and against boats.
        if let Some((way, since)) = sea
            .threat(side, 0)
            .filter(|_| sea.rules.gloom(sea.tick) > 0.0)
        {
            let near = sea.contacts.iter().any(|c| {
                let low = match c.of {
                    Of::Raider(i) => sea.raiders[i].craft == Craft::Boat,
                    Of::Raid(_) => true,
                    Of::Group(_) => false,
                };
                c.side == side && !c.over && low && c.at.to(sea.middle(0)) < 14.0
            });
            if near && self.ready(5, since as usize, real) {
                sea.order(side, Order::Smoke(0, way));
            }
        }
        for c in 0..sea.contacts.len() {
            let k = &sea.contacts[c];
            let Of::Raider(i) = k.of else { continue };
            if k.side != side || k.over || !self.ready(3, c, real) {
                continue;
            }
            let far = k.at.to(sea.middle(0));
            match sea.raiders[i].craft {
                Craft::Submarine if far < 16.0 => sea.order(side, Order::Hunt(c)),
                Craft::Boat if far < 8.5 => sea.order(side, Order::Star(c)),
                _ => continue,
            };
        }
    }
    fn air(&mut self, sea: &mut Sea, side: usize, real: f32) {
        let mut raids: Vec<(f32, usize, usize)> = vec![];
        for (c, k) in sea.contacts.iter().enumerate() {
            let Of::Raid(n) = k.of else { continue };
            if k.side != side || k.over || sea.harmless(c) || sea.raids[n].phase != Phase::Comes {
                continue;
            }
            if self.ready(4, c, real) {
                raids.push((sea.guess(c).0.to(sea.middle(0)), c, n));
            }
        }
        raids.sort_by(|a, b| a.0.total_cmp(&b.0));
        if self.hand.air != Air::Shared {
            raids.truncate(1);
        }
        let on = |sea: &Sea, n: usize| {
            let own = sea.flights.iter().filter(|q| q.side == side && q.held);
            own.filter(|q| q.stand != Stand::Gone && matches!(q.task, Task::Raid(k, _) if k == n))
                .count()
        };
        for f in 0..sea.flights.len() {
            // The raid with the fewest squadrons on it, and of those the nearest.
            let Some(&(far, c, n)) = raids
                .iter()
                .min_by_key(|r| (on(sea, r.2), (r.0 * 10.0) as u32))
            else {
                return;
            };
            let q = &sea.flights[f];
            // Whoever is on his way already is only called off for a raid that has far fewer.
            let busy = match q.task {
                Task::Raid(k, _) if q.held && sea.raids[k].phase == Phase::Comes => {
                    self.hand.air != Air::Shared || on(sea, k) < on(sea, n) + 2
                }
                _ => false,
            };
            let fit =
                matches!(q.stand, Stand::Air | Stand::Ready) && q.fuel > 22.0 && q.rounds > 0.3;
            if q.side != side || q.row.is_none() || busy || !fit {
                continue;
            }
            let above = self.hand.air != Air::Straight && far > 25.0;
            sea.order(side, Order::Raid(f, c, above));
        }
    }
}

pub struct Day {
    pub sea: Sea,
    /// Seconds of the player's time.
    pub real: f32,
}
pub fn play(rules: &Rc<Rules>, seed: u32, hand: Hand, log: bool) -> Day {
    let mut sea = Sea::new(rules.clone(), seed);
    if hand.staff != 7 {
        sea.order(0, Order::Staff(hand.staff));
    }
    let mut player = Player {
        hand,
        combed: 0,
        swung: 0,
        saw: HashMap::new(),
    };
    let mut real = 0.0;
    let mut told = 0;
    let mut pace: f32 = 60.0;
    while !sea.over {
        sea.step();
        let want = sea.haste(0);
        // As the clock of the page: at once when it has to be slow, and gently when it may be fast.
        pace = if want < pace {
            want
        } else {
            pace + pace * 0.35 / pace.max(1.0)
        };
        real += 1.0 / pace.min(want);
        if sea.tick.is_multiple_of(5) {
            player.watch(&mut sea, real);
        }
        if log {
            for e in &sea.events[told..] {
                if e.side == 0 && !matches!(e.what, What::Landed | What::Started) {
                    let m = rules.start + e.tick / 60;
                    let who = match e.what {
                        What::Torpedoed
                        | What::Bombed
                        | What::Miss
                        | What::Sunk
                        | What::Behind
                        | What::Towed => rules.ships[sea.ships[e.a].row].name.clone(),
                        What::Toll | What::Broken => {
                            format!("{} {}", rules.sent[sea.raids[e.a].row].key, e.b)
                        }
                        _ => format!("{}", e.a as i32),
                    };
                    println!(
                        "{:02}:{:02} {:5.0}s {:?} {who} at {:.0},{:.0} pace {pace:.0}",
                        m / 60,
                        m % 60,
                        real,
                        e.what,
                        e.at.x,
                        e.at.y
                    );
                }
            }
        }
        told = sea.events.len();
    }
    Day { sea, real }
}

pub fn main(words: &[String], changes: &[String]) -> Result<(), String> {
    let number = words.first().and_then(|w| w.parse().ok()).unwrap_or(60);
    let Some(name) = words.get(1) else {
        return table(number, &HANDS, changes);
    };
    if cna_sim::open::data::BATTLES.iter().any(|b| b.0 == name) {
        if Rules::battle(name, changes)?.mission.is_some() {
            return passage_table(number, name, changes);
        }
        return table(number, &HANDS, changes);
    }
    let hands: Vec<Hand> = HANDS
        .into_iter()
        .filter(|h| h.name.to_lowercase().contains(&name.to_lowercase()))
        .collect();
    if words.get(2).is_some() {
        return table(number, &hands, changes);
    }
    let hand = *hands.first().ok_or(format!("nobody plays as `{name}`"))?;
    let day = play(&Rules::load(changes)?, number, hand, true);
    println!("{:.0} t, digest {:08x}", day.sea.score(0), day.sea.digest());
    Ok(())
}

/// What a day comes to, in the order of the table.
type Sum = [f32; 11];
fn count(day: &Day) -> Sum {
    let s = &day.sea;
    let ships = |fate: Fate, cargo: bool| {
        (0..s.ships.len())
            .filter(|i| s.ships[*i].fate == fate && (s.cargo(*i) > 0.0) == cargo)
            .count() as f32
    };
    let of = |w: What, side: usize| {
        let all = s.events.iter().filter(|e| e.what == w && e.side == side);
        all.count() as f32
    };
    let by = |f: fn(&cna_sim::open::Raid) -> u32| s.raids.iter().map(f).sum::<u32>() as f32;
    [
        s.score(0),
        ships(Fate::Through, true),
        ships(Fate::Behind, true),
        ships(Fate::Sunk, true),
        ships(Fate::Sunk, false),
        of(What::Torpedoed, 0),
        of(What::Bombed, 0),
        of(What::Downed, 0),
        by(|r| r.downed),
        by(|r| r.back),
        day.real / 60.0,
    ]
}
/// The table: what each way of playing brings in. Three days run at a time.
pub fn table(seeds: u32, hands: &[Hand], changes: &[String]) -> Result<(), String> {
    let rules = Rules::load(changes)?;
    let cargo: f32 = rules.ships.iter().map(|s| s.cargo).sum();
    println!("{seeds} days, {cargo:.0} t of cargo");
    println!("who            tons  share   10%-90%        spread  in  late  lost warships  torp  bomb  lost/down/back  min");
    for hand in hands {
        let work = |part: u32| {
            let rules = Rules::load(changes).unwrap();
            let mine = (1..=seeds).filter(|s| s % 3 == part);
            mine.map(|s| count(&play(&rules, s, *hand, false)))
                .collect::<Vec<Sum>>()
        };
        let days: Vec<Sum> = std::thread::scope(|t| {
            let all: Vec<_> = (0..3).map(|p| t.spawn(move || work(p))).collect();
            all.into_iter().flat_map(|h| h.join().unwrap()).collect()
        });
        let mean = |k: usize| days.iter().map(|d| d[k]).sum::<f32>() / seeds as f32;
        let mut tons: Vec<f32> = days.iter().map(|d| d[0]).collect();
        tons.sort_by(f32::total_cmp);
        let all = mean(0);
        let wide = tons.iter().map(|t| (t - all) * (t - all)).sum::<f32>() / seeds as f32;
        println!(
            "{:13} {:5.0}  {:3.0}%  {:5.0}-{:5.0}  {:6.0}  {:4.1} {:4.1} {:4.1}  {:4.1}   {:5.1} {:5.1}  {:4.1}/{:4.1}/{:4.1}  {:4.1}",
            hand.name,
            all,
            all / cargo * 100.0,
            tons[tons.len() / 10],
            tons[tons.len() * 9 / 10],
            wide.sqrt(),
            mean(1),
            mean(2),
            mean(3),
            mean(4),
            mean(5),
            mean(6),
            mean(7),
            mean(8),
            mean(9),
            mean(10),
        );
    }
    Ok(())
}

fn passage_table(seeds: u32, folder: &str, changes: &[String]) -> Result<(), String> {
    let r = Rules::battle(folder, changes)?;
    println!("{} | {seeds} days", r.name);
    println!("who          seen% check%  none%   one%  both% escorts   men rescued  fish   min");
    for policy in [
        "Nobody",
        "History",
        "Retire",
        "Direct",
        "Signal",
        "Helm",
        "Screen",
        "Stand by",
        "Coast",
        "Rescue",
        "Late",
        "Attentive",
    ] {
        let work = |part| {
            let r = Rules::battle(folder, changes).unwrap();
            let mut total = [0.0; 10];
            for seed in (1..=seeds).filter(|s| s % 3 == part) {
                let day = passage(&r, seed, policy);
                for (sum, x) in total.iter_mut().zip(day) {
                    *sum += x;
                }
            }
            total
        };
        let mut total = [0.0; 10];
        std::thread::scope(|t| {
            let jobs: Vec<_> = (0..3).map(|i| t.spawn(move || work(i))).collect();
            for job in jobs {
                for (sum, x) in total.iter_mut().zip(job.join().unwrap()) {
                    *sum += x;
                }
            }
        });
        let [seen, check, none, one, both, escorts, men, saved, fish, min] =
            total.map(|x| x / seeds as f32);
        println!("{policy:12} {seen:5.1} {check:6.1} {none:6.1} {one:6.1} {both:6.1} {escorts:7.2} {men:5.0} {saved:7.0} {fish:5.1} {min:5.1}");
    }
    Ok(())
}
fn passage(r: &Rc<Rules>, seed: u32, policy: &str) -> [f32; 10] {
    let mut s = Sea::new(r.clone(), seed);
    s.order(0, Order::Staff(0));
    let m = r.mission.as_ref().unwrap();
    let g = m.group;
    let history = policy == "History";
    let late = policy == "Late";
    let active = late || policy == "Attentive";
    let mut real = 0.0;
    let mut pace = 60.0_f32;
    let mut last = vec![0; r.ships.len()];
    let mut screen = 0;
    while !s.over {
        assert!(
            s.tick < r.end * 2,
            "ships still at sea on day {seed} {policy}"
        );
        let now = s.tick;
        if now == 0 && policy == "Retire" {
            s.order(0, Order::Retire(g));
        }
        if now == m.report && policy == "Direct" {
            s.order(0, Order::Direct(g));
        }
        if (history && now == m.history)
            || ((active || policy == "Signal") && now == m.call + if late { 2400 } else { 0 })
        {
            s.order(0, Order::Signal(g));
        }
        if (active || policy == "Screen") && now > screen {
            if let Some((way, since)) = s.threat(0, g) {
                if now >= since + if late { 180 } else { 30 } {
                    s.order(0, Order::Screen(g, way, 0.8));
                    screen = now + 120;
                }
            }
        }
        for (i, prev) in last.iter_mut().enumerate() {
            let ship = &s.ships[i];
            if ship.asks > now && (active || policy == "Stand by") {
                s.order(0, Order::Tow(i));
            } else if ship.asks > now && policy == "Coast" {
                s.order(0, Order::Coast(i));
            }
            if (active || history || policy == "Rescue")
                && s.passage.as_ref().unwrap().crew[i].water > 0
                && !s.ships.iter().any(|d| d.beside == Some(i))
            {
                s.order(0, Order::Rescue(i));
            }
            if !s.afloat(i)
                || r.classes[r.ships[i].class].screen
                || now < *prev
                || !(active || policy == "Helm" || (history && i == m.combs))
            {
                continue;
            }
            let at = s.ships[i].body.at;
            let nearest = s
                .fish
                .iter()
                .enumerate()
                .filter(|(_, f)| {
                    f.seen
                        && f.left > 0.0
                        && now
                            >= f.since
                                + if late {
                                    45
                                } else if history {
                                    30
                                } else {
                                    10
                                }
                        && (at - f.body.at).dot(f.body.way) > 0.0
                })
                .min_by(|(_, a), (_, b)| a.body.at.to(at).total_cmp(&b.body.at.to(at)))
                .map(|(k, _)| k);
            if let Some(k) = nearest {
                if s.order(0, Order::Helm(i, k)) {
                    *prev = now + 100;
                }
            }
        }
        let want = s.haste(0);
        for _ in 0..5 {
            s.step();
            pace = want.min(pace + 0.4);
            real += 1.0 / pace;
        }
    }
    let p = s.passage.as_ref().unwrap();
    let [home, escorts, men, saved] = s.home(0);
    let pct = |b: bool| if b { 100.0 } else { 0.0 };
    [
        pct(p.found != 0),
        pct(p.checked),
        pct(home == 0),
        pct(home == 1),
        pct(home == 2),
        escorts as f32,
        men as f32,
        saved as f32,
        s.events
            .iter()
            .filter(|e| e.what == What::Torpedoed)
            .count() as f32,
        real / 60.0,
    ]
}
