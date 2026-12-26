//! Plays wars with nobody watching: `cna play 3` tells one, `cna sweep 12 fight.pace=0.4` counts many,
//! `cna skies 48` tells who had the sky and what it cost, `cna quarters 48` tells how the quarters of a city fell, `cna front 8` shows how far east the first side is over a long war, and `cna map` draws the ground. `cna sea 60` plays the open sea. `scenario=compass` on any of them picks another campaign, and `ruleset=1` other rules.
mod sea;

use cna_sim::data::{load, rules, theatres};
use cna_sim::{Command, Event, Game, What};
use std::sync::atomic::{AtomicU32, Ordering};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let (changes, words): (Vec<String>, Vec<String>) =
        args.into_iter().partition(|a| a.contains('='));
    let (scenes, changes): (Vec<String>, Vec<String>) = changes.into_iter().partition(|c| {
        ["scenario=", "ruleset=", "help="]
            .iter()
            .any(|n| c.starts_with(n))
    });
    // The open sea is a game of its own, with its own numbers.
    if words.first().is_some_and(|w| w == "sea") {
        if let Err(e) = sea::main(&words[1..], &changes) {
            eprintln!("{e}");
            std::process::exit(1);
        }
        return;
    }
    if let Err(e) = load(None, &changes) {
        eprintln!("{e}");
        std::process::exit(1);
    }
    let named = |what: &str| scenes.iter().rev().find_map(|s| s.strip_prefix(what));
    let keys: Vec<&str> = theatres()
        .flat_map(|t| t.scenarios.iter().map(|s| s.key.as_str()))
        .collect();
    let Some(scene) = named("scenario=").map_or(Some(0), |n| keys.iter().position(|k| *k == n))
    else {
        eprintln!("the scenarios are {}", keys.join(", "));
        std::process::exit(1);
    };
    let ruleset = named("ruleset=").and_then(|n| n.parse().ok()).unwrap_or(0);
    let help = named("help=").and_then(|n| n.parse().ok()).unwrap_or(0);
    let scene = (scene, ruleset, help);
    let number = |i: usize, or: u32| words.get(i).and_then(|w| w.parse().ok()).unwrap_or(or);
    match words.first().map_or("sweep", String::as_str) {
        "map" => draw(scene),
        "play" => tell(number(1, 1), scene),
        "sweep" => sweep(number(1, 16), scene),
        "front" => front(number(1, 8), scene),
        "skies" => air(number(1, 48), scene),
        "pace" => pace(number(1, 48), scene),
        "quarters" => quarters(number(1, 48), scene),
        "herds" => herds(number(1, 48), scene),
        "hearts" => hearts(number(1, 48), scene),
        "digest" => digests(number(1, 4), scene),
        _ => sweep(number(0, 16), scene),
    }
}

/// A campaign, a ruleset and the side with a handicap in its favour, from 1.
type Scene = (usize, usize, usize);

fn both(seed: u32, scene: Scene) -> Game {
    let mut g = Game::of(seed, scene.0, scene.1);
    g.help = scene.2;
    g.computer = [true, true];
    // With `IDLE=0` or `IDLE=1` before the command that side gives no orders. Who does nothing should seldom win.
    let idle = std::env::var("IDLE")
        .ok()
        .and_then(|s| s.parse::<usize>().ok());
    if let Some(on) = idle.and_then(|side| g.computer.get_mut(side)) {
        *on = false;
    }
    g
}

fn draw(scene: Scene) {
    let g = Game::of(1, scene.0, scene.1);
    let marks = [
        '~', '.', ':', '^', 'M', 's', 'm', 'd', '#', 'w', 'j', 'f', 'p', '%',
    ];
    for r in 0..g.map.grid.rows {
        let row = (0..g.map.grid.cols).map(|c| {
            let h = r * g.map.grid.cols + c;
            match (g.map.town(h), g.map.road[h] > 0, g.map.track[h] > 0) {
                (Some(_), ..) => 'O',
                (_, true, _) => '=',
                (_, _, true) => '-',
                _ => marks[g.map.terrain[h] as usize],
            }
        });
        println!(
            "{}{}",
            if r % 2 == 1 { " " } else { "" },
            row.map(|c| format!("{c} ")).collect::<String>()
        );
    }
}

