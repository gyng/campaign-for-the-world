use super::body::{v, Body, V};
use super::data::{Rules, KNOT};
use super::*;

fn sea(seed: u32) -> Sea {
    Sea::new(Rules::load(&[]).unwrap(), seed)
}
/// A day on which nobody comes.
fn quiet() -> Sea {
    let mut s = sea(1);
    s.raids.iter_mut().for_each(|r| r.phase = Phase::Done);
    s
}
fn steps(s: &mut Sea, n: u32) {
    (0..n).for_each(|_| s.step());
}

#[test]
fn the_same_seed_and_orders_give_the_same_day() {
    // A save is the seed and the orders with their ticks. Played again it has to come out the same, at every point.
    let orders = [
        (3000, Order::Course(0)),
        (3000, Order::Mark(0, v(110.0, 150.0))),
        (3000, Order::Mark(0, v(140.0, 150.0))),
        (5700, Order::Raid(0, 0, true)),
        (6100, Order::Turn(0, v(0.0, 1.0))),
        (6200, Order::Screen(0, v(1.0, 0.0), 0.8)),
        (9000, Order::Start(1)),
        (9500, Order::Staff(3)),
    ];
    let day = || {
        let mut s = sea(9);
        let mut all = vec![];
        for tick in 0u32..30_000 {
            for (_, o) in orders.iter().filter(|(t, _)| *t == tick) {
                s.order(0, *o);
            }
            s.step();
            if tick.is_multiple_of(1000) {
                all.push(s.digest());
            }
        }
        all
    };
    let first = day();
    assert_eq!(first, day());
    assert!(first.windows(2).all(|d| d[0] != d[1]));
    let mut other = sea(9);
    steps(&mut other, 29_001);
    assert_ne!(other.digest(), first[29], "the orders changed nothing");
}

#[test]
fn a_look_at_the_day_changes_nothing() {
    let [mut a, mut b] = [sea(4), sea(4)];
    let mut views = view::Views::default();
    for _ in 0..12_000 {
        a.step();
        b.step();
        views.fill(&b, 0);
        views.fill(&b, 1);
    }
    assert_eq!(a.digest(), b.digest());
}

#[test]
fn a_heading_stays_one_long_and_turns_the_right_way() {
    let mut w = v(1.0, 0.0);
    for _ in 0..100_000 {
        w = w.turned(0.0135);
        assert!((w.len() - 1.0).abs() < 1e-5);
    }
    // South is down the page, so right of east is south.
    let r = v(1.0, 0.0).turned(std::f32::consts::FRAC_PI_2);
    assert!(r.to(v(0.0, 1.0)) < 0.01, "{r:?}");
    assert!(v(1.0, 0.0).turned(3.0).x < -0.98);
    assert!(v(1.0, 0.0).aside(v(0.0, 1.0)) > v(1.0, 0.0).aside(v(1.0, 0.5)));
}

#[test]
fn a_ship_turns_in_a_circle_as_wide_as_her_speed_and_rudder_make_it() {
    let (speed, rate) = (14.0 * KNOT, 0.0135);
    let mut b = Body {
        at: V::default(),
        way: v(1.0, 0.0),
        speed,
        rate: 0.0,
    };
    // Hard over all the time: what she wants is always to her right.
    let [mut low, mut high] = [f32::MAX, f32::MIN];
    for i in 0..2000 {
        b.steer(b.way.right(), rate, 9.0);
        b.go();
        if i > 500 {
            low = low.min(b.at.x);
            high = high.max(b.at.x);
        }
    }
    let wide = high - low;
    let want = 2.0 * speed / rate;
    assert!((wide / want - 1.0).abs() < 0.03, "{wide} km, not {want}");
    // The rudder takes time: she runs on before she turns.
    let mut b = Body {
        rate: 0.0,
        way: v(1.0, 0.0),
        ..b
    };
    b.steer(v(0.0, 1.0), rate, 9.0);
    assert!(b.rate < rate * 0.2);
}

