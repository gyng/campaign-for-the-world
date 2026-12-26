//! The rules of Campaign for Africa. No dependencies, no clock and no trigonometry, so a seed and a
//! list of commands give the same war on every machine.
// Goods and forces are small arrays side by side, which read best by index.
#![allow(clippy::needless_range_loop)]
mod air;
pub mod bombing;
pub mod brain;
pub mod catalog;
mod cheat;
mod command;
pub mod data;
mod digest;
pub mod event;
mod events;
mod fight;
pub mod fleet;
mod game;
pub mod guerrilla;
mod heli;
mod hex;
mod lines;
mod long;
pub mod loyalty;
mod map;
mod march;
pub mod open;
mod path;
pub mod purpose;
mod rail;
pub mod rear;
mod rng;
mod sealift;
mod ships;
pub mod skies;
pub mod squadron;
mod staff;
pub mod streets;
mod supply;
mod surround;
pub mod tunnel;
mod unit;
pub mod view;
mod weather;
pub mod wild;
pub mod works;

pub use air::Mission;
pub use cheat::Cheat;
pub use command::{Command, Refusal};
pub use events::{Event, Rolled, What};
pub use game::{Game, Outcome};
pub use map::{Map, Terrain};
pub use march::step_cost;
pub use supply::{Base, Column, Dump, Leg};
pub use unit::{Gait, Pace, Stance, State, Unit};
pub use weather::Sky;