fn say(g: &Game, e: &Event) -> Option<String> {
    let unit = |i: f32| {
        let u = &g.units[i as usize];
        rules().units[u.row].short.clone()
    };
    let at = {
        let near =
            (0..g.map.towns.len()).min_by_key(|&t| g.map.grid.distance(g.map.towns[t].hex, e.hex));
        near.map_or(String::new(), |t| rules().towns[t].1.name.clone())
    };
    let town = |i: f32| rules().towns[i as usize].1.name.clone();
    Some(match e.what {
        What::TownTaken => format!(
            "{} falls to {}",
            town(e.a),
            ["the Axis", "the Commonwealth"][e.b as usize]
        ),
        What::Arrived => format!("{} arrives at {at}", unit(e.a)),
        What::Destroyed => format!("{} is destroyed near {at}", unit(e.a)),
        What::Surrendered => format!("{} surrenders near {at}", unit(e.a)),
        What::NoFuel => format!("{} is out of fuel near {at}", unit(e.a)),
        What::NoAmmo => format!("{} is out of ammunition near {at}", unit(e.a)),
        What::NoWater => format!("{} has no water near {at}", unit(e.a)),
        What::NoFood => format!("{} has no food near {at}", unit(e.a)),
        What::NoPasta => format!("{} has no pasta near {at}", unit(e.a)),
        What::Wavering => format!("{} is wavering near {at}", unit(e.a)),
        What::DumpTaken => format!("a dump is taken near {at}"),
        What::DumpFounded => format!("side {} opens a dump near {at}", e.side),
        What::SeaFight => {
            let name = |i: f32| &rules().squadrons[g.squadrons[i as usize].row].name;
            format!("{} fires at {} near {at}", name(e.a), name(e.b))
        }
        What::Cut | What::Robbed => {
            let name = &rules().bands[g.bands[e.a as usize].row].name;
            format!("{} {:?} near {at}", name, e.what)
        }
        What::ShipsLost => {
            let row = &rules().squadrons[g.squadrons[e.a as usize].row];
            let how = if e.b > 0.0 { "leaves" } else { "is sunk" };
            format!("{} {how} near {at}", row.name)
        }
        What::Quit => format!("{} has had enough near {at}", unit(e.a)),
        What::Jammed => format!("the gun of {} jams near {at}", unit(e.a)),
        What::Happened => rules().happenings[e.a as usize].tell.clone(),
        What::ShipsIn => format!("ships land {:.0} t, {:.0} t sunk", e.a, e.b),
        _ => return None,
    })
}

