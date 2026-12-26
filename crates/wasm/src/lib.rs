//! The browser's door into the sim. Numbers in, pointers out. No rules live here.
mod sea;

use cna_sim::catalog::catalog;
use cna_sim::data::load;
use cna_sim::view::Views;
use cna_sim::{Command, Game};
use std::cell::RefCell;

#[derive(Default)]
struct Host {
    game: Option<Game>,
    /// The side the screen belongs to.
    side: usize,
    views: Views,
    route: Vec<f32>,
    odds: Vec<f32>,
    advice: Vec<f32>,
    text: String,
    typed: Vec<u8>,
}
thread_local!(static HOST: RefCell<Host> = RefCell::default());

fn with<T>(f: impl FnOnce(&mut Game) -> T) -> T {
    HOST.with_borrow_mut(|h| f(h.game.get_or_insert_with(|| Game::new(1))))
}

/// `side` is the player's, and the computer runs the other one. With 2 it runs both, and the player watches.
/// `scenario` is a row of the catalog's `scenarios`, and `ruleset` one of its `rulesets`. A campaign in another
/// theatre has another map, so ask for the catalog again. The war itself is the same whatever `side` is.
#[no_mangle]
pub extern "C" fn start(seed: u32, side: i32, scenario: i32, ruleset: i32) {
    HOST.with_borrow_mut(|h| {
        let mut g = Game::of(seed, scenario.max(0) as usize, ruleset.max(0) as usize);
        h.side = (side as usize).min(2);
        g.computer = [h.side != 0, h.side != 1];
        h.game = Some(g);
    });
}
/// Gives a side a handicap in its favour, counted from 1. Call it right after `start`, for it is part of the war.
#[no_mangle]
pub extern "C" fn handicap(side: i32) {
    with(|g| g.help = side.clamp(0, 2) as usize);
}
/// Hands a side to the computer, or takes it back.
#[no_mangle]
pub extern "C" fn computer(side: i32, on: i32) {
    with(|g| {
        if let Some(c) = g.computer.get_mut(side as usize) {
            *c = on > 0;
        }
    });
}
#[no_mangle]
pub extern "C" fn step() {
    with(Game::step);
}
/// One number for the whole war, not only what one side sees. Two clients in step get the same.
#[no_mangle]
pub extern "C" fn digest() -> u32 {
    with(|g| g.digest())
}
/// Zero when done, or a row of `refusals`.
#[no_mangle]
pub extern "C" fn command(side: i32, op: i32, a: i32, b: i32) -> i32 {
    with(|g| {
        Command::decode(op, a, b).map_or(1, |c| {
            g.command(side as usize, c)
                .map_or_else(|r| r as i32, |()| 0)
        })
    })
}
/// Fills `route` with the hexes a unit would take, then the effort it would cost, last. By sea that is the stages it takes,
/// below zero.
#[no_mangle]
pub extern "C" fn plan(unit: i32, to: i32) {
    HOST.with_borrow_mut(|h| {
        h.route.clear();
        let Some(g) = &h.game else { return };
        let Some(u) = g.units.get(unit as usize) else {
            return;
        };
        let to = to as usize;
        if to >= g.map.grid.len() || !g.firm(to) {
            return;
        }
        if let Some((way, stages)) = g.sailing(unit as usize, to) {
            h.route.extend(way.iter().map(|&x| x as f32));
            h.route.push(-stages);
        } else if let Some((way, stages)) = g.below(unit as usize, to) {
            h.route.extend(way.iter().map(|&x| x as f32));
            h.route.push(-stages);
        } else if let Some(way) = g.route(unit as usize, u.hex, to) {
            let effort: f32 = way
                .windows(2)
                .map(|p| g.step_effort(u.gait(), p[0], p[1]))
                .sum();
            h.route.extend(way.iter().map(|&x| x as f32));
            h.route.push(effort);
        }
    });
}
/// Fills `advice` with what the computer would do now in the player's place, laid out like the view `mind`.
#[no_mangle]
pub extern "C" fn advise() {
    HOST.with_borrow_mut(|h| {
        h.advice.clear();
        let Some(g) = h.game.as_ref().filter(|g| h.side < 2 && g.over.is_none()) else {
            return;
        };
        let m = g.advise(h.side);
        cna_sim::view::mind(&mut h.advice, g, h.side, &m);
    });
}
/// Fills `odds` with what tips an attack by one unit, and those already on the way, on a hex it can see.
#[no_mangle]
pub extern "C" fn weigh(unit: i32, hex: i32) {
    HOST.with_borrow_mut(|h| {
        h.odds.clear();
        let Host {
            game: Some(g),
            side,
            ..
        } = h
        else {
            return;
        };
        let (unit, hex) = (unit as usize, hex as usize);
        if hex >= g.map.grid.len()
            || *side > 1
            || !g.sight[*side][hex]
            || !g.enemy_on(hex, *side)
            || unit >= g.units.len()
        {
            return;
        }
        let sent = |i: usize| {
            i == unit
                || (!g.units[i].gone && g.units[i].side == *side && g.units[i].goal == Some(hex))
        };
        let from: Vec<usize> = (0..g.units.len()).filter(|&i| sent(i)).collect();
        let o = g.forecast(&from, hex, *side);
        h.odds.extend([
            o.attack,
            o.defence,
            o.ground,
            o.dug,
            o.spirit,
            o.size,
            o.air,
            o.total,
            from.len() as f32,
        ]);
    });
}