#[test]
fn a_torpedo_hits_a_hull_and_nothing_else() {
    // One ship heads along the track of a torpedo, one lies across it. Half a hull aside it misses the first and hits the
    // second.
    let fire = |way: V, aside: f32| {
        let mut s = quiet();
        let i = 1;
        let at = s.ships[i].body.at;
        for (k, o) in s.ships.iter_mut().enumerate() {
            if k != i {
                o.fate = Fate::Left;
            }
        }
        s.ships[i].body = Body {
            at,
            way,
            speed: 0.0,
            rate: 0.0,
        };
        s.fish.push(Fish {
            side: 1,
            raid: 0,
            body: Body {
                at: at + v(-1.0, aside),
                way: v(1.0, 0.0),
                speed: 40.0 * KNOT,
                rate: 0.0,
            },
            from: at,
            left: 3.0,
            seen: true,
            since: 0,
        });
        (0..120).for_each(|_| s.run());
        s.ships[i].flood > 0.0
    };
    let (long, slim) = (0.157 * 1.8 / 2.0, 0.021 * 1.8 / 2.0);
    let aside = (long + slim) / 2.0;
    assert!(fire(v(0.0, 1.0), aside), "broadside on");
    assert!(!fire(v(1.0, 0.0), aside), "bows on");
    assert!(fire(v(1.0, 0.0), 0.0), "bows on, and right at her");
    assert!(!fire(v(0.0, 1.0), long + 0.02), "past her bows");
}

#[test]
fn a_deck_does_one_thing_at_a_time() {
    let mut s = quiet();
    s.order(0, Order::Staff(3));
    let on: Vec<usize> = (0..s.flights.len())
        .filter(|f| s.flights[*f].deck == Some(0))
        .collect();
    for &f in &on {
        s.flights[f].stand = Stand::Ready;
        s.order(0, Order::Start(f));
    }
    let start = s.rules.deck.start as u32;
    s.step();
    let up = |s: &Sea| {
        on.iter()
            .filter(|f| s.flights[**f].stand == Stand::Air)
            .count()
    };
    assert_eq!(up(&s), 1);
    steps(&mut s, start - 2);
    assert_eq!(up(&s), 1);
    steps(&mut s, start + 2);
    assert_eq!(up(&s), 2.max(up(&s).min(3)));
    steps(&mut s, start);
    assert_eq!(up(&s), 3);
    // Down again, fuelled below, and ready once more.
    s.order(0, Order::Land(on[0]));
    let mut seen = [false; 2];
    for _ in 0..3000 {
        s.step();
        seen[0] |= matches!(s.flights[on[0]].stand, Stand::Fuelling(_));
        seen[1] |= seen[0] && s.flights[on[0]].stand == Stand::Ready;
    }
    assert_eq!(seen, [true, true]);
    // A deck on fire lets nobody start.
    let Place::Ship(i) = s.rules.decks[0].place else {
        panic!()
    };
    s.ships[i].fire = 0.9;
    s.order(0, Order::Start(on[0]));
    steps(&mut s, 60);
    assert_ne!(s.flights[on[0]].stand, Stand::Air);
}

#[test]
fn nobody_who_can_land_runs_out_of_fuel() {
    let mut s = quiet();
    steps(&mut s, 30_000);
    assert!(!s.events.iter().any(|e| matches!(e.what, What::Ditched)));
}

#[test]
fn ships_keep_their_places_and_off_the_land() {
    let mut s = quiet();
    let mut worst = f32::MAX;
    while !s.over {
        s.step();
        if !s.tick.is_multiple_of(50) {
            continue;
        }
        for i in 0..s.ships.len() {
            assert!(
                s.rules.wet(s.ships[i].body.at) || s.ships[i].fate == Fate::Through,
                "{} at {:?}",
                s.rules.ships[i].name,
                s.ships[i].body.at
            );
            for k in 0..i {
                worst = worst.min(s.ships[i].body.at.to(s.ships[k].body.at));
            }
        }
    }
    assert!(worst > 0.1, "two ships came within {worst} km");
    // With nobody to stop them all the cargo arrives.
    assert_eq!(
        s.score(0),
        s.rules.ships.iter().map(|s| s.cargo).sum::<f32>()
    );
}

