//! The door to the open sea. Another game than the one in `lib.rs`, with its own names, so that neither can touch the other.
use cna_sim::open::data::{Rules, BATTLES};
use cna_sim::open::view::{catalog, Views};
use cna_sim::open::{Order, Sea};
use std::cell::RefCell;

#[derive(Default)]
struct Host {
    sea: Option<Sea>,
    side: usize,
    views: Views,
    text: String,
}
thread_local!(static HOST: RefCell<Host> = RefCell::default());

/// A new day for this side. The names in the text do not change after it.
#[no_mangle]
pub extern "C" fn sea_start(seed: u32, side: i32) {
    sea_battle(seed, side, 0);
}
#[no_mangle]
pub extern "C" fn sea_battle(seed: u32, side: i32, battle: usize) {
    HOST.with_borrow_mut(|h| {
        let rules = Rules::battle(BATTLES[battle].0, &[])
            .expect("the numbers of the open sea are read by its tests");
        let sea = Sea::new(rules, seed);
        *h = Host {
            side: side.clamp(0, 1) as usize,
            views: Views::default(),
            text: catalog(&sea),
            sea: Some(sea),
        };
    });
}
#[no_mangle]
pub extern "C" fn sea_step(ticks: u32) {
    HOST.with_borrow_mut(|h| {
        if let Some(s) = &mut h.sea {
            (0..ticks).for_each(|_| s.step());
        }
    });
}
/// One order. 1 when it was taken.
#[no_mangle]
pub extern "C" fn sea_order(op: i32, who: i32, a: i32, b: i32, c: i32) -> i32 {
    HOST.with_borrow_mut(|h| {
        let side = h.side;
        let order = Order::read(op, who, a, b, c);
        let sea = h.sea.as_mut();
        order.zip(sea).is_some_and(|(o, s)| s.order(side, o)) as i32
    })
}
#[no_mangle]
pub extern "C" fn sea_digest() -> u32 {
    HOST.with_borrow(|h| h.sea.as_ref().map_or(0, Sea::digest))
}
#[no_mangle]
pub extern "C" fn sea_refresh() {
    HOST.with_borrow_mut(|h| {
        if let Some(s) = &h.sea {
            h.views.fill(s, h.side);
        }
    });
}
fn view<T>(which: i32, f: impl FnOnce(&Vec<f32>) -> T) -> T {
    HOST.with_borrow(|h| {
        let v = &h.views;
        let all = [
            &v.hud,
            &v.ships,
            &v.flights,
            &v.contacts,
            &v.raiders,
            &v.fish,
            &v.groups,
            &v.course,
            &v.decks,
            &v.events,
            &v.passage,
            &v.squalls,
        ];
        f(all[which as usize])
    })
}
#[no_mangle]
pub extern "C" fn sea_ptr(which: i32) -> *const f32 {
    view(which, |v| v.as_ptr())
}
#[no_mangle]
pub extern "C" fn sea_len(which: i32) -> usize {
    view(which, Vec::len)
}
#[no_mangle]
pub extern "C" fn sea_text() -> *const u8 {
    HOST.with_borrow(|h| h.text.as_ptr())
}
#[no_mangle]
pub extern "C" fn sea_text_len() -> usize {
    HOST.with_borrow(|h| h.text.len())
}