fn tell(seed: u32, scene: Scene) {
    let mut g = both(seed, scene);
    let mut stage = u32::MAX;
    while g.over.is_none() {
        if g.stage() != stage {
            stage = g.stage();
            println!(
                "--- stage {stage}  trucks {:.0}/{:.0}",
                g.trucks[0], g.trucks[1]
            );
            if g.helis(0) + g.helis(1) > 0.0 {
                println!(
                    "     helicopters {:.1}/{:.1}  share needed {:.1?}  {:?}",
                    g.helis(0),
                    g.helis(1),
                    g.heli_need,
                    g.sky
                );
            }
            for side in 0..2 {
                let m = &g.plans.minds[side];
                println!(
                    "     side {side} {:?}: can send {:.0}, knows of {:.0}, asks for {:.0}",
                    m.mood, m.free, m.known, m.dare
                );
            }
            if g.air_war() {
                let s = &g.skies;
                let hit: f32 = g.units.iter().map(|u| u.bombed).sum();
                println!(
                    "     air: defences {:.0?}  mending {:.2?}  jobs {:?}  targets {:?}  a stage {:.3}/{:.3}  units bombed {hit:.2}",
                    s.flak, s.mending, g.air, s.target, g.bomb_harm(0), g.bomb_harm(1)
                );
            }
            if g.aloft.on {
                skies(&g);
            }
            for (i, u) in g.units.iter().enumerate().filter(|(_, u)| !u.gone) {
                let near = (0..g.map.towns.len())
                    .min_by_key(|&t| g.map.grid.distance(g.map.towns[t].hex, u.hex));
                println!(
                    "  {i:2} {:8} {:16} {:>3.0}% coh {:>5.1} f{:.1} a{:.1} s{:.1} w{:.1} {:?} dump {:?}",
                    rules().units[u.row].short,
                    near.map_or("", |t| &rules().towns[t].1.name),
                    u.points() / u.full_points() * 100.0,
                    u.cohesion,
                    u.has(0),
                    u.has(1),
                    u.has(2),
                    u.has(3),
                    u.state,
                    u.dump
                );
            }
            for (i, d) in g
                .dumps
                .iter()
                .enumerate()
                .filter(|(_, d)| !d.gone && d.units > 0)
            {
                println!("     dump {i} {:?} side {} goods {:.0?} through {:.0?} want {} far {:.0} from {:?}", d.base, d.side, d.goods, d.through, d.want, d.far, d.source);
            }
        }
        if g.tick % 300 == 1 {
            for (i, s) in g.squadrons.iter().enumerate().filter(|(_, s)| !s.gone) {
                let near = (0..g.map.towns.len())
                    .min_by_key(|&t| g.map.grid.distance(g.map.towns[t].hex, s.hex));
                let r = &rules().squadrons[s.row];
                println!(
                    "     ship {i} {:4} {:?} port {} near {} hull {:.0}/{:.0} wait {:.0}{}",
                    r.short,
                    s.task,
                    s.in_port,
                    near.map_or("?", |t| rules().towns[t].1.name.as_str()),
                    s.hull,
                    r.hull,
                    s.wait,
                    if g.engaged(i) { " FIGHTS" } else { "" }
                );
            }
        }
        g.step();
        for e in &g.events {
            if let Some(line) = say(&g, e) {
                println!("{:5.1} {line}", g.stage() as f32 + g.stage_part());
            }
        }
    }
    println!("over: {:?}", g.over);
}

/// The aircraft of both sides, their jobs and targets, and where they are.
fn skies(g: &Game) {
    for side in 0..2 {
        let w = &g.aloft.sides[side];
        let near = g.map.grid.at(g.aloft.front.0, g.aloft.front.1).unwrap_or(0);
        let work: Vec<f32> = [1, 2, 3, 4, 5]
            .map(|j| {
                let job = [
                    cna_sim::Mission::Strike,
                    cna_sim::Mission::Roads,
                    cna_sim::Mission::Ports,
                    cna_sim::Mission::Sea,
                    cna_sim::Mission::Recon,
                ][j - 1];
                g.wings_at(side, job, near)
            })
            .to_vec();
        println!(
            "     air {side}: {:.0?} of {:.0?}  lost {:.0?}  sky {:.2}  tenths {:?}  wings at the front {work:.1?}  targets {:?}  behind {:.0?}",
            g.aloft.have(side),
            w.full,
            w.lost,
            g.sky_over(side, near),
            g.air[side],
            w.tasks.iter().map(|t| (t.aim, t.at)).collect::<Vec<_>>(),
            w.rear
        );
        let mine = g.aloft.fields.iter().filter(|f| f.side == side);
        let there = mine.filter(|f| f.there.iter().sum::<f32>() >= 1.0);
        let list: Vec<String> = there
            .map(|f| {
                let name = &rules().airfields[f.row].name;
                format!("{name} {:.0?} fit {:.1}", f.there, f.fit)
            })
            .collect();
        println!("       {}", list.join(", "));
    }
}