#[test]
fn a_course_on_land_is_refused_and_a_turn_ends_by_itself() {
    let mut s = quiet();
    s.order(0, Order::Course(0));
    assert!(!s.order(0, Order::Mark(0, v(300.0, 330.0))));
    assert!(s.order(0, Order::Turn(0, v(0.0, -1.0))));
    steps(&mut s, 200);
    assert!(s.groups[0].guide.way.y < -0.95);
    steps(&mut s, 900);
    assert!(s.groups[0].turn.is_none());
    assert!(s.groups[0].guide.way.x > 0.7);
    // The other side cannot steer them.
    assert!(!s.order(1, Order::Turn(0, v(0.0, 1.0))));
}

#[test]
fn a_contact_begins_as_a_bearing_and_gets_better() {
    let mut s = sea(2);
    let mut levels = vec![];
    while s.contacts.is_empty() || !s.contacts[0].over {
        s.step();
        if let Some(c) = s.contacts.first() {
            if levels.last() != Some(&c.level) {
                levels.push(c.level);
                let (at, wide) = s.guess(0);
                assert!(at.to(c.at) <= wide.max(0.01));
            }
        }
    }
    assert_eq!(levels, [0, 1, 2, 3]);
    assert!(s.contacts.iter().all(|c| c.side == 0));
}

#[test]
fn aircraft_of_a_group_that_withdraws_land_and_stay_on_board() {
    let mut s = sea(5);
    let gone = |s: &Sea| s.tick > s.rules.groups[1].leaves;
    while !gone(&s) {
        s.step();
    }
    steps(&mut s, 5400);
    assert!(s
        .flights
        .iter()
        .all(|f| f.row.is_none() || f.stand != Stand::Air));
    assert!(!s.order(0, Order::Start(0)));
}

/// Runs until one of the squadrons has attacked, with all of them sent at the first raid.
fn a_fight(above: bool) -> (Sea, usize) {
    let mut s = sea(3);
    while s.contacts.is_empty() {
        s.step();
    }
    for f in 0..s.rules.squadrons.len() {
        s.order(0, Order::Raid(f, 0, above));
    }
    let fires = |s: &Sea| s.flights.iter().position(|f| f.row.is_some() && f.fires);
    while fires(&s).is_none() && !s.over {
        s.step();
    }
    let f = fires(&s).expect("nobody attacked");
    (s, f)
}

#[test]
fn fighters_attack_in_passes_and_draw_off_between_them() {
    let (mut s, f) = a_fight(true);
    assert!(s.flights[f].fresh, "the first pass comes from above");
    let rounds = s.flights[f].rounds;
    let burst = s.rules.air.burst as u32;
    steps(&mut s, burst + 2);
    let q = &s.flights[f];
    assert!(!q.fires && q.out > s.tick);
    assert!((rounds - q.rounds - s.rules.air.rounds).abs() < 1e-5);
    // It turns away in a curve, not on the spot.
    let way = q.body.way;
    s.step();
    assert!(s.flights[f].body.way.dot(way) > 0.99);
}

#[test]
fn bombers_that_turn_back_and_fall_are_all_counted() {
    let (mut s, _) = a_fight(true);
    let sent = s.rules.sent[s.raids[0].row].count;
    while !s
        .events
        .iter()
        .any(|e| matches!(e.what, What::Toll | What::Broken))
    {
        s.step();
    }
    let r = &s.raids[0];
    assert!(r.downed > 0 && r.back > 0, "{} and {}", r.downed, r.back);
    assert!(r.downed + r.back <= sent as u32);
    let back = s
        .events
        .iter()
        .filter(|e| e.what == What::Dropped && e.a == 0);
    assert_eq!(back.count() as u32, r.back);
}