/// Refreshes every view. Read `view_ptr` and `view_len` after it: the buffers can move.
#[no_mangle]
pub extern "C" fn refresh() {
    HOST.with_borrow_mut(|h| {
        let Host {
            game: Some(g),
            views,
            side,
            ..
        } = h
        else {
            return;
        };
        views.write(g, *side);
    });
}
fn view<T>(which: i32, f: impl FnOnce(&Vec<f32>) -> T) -> T {
    HOST.with_borrow(|h| {
        let v = &h.views;
        let all = [
            &v.units,
            &v.dumps,
            &v.columns,
            &v.battles,
            &v.towns,
            &v.hud,
            &v.events,
            &h.route,
            &h.odds,
            &v.history,
            &v.film,
            &v.mind,
            &h.advice,
            &v.things,
            &v.rounds,
            &v.ships,
            &v.airfields,
            &v.targets,
        ];
        f(all[which as usize])
    })
}
#[no_mangle]
pub extern "C" fn view_ptr(which: i32) -> *const f32 {
    view(which, |v| v.as_ptr())
}
#[no_mangle]
pub extern "C" fn view_len(which: i32) -> usize {
    view(which, Vec::len)
}
/// A byte for each hex: 0 terrain, 1 road, 2 track, 3 rail, 4 what this side sees, 5 what its dumps reach, 8 who has the sky.
#[no_mangle]
pub extern "C" fn layer_ptr(which: i32) -> *const u8 {
    HOST.with_borrow_mut(|h| {
        let Host {
            game: Some(g),
            views,
            side,
            ..
        } = h
        else {
            return std::ptr::null();
        };
        match which {
            0 => g.map.terrain.as_ptr().cast(),
            1 => g.map.road.as_ptr(),
            2 => g.map.track.as_ptr(),
            3 => g.map.rail.as_ptr(),
            5 => views.fed.as_ptr(),
            6 => g.map.from_sea.as_ptr(),
            7 => g.map.stream.as_ptr(),
            8 => {
                g.sky_layer(*side % 2, &mut views.sky);
                views.sky.as_ptr()
            }
            _ => views.sight.as_ptr(),
        }
    })
}
/// Room for the client to write this many bytes of text into, for `load_rules`.
#[no_mangle]
pub extern "C" fn text_room(len: usize) -> *mut u8 {
    HOST.with_borrow_mut(|h| {
        h.typed = vec![0; len];
        h.typed.as_mut_ptr()
    })
}
/// Takes the rules written there. Zero when done, or the length of what is wrong, which is at `text_ptr`.
#[no_mangle]
pub extern "C" fn load_rules() -> usize {
    HOST.with_borrow_mut(|h| {
        let text = String::from_utf8_lossy(&h.typed);
        h.text = load(Some(&text), &[]).err().unwrap_or_default();
        h.text.len()
    })
}
#[no_mangle]
pub extern "C" fn text_ptr() -> *const u8 {
    HOST.with_borrow(|h| h.text.as_ptr())
}
#[no_mangle]
pub extern "C" fn catalog_ptr() -> *const u8 {
    let text = with(|g| catalog(g));
    HOST.with_borrow_mut(|h| {
        h.text = text;
        h.text.as_ptr()
    })
}
#[no_mangle]
pub extern "C" fn catalog_len() -> usize {
    HOST.with_borrow(|h| h.text.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Plays a while, looking at the war as this client would, and gives back its digests.
    fn play(side: i32, computers: [i32; 2]) -> Vec<u32> {
        start(5, side, 0, 0);
        let mut all = vec![digest()];
        computer(0, computers[0]);
        computer(1, computers[1]);
        for tick in 0..3000 {
            step();
            refresh();
            plan(0, 3000 + tick % 900);
            weigh(0, 3000);
            if tick % 500 == 0 {
                all.push(digest());
            }
        }
        all
    }

    #[test]
    fn the_war_is_the_same_for_every_client() {
        // Each thread is a client of its own.
        let client = |side, computers| std::thread::spawn(move || play(side, computers));
        let wars = [[1, 1], [0, 0], [1, 0]].map(|c| [0, 1, 2].map(|side| client(side, c)));
        for war in wars {
            let [first, second, third] = war.map(|t| t.join().unwrap());
            assert!(first.windows(2).all(|d| d[0] != d[1]));
            assert_eq!(first, second);
            assert_eq!(first, third);
        }
    }

    #[test]
    fn a_computer_turned_off_gives_no_orders() {
        for side in 0..2 {
            start(5, 2, 0, 0);
            computer(side, 0);
            for _ in 0..3000 {
                step();
                with(|g| {
                    let mut mine = g.units.iter().filter(|u| u.side == side as usize);
                    // Units that were beaten can still fall back, but nobody sent them anywhere.
                    assert!(mine.all(|u| u.order.is_none() && u.goal.is_none()));
                });
            }
        }
    }
}