/// What the air war comes to over many wars: the sky at the front, the aircraft of each side, the share of them lost in a day by
/// cause (fights, guns, on the ground, wear), and the wings that help in fights.
fn air(n: u32, scene: Scene) {
    let runs = many(n, |seed| {
        let mut g = both(seed, scene);
        let (mut rows, mut stage) = (vec![], u32::MAX);
        while g.over.is_none() {
            if g.stage() != stage {
                stage = g.stage();
                let near = g.map.grid.at(g.aloft.front.0, g.aloft.front.1).unwrap_or(0);
                let mut row = vec![g.sky_over(0, near)];
                for side in 0..2 {
                    row.extend(g.aloft.have(side));
                    row.extend(g.aloft.sides[side].lost);
                    row.push(g.wings_at(side, cna_sim::Mission::Strike, near));
                }
                rows.push(row);
            }
            g.step();
        }
        (rows, g.days())
    });
    let days = runs.first().map_or(1.0, |r| r.1);
    println!("stage  sky | fighters bombers  lost a day: fights guns ground wear  strike | the same for the second side");
    let long = runs.iter().map(|r| r.0.len()).max().unwrap_or(0);
    let every = (long / 14).max(1);
    let mean = |i: usize, k: usize| {
        let there: Vec<f32> = runs
            .iter()
            .filter_map(|r| r.0.get(i))
            .map(|r| r[k])
            .collect();
        there.iter().sum::<f32>() / there.len().max(1) as f32
    };
    for i in (0..long.saturating_sub(every)).step_by(every) {
        let mut line = format!("{i:4}  {:.2}", mean(i, 0));
        for side in 0..2 {
            let k = 1 + side * 7;
            let all = mean(i, k) + mean(i, k + 1);
            line += &format!(" | {:4.0} {:4.0} ", mean(i, k), mean(i, k + 1));
            for cause in 2..6 {
                let lost = mean(i + every, k + cause) - mean(i, k + cause);
                line += &format!(" {:4.2}%", lost / all / days / every as f32 * 100.0);
            }
            line += &format!("  {:4.1}", mean(i, k + 6));
        }
        println!("{line}");
    }
}

/// The furthest forward town of worth that the first side holds, every tenth of the war, with both sides' strength.
fn front(n: u32, scene: Scene) {
    for seed in 1..=n {
        let mut g = both(seed, scene);
        let every = (g.scene().stages / 16).max(1);
        let (mut line, mut stage) = (String::new(), u32::MAX);
        while g.over.is_none() {
            if g.stage() != stage {
                stage = g.stage();
                if stage.is_multiple_of(every) {
                    let force = |side: usize| {
                        let mine = g.units.iter().filter(|u| !u.gone && u.side == side);
                        mine.map(|u| u.points()).sum::<f32>()
                    };
                    let held = (0..g.owner.len())
                        .filter(|&t| g.owner[t] == 0 && g.map.towns[t].worth >= 1.0);
                    let at = |t: usize| g.map.grid.centre(g.map.towns[t].hex).0;
                    let most = held.max_by(|&a, &b| at(a).total_cmp(&at(b)));
                    let name = most.map_or("-", |t| rules().towns[t].0.as_str());
                    line += &format!(
                        " {stage}:{name:.6} {:.0}/{:.0} t{:.0}/{:.0} |",
                        force(0),
                        force(1),
                        g.trucks[0],
                        g.trucks[1]
                    );
                }
            }
            g.step();
        }
        println!(
            "seed {seed:2} {:+} at {}{line}",
            g.over.unwrap_or(0),
            g.stage()
        );
    }
}