#[test]
fn only_so_many_squadrons_are_at_one_formation() {
    let (mut s, _) = a_fight(false);
    for _ in 0..600 {
        s.step();
        for t in 0..s.flights.len() {
            let at = s
                .flights
                .iter()
                .filter(|f| f.burst > 0.0 && f.target == Some(t));
            assert!(at.count() <= s.rules.air.room);
        }
    }
}

/// Goes on until a contact with something of this kind.
fn meet(s: &mut Sea, craft: Craft) -> usize {
    loop {
        s.step();
        assert!(!s.over);
        let of = |c: &Contact| matches!(c.of, Of::Raider(i) if s.raiders[i].craft == craft);
        if let Some(c) = s
            .contacts
            .iter()
            .position(|c| c.side == 0 && !c.over && of(c))
        {
            return c;
        }
    }
}

#[test]
fn a_destroyer_goes_after_a_submarine_and_comes_back() {
    let mut s = sea(2);
    let c = meet(&mut s, Craft::Submarine);
    assert!(s.order(0, Order::Hunt(c)));
    assert!(!s.order(0, Order::Hunt(c)), "one is enough");
    let d = s.ships.iter().position(|q| q.hunts.is_some()).unwrap();
    let far = |s: &Sea| s.ships[d].body.at.to(s.guess(c).0);
    let was = far(&s);
    steps(&mut s, 900);
    assert!(s.ships[d].hunts.is_none() || far(&s) < was.max(4.0));
    let lasts = s.rules.hunt.lasts;
    steps(&mut s, lasts + 20);
    assert!(s.ships[d].hunts.is_none());
}

#[test]
fn star_shell_and_smoke_run_out() {
    let mut s = sea(2);
    assert!(s.order(0, Order::Smoke(0, v(0.0, 1.0))));
    assert!(
        !s.order(0, Order::Smoke(0, v(0.0, 1.0))),
        "one wall at a time"
    );
    let c = meet(&mut s, Craft::Boat);
    assert!(s.order(0, Order::Star(c)));
    assert!(!s.order(0, Order::Star(c)), "one light at a time");
    s.star = None;
    s.shells[0] = 0;
    assert!(!s.order(0, Order::Star(c)));
}

#[test]
fn a_ship_under_the_coast_is_safer_than_one_left_alone() {
    let fall = |coast: bool| {
        let mut s = quiet();
        steps(&mut s, 30_000);
        let i = (0..s.ships.len()).find(|i| s.cargo(*i) > 0.0).unwrap();
        s.ships[i].flood = 0.45;
        s.ships[i].fate = Fate::Behind;
        s.ships[i].asks = s.tick + 400;
        if coast {
            assert!(s.order(0, Order::Coast(i)));
            assert!(!s.order(0, Order::Coast(i)));
        }
        while !s.over {
            s.step();
            assert!(s.rules.wet(s.ships[i].body.at) || s.ships[i].fate == Fate::Through);
        }
        s
    };
    assert!(fall(true).ships.iter().any(|q| q.coast));
    fall(false);
}

#[test]
fn narrows_nobody_seed_seven() {
    let mut s = sea(7);
    s.order(0, Order::Staff(0));
    while !s.over {
        s.step();
    }
    assert_eq!(s.digest(), 0x6b37_3442);
}

fn patrol(seed: u32) -> Sea {
    Sea::new(Rules::battle("forcez", &[]).unwrap(), seed)
}

#[test]
fn missed_sweeps_and_silence() {
    let mut s = patrol(3);
    let m = Rc::get_mut(&mut s.rules).unwrap().mission.as_mut().unwrap();
    m.chance = 0.0;
    assert!(!s.order(0, Order::Start(0)));
    assert!(!s.order(0, Order::Place(0, v(1.0, 1.0))));
    assert_eq!(s.rules.gloom(20000), 2.0);
    assert_eq!(s.rules.gloom(60000), 0.0);
    steps(&mut s, 140000);
    assert!(s.over);
    assert!(s.passage.as_ref().unwrap().checked);
    assert_eq!(s.flights.len(), 1);
    assert_eq!(s.flights[0].stand, Stand::Ready);
    assert!(!s.events.iter().any(|e| e.what == What::Started));
}