/// For a war with animals: the wheat that is left, the points of animals, the rounds that the other side still has, and how many
/// mobs have left, at the start of each stage.
fn herds(n: u32, scene: Scene) {
    let runs = many(n, |seed| {
        let mut g = both(seed, scene);
        let (mut rows, mut stage, mut quit) = (vec![], u32::MAX, 0.0);
        loop {
            if g.stage() != stage || g.over.is_some() {
                stage = g.stage();
                let there = |side: usize| g.units.iter().filter(move |u| !u.gone && u.side == side);
                let points: f32 = there(1).map(|u| u.points()).sum();
                let mobs = there(1).count() as f32;
                let dumps: f32 = g.dumps.iter().map(|d| d.goods[1]).sum();
                let rounds = dumps + there(0).map(|u| u.stock[1]).sum::<f32>();
                rows.push([g.harvest(), points, mobs, rounds, quit]);
            }
            if g.over.is_some() {
                return rows;
            }
            g.step();
            quit += g.events.iter().filter(|e| e.what == What::Quit).count() as f32;
        }
    });
    println!("stage  wheat (10th to 90th)   points  mobs  rounds  left");
    for i in 0..runs.iter().map(Vec::len).max().unwrap_or(0) {
        let there: Vec<_> = runs.iter().filter_map(|r| r.get(i)).collect();
        let mean = |k: usize| there.iter().map(|v| v[k]).sum::<f32>() / there.len() as f32;
        let mut wheat: Vec<f32> = there.iter().map(|v| v[0]).collect();
        wheat.sort_by(f32::total_cmp);
        let at = |share: f32| wheat[((wheat.len() - 1) as f32 * share) as usize];
        println!(
            "{i:4}   {:.2} ({:.2} to {:.2})     {:6.1} {:5.1} {:7.1} {:5.1}",
            mean(0),
            at(0.1),
            at(0.9),
            mean(1),
            mean(2),
            mean(3),
            mean(4)
        );
    }
}

/// For a war about whom the people are for: how many of them are for the first side, what is left of the patience at home, the men
/// that it has lost, the harm that each side has done, the forces, the helicopters and the towns, at the start of each stage.
fn hearts(n: u32, scene: Scene) {
    let runs = many(n, |seed| {
        let mut g = both(seed, scene);
        let (mut rows, mut stage) = (vec![], u32::MAX);
        loop {
            if g.stage() != stage || g.over.is_some() {
                stage = g.stage();
                let force = |side: usize| {
                    let there = g.units.iter().filter(move |u| !u.gone && u.side == side);
                    there.map(|u| u.points()).sum::<f32>()
                };
                let held = g.owner.iter().filter(|&&o| o == 0).count() as f32;
                let h = &g.hearts;
                rows.push([
                    h.mood(0),
                    h.patience,
                    h.lost,
                    h.harm[0],
                    h.harm[1],
                    force(0),
                    force(1),
                    g.helis(0),
                    held,
                ]);
            }
            if g.over.is_some() {
                return (rows, g.owner.clone(), g.hearts.support.clone());
            }
            g.step();
        }
    });
    // The names are those of this war, and not of the first in the list.
    let _ = Game::of(1, scene.0, scene.1);
    println!("stage  people  patience  lost  harm  force  helis  towns");
    let rows = |i: usize| runs.iter().filter_map(move |r| r.0.get(i));
    for i in 0..runs.iter().map(|r| r.0.len()).max().unwrap_or(0) {
        let mean = |k: usize| rows(i).map(|v| v[k]).sum::<f32>() / rows(i).count() as f32;
        println!(
            "{i:4}   {:.2}  {:.2}  {:6.1}  {:6.0}/{:<6.0} {:4.0}/{:<4.0} {:3.0} {:4.1}",
            mean(0),
            mean(1),
            mean(2),
            mean(3),
            mean(4),
            mean(5),
            mean(6),
            mean(7),
            mean(8)
        );
    }
    let spread = |k: usize| {
        let mut all: Vec<f32> = runs
            .iter()
            .filter_map(|r| r.0.last().map(|v| v[k]))
            .collect();
        all.sort_by(f32::total_cmp);
        [0.1, 0.25, 0.5, 0.75, 0.9].map(|p| all[((all.len() - 1) as f32 * p) as usize])
    };
    println!(
        "at the end, from the 10th to the 90th in a hundred: people {:.2?}, patience {:.2?}",
        spread(0),
        spread(1)
    );
    let share = |t: usize| {
        let held = runs.iter().filter(|r| r.1[t] == 0).count();
        held as f32 / runs.len() as f32
    };
    let towns =
        (0..rules().towns.len()).map(|t| format!("{} {:.0}", rules().towns[t].0, share(t) * 100.0));
    println!(
        "held at the end, in percent: {}",
        towns.collect::<Vec<_>>().join(", ")
    );
    let own = rules().districts.iter().enumerate().map(|(i, d)| {
        let mean = runs.iter().filter_map(|r| r.2.get(i)).sum::<f32>() / runs.len() as f32;
        format!("{} {mean:.2}", d.key)
    });
    println!("people at the end: {}", own.collect::<Vec<_>>().join(", "));
}

/// When the first side first takes each town of worth, in days from the start, and how alive the war is on the way: to
/// hold against what really happened. A town that falls in fewer than a tenth of the wars is left out. With `SIDE=1` it is
/// the second side that takes them.
fn pace(n: u32, scene: Scene) {
    let who = if var("SIDE") == "1" { 1.0 } else { 0.0 };
    let runs = many(n, |seed| {
        let mut g = both(seed, scene);
        let day = g.days();
        let mut first = vec![f32::NAN; g.owner.len()];
        let mut back = 0;
        let mut weeks: Vec<[f32; 4]> = vec![];
        while g.over.is_none() {
            g.step();
            let now = (g.stage() as f32 + g.stage_part()) * day;
            let week = (now / day.max(7.0)) as usize;
            if weeks.len() <= week {
                weeks.resize(week + 1, [0.0; 4]);
                for u in g.units.iter().filter(|u| !u.gone) {
                    weeks[week][u.side] += u.points();
                }
            }
            for e in &g.events {
                match e.what {
                    What::Round => weeks[week][2] += 1.0,
                    What::TownTaken if e.b == who => {
                        let t = e.a as usize;
                        weeks[week][3] += 1.0;
                        if first[t].is_nan() {
                            first[t] = now;
                        }
                    }
                    What::TownTaken => back += 1,
                    _ => {}
                }
            }
        }
        (g.over.unwrap_or(0), first, back, weeks)
    });
    let g = both(1, scene);
    let mut rows: Vec<(f32, String)> = vec![];
    for t in (0..g.owner.len()).filter(|&t| g.map.towns[t].worth >= 1.0) {
        let mut days: Vec<f32> = runs
            .iter()
            .map(|r| r.1[t])
            .filter(|d| !d.is_nan())
            .collect();
        if days.len() * 10 < runs.len().max(10) {
            continue;
        }
        days.sort_by(f32::total_cmp);
        let at = |share: f32| days[((days.len() - 1) as f32 * share) as usize];
        let share = days.len() * 100 / runs.len();
        rows.push((
            at(0.5),
            format!(
                "{:12} day {:5.1}  ({:.0} to {:.0})  in {share}% of wars",
                rules().towns[t].0,
                at(0.5),
                at(0.1),
                at(0.9)
            ),
        ));
    }
    rows.sort_by(|a, b| a.0.total_cmp(&b.0));
    rows.iter().for_each(|r| println!("{}", r.1));
    println!("week   force          rounds  towns taken by that side");
    for w in 0..runs.iter().map(|r| r.3.len()).max().unwrap_or(0) {
        let there: Vec<_> = runs.iter().filter_map(|r| r.3.get(w)).collect();
        let mean = |i: usize| there.iter().map(|v| v[i]).sum::<f32>() / there.len() as f32;
        println!(
            "{:3} {:6.0} {:6.0} {:9.0} {:6.1}",
            w + 1,
            mean(0),
            mean(1),
            mean(2),
            mean(3)
        );
    }
    let count = |v: i32| runs.iter().filter(|r| r.0 == v).count();
    let back = runs.iter().map(|r| r.2).sum::<usize>() as f32 / runs.len() as f32;
    println!(
        "{}: from +3 to -3 {:?}. Towns taken by the other side: {back:.1} a war",
        keys(scene.0),
        [3, 2, 1, -1, -2, -3].map(count)
    );
}