#[test]
fn late_fighters_fly_to_the_last_report() {
    let mut s = patrol(7);
    let m = s.rules.mission.as_ref().unwrap();
    let (call, delay) = (m.history, m.delay);
    steps(&mut s, call);
    let fix = s.middle(0);
    assert!(s.order(0, Order::Signal(0)));
    assert!(!s.order(0, Order::Signal(0)));
    steps(&mut s, delay - 1);
    assert_eq!(s.flights[0].stand, Stand::Ready);
    s.step();
    assert_eq!(s.flights[0].task, Task::Place(fix));
    assert_eq!(s.flights[0].stand, Stand::Air);
    assert!(s.flights[0].body.at.to(fix) > 100.0);
    assert_ne!(s.middle(0), fix);
}

#[test]
fn survivors_count_only_when_the_escort_returns() {
    let mut s = patrol(2);
    s.hurt(0, 10.0, 0.0);
    assert!(s.order(0, Order::Rescue(0)));
    steps(&mut s, 3600);
    let p = s.passage.as_ref().unwrap();
    assert!(p.crew[0].water > 0);
    assert!(p.crew.iter().any(|c| c.aboard > 0));
    assert_eq!(s.home(0)[3], 0);
    steps(&mut s, 180000);
    assert!(s.over);
    assert_eq!(s.home(0)[3], s.rules.ships[0].survivors);
}

#[test]
fn replay_a_diversion_and_a_signal() {
    let run = || {
        let mut s = patrol(9);
        assert!(s.order(0, Order::Retire(0)));
        steps(&mut s, 22000);
        assert!(s.order(0, Order::Direct(0)));
        steps(&mut s, 35000);
        assert!(s.order(0, Order::Signal(0)));
        steps(&mut s, 140000);
        assert!(s.over);
        assert!(!s.passage.as_ref().unwrap().checked);
        s.digest()
    };
    assert_eq!(run(), run());
}

#[test]
fn shadow_lost_and_regained() {
    let mut s = patrol(7);
    let at = s.middle(0);
    s.weather.cells.fill((at, 20.0));
    let wait = s.rules.rain.lose;
    steps(&mut s, wait);
    assert!(!s.passage.as_ref().unwrap().lost);
    s.step();
    assert!(s.passage.as_ref().unwrap().lost);
    s.weather.cells.fill((V::default(), 1.0));
    s.step();
    assert!(!s.passage.as_ref().unwrap().lost);
    let news: Vec<_> = s
        .events
        .iter()
        .map(|e| e.what)
        .filter(|e| matches!(e, What::Rain | What::LostSight | What::Shadow))
        .collect();
    assert_eq!(news, [What::Rain, What::LostSight, What::Shadow]);
}

#[test]
fn bombers_switch_targets_then_circle() {
    let mut s = patrol(7);
    let rules = Rc::get_mut(&mut s.rules).unwrap();
    rules.guns.flak = 0.0;
    rules.rain.growth = 0.0;
    s.weather.update(&s.rules, 0);
    let at = s.ships[0].body.at;
    s.turn_back(0, 0, at, v(1.0, 0.0), 3.0);
    let q = &mut s.raiders[0];
    q.fish = 1;
    q.away = 0;
    q.prey = Some(0);
    s.weather.active = 1;
    s.weather.cells[0] = (at, 0.1);
    s.strike();
    assert_eq!(s.raiders[0].prey, Some(1));
    s.weather.cells[0] = (at, 10.0);
    s.strike();
    assert_eq!(s.raiders[0].prey, None);
    assert_eq!(s.raiders[0].fish, 1);
    assert_eq!(s.raiders[0].away, 0);
    s.weather.active = 0;
    s.strike();
    assert!(s.raiders[0].prey.is_some());
}