/// The fights for the quarters of a city: the rounds for each, how often it fell, whether all its defenders were cut off then,
/// and how long it had been fought for.
fn quarters(n: u32, scene: Scene) {
    /// The town, the side that took it or 2 while it still held at the end, the stages since the first round, and
    /// whether it was cut off.
    type Fall = (usize, usize, f32, bool);
    let runs = many(n, |seed| {
        let mut g = both(seed, scene);
        let towns = g.owner.len();
        let (mut rounds, mut since, mut shut) =
            (vec![0u32; towns], vec![None; towns], vec![false; towns]);
        let mut falls: Vec<Fall> = vec![];
        while g.over.is_none() {
            for (t, shut) in shut.iter_mut().enumerate() {
                let hex = g.map.towns[t].hex;
                if g.quarter(hex).is_some() {
                    let mut there = g
                        .units
                        .iter()
                        .filter(|u| !u.gone && u.hex == hex)
                        .peekable();
                    // On the tick when it falls nobody may be left there, and what was true before still counts.
                    if there.peek().is_some() {
                        *shut = there.all(|u| u.ringed);
                    }
                }
            }
            g.step();
            let now = g.stage() as f32 + g.stage_part();
            for e in &g.events {
                if e.what == What::Round {
                    if let Some(t) = g.quarter(e.hex) {
                        rounds[t] += 1;
                        since[t].get_or_insert(now);
                    }
                } else if e.what == What::TownTaken {
                    let t = e.a as usize;
                    if let Some(from) = since[t].take() {
                        falls.push((t, e.b as usize, now - from, shut[t]));
                    }
                }
            }
        }
        let end = g.stage() as f32 + g.stage_part();
        let open = (0..towns).filter_map(|t| since[t].map(|from| (t, 2, end - from, shut[t])));
        falls.extend(open);
        (rounds, falls)
    });
    let g = both(1, scene);
    let day = g.days();
    let half = |mut all: Vec<f32>| {
        all.sort_by(f32::total_cmp);
        all.get(all.len() / 2).copied().unwrap_or(0.0) * day
    };
    println!("days are from the first round, the one in the middle of all. A war in which it held is one more fight");
    let mut all = 0;
    for t in (0..g.owner.len()).filter(|&t| g.quarter(g.map.towns[t].hex).is_some()) {
        let rounds: u32 = runs.iter().map(|r| r.0[t]).sum();
        all += rounds;
        let mine = || runs.iter().flat_map(|r| &r.1).filter(move |f| f.0 == t);
        let fell = |side: usize| mine().filter(move |f| f.1 == side);
        let days = |cut: bool| {
            half(
                mine()
                    .filter(|f| f.1 < 2 && f.3 == cut)
                    .map(|f| f.2)
                    .collect(),
            )
        };
        let cut = mine().filter(|f| f.1 < 2 && f.3).count();
        println!(
            "{:14} streets {}  rounds {:5.1} a war  fell to the first side {:3}, to the second {:3}, held {:3}  cut off {cut:3} of {:3}  days open {:4.1}, cut off {:4.1}",
            rules().towns[t].0,
            g.map.towns[t].streets,
            rounds as f32 / runs.len() as f32,
            fell(0).count(),
            fell(1).count(),
            fell(2).count(),
            mine().filter(|f| f.1 < 2).count(),
            days(false),
            days(true),
        );
    }
    println!(
        "{}: {:.1} rounds for quarters in a war",
        keys(scene.0),
        all as f32 / runs.len() as f32
    );
}

/// What one war came to.
struct Run {
    over: i32,
    stage: u32,
    rounds: u32,
    /// Those of them that were fought for a quarter of a city.
    streets: u32,
    lost: u32,
    /// Points of men that ships took away.
    away: f32,
    gave: u32,
    dry: u32,
    /// When a town last changed hands, and how many times one did.
    last: f32,
    taken: u32,
    held: Vec<&'static str>,
}

fn var(name: &str) -> String {
    std::env::var(name).unwrap_or_default()
}
fn war(seed: u32, scene: Scene) -> Run {
    let mut g = both(seed, scene);
    let mut streets = 0;
    let (mut rounds, mut lost, mut gave, mut dry, mut taken, mut last) = (0, 0, 0, 0, 0, 0.0);
    // GENERAL=side:sort,... with the numbers of `General::decode`.
    for (side, sort) in var("GENERAL").split(',').filter_map(|s| s.split_once(':')) {
        let (side, sort) = (side.parse().unwrap(), sort.parse().unwrap());
        g.command(2, Command::General { side, sort }).unwrap();
    }
    while g.over.is_none() {
        g.step();
        for e in &g.events {
            match e.what {
                What::Round => {
                    rounds += 1;
                    streets += g.quarter(e.hex).is_some() as u32;
                }
                What::Destroyed => lost += 1,
                What::Surrendered => gave += 1,
                What::NoFuel | What::NoAmmo | What::NoWater | What::NoFood | What::NoPasta => {
                    dry += 1
                }
                What::TownTaken => {
                    taken += 1;
                    last = g.stage() as f32 + g.stage_part();
                }
                _ => {}
            }
        }
    }
    let towns = rules().towns.iter().zip(&g.map.towns);
    Run {
        over: g.over.unwrap_or(0),
        stage: g.stage(),
        rounds,
        streets,
        lost,
        away: g.away().iter().sum(),
        gave,
        dry,
        last,
        taken,
        held: towns
            .filter(|((k, _), t)| t.worth >= 2.0 && g.holds(k) == 0)
            .map(|((k, _), _)| k.as_str())
            .collect(),
    }
}

fn keys(scene: usize) -> &'static str {
    let mut all = theatres().flat_map(|t| &t.scenarios);
    all.nth(scene).map_or("", |s| s.key.as_str())
}

/// The digest of each war at its end, to see whether a change to the rules changed a campaign.
fn digests(n: u32, scene: Scene) {
    let ends = many(n, |seed| {
        let mut g = both(seed, scene);
        while g.over.is_none() {
            g.step();
        }
        g.digest()
    });
    let ends = ends.iter().map(|d| format!("{d:08x}")).collect::<Vec<_>>();
    println!("{} {} {}", keys(scene.0), scene.1, ends.join(" "));
}

/// Plays `n` wars on half the cores, so the computer stays usable. `HANDS=6` says how many at once.
fn many<T: Send>(n: u32, play: impl Fn(u32) -> T + Sync) -> Vec<T> {
    let next = AtomicU32::new(1);
    let from: u32 = std::env::var("FROM").map_or(0, |v| v.parse().unwrap());
    let half = std::thread::available_parallelism().map_or(1, |c| c.get().div_ceil(2));
    let hands = var("HANDS").parse().unwrap_or(half);
    let mut runs: Vec<(u32, T)> = std::thread::scope(|s| {
        let work = || {
            let seeds = std::iter::repeat_with(|| next.fetch_add(1, Ordering::Relaxed));
            seeds
                .take_while(|&seed| seed <= n)
                .map(|seed| (seed, play(seed + from)))
                .collect::<Vec<_>>()
        };
        let all: Vec<_> = (0..hands).map(|_| s.spawn(work)).collect();
        all.into_iter()
            .flat_map(|h| h.join().expect("a war crashed"))
            .collect()
    });
    runs.sort_by_key(|r| r.0);
    runs.into_iter().map(|r| r.1).collect()
}

fn sweep(n: u32, scene: Scene) {
    let start = std::time::Instant::now();
    let runs = many(n, |seed| war(seed, scene));
    for (seed, r) in (1..).zip(&runs) {
        println!(
            "seed {seed:3} result {:+} at {:2}  rounds {:4} streets {:4} destroyed {:2} surrendered {:2} shortages {:3} towns {:2} last {:4.1}  Axis holds {}{}",
            r.over, r.stage, r.rounds, r.streets, r.lost, r.gave, r.dry, r.taken, r.last, r.held.join(" "),
            if r.away > 0.0 { format!(". Away {:.0}", r.away) } else { String::new() }
        );
    }
    let count = |v: i32| runs.iter().filter(|r| r.over == v).count();
    println!(
        "{}: the Axis won {} of {n} in {:.1} s. Results from +3 to -3: {:?}",
        keys(scene.0),
        runs.iter().filter(|r| r.over > 0).count(),
        start.elapsed().as_secs_f32(),
        [3, 2, 1, -1, -2, -3].map(count)
    );
}
