//! Reads the part of TOML the data files use: tables, numbers, strings, booleans and arrays.
//! Strict on purpose. A key nobody reads is a mistake, so it is an error that names its row.
use std::cell::RefCell;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, PartialEq)]
pub enum Val {
    Num(f32),
    Text(String),
    Flag(bool),
    List(Vec<Val>),
}

/// One table with its defaults filled in.
pub struct Table<'a> {
    name: String,
    rows: BTreeMap<&'a str, &'a Val>,
    doc: &'a Doc,
    used: RefCell<BTreeSet<&'a str>>,
}

#[derive(Clone, Default)]
pub struct Doc {
    /// Table names in the order they were written.
    order: Vec<String>,
    tables: BTreeMap<String, BTreeMap<String, Val>>,
    seen: RefCell<BTreeSet<String>>,
}

/// Cuts a comment off, unless the `#` is inside a string.
fn bare(line: &str) -> &str {
    let mut quoted = false;
    let end = line.find(|c| {
        quoted ^= c == '"';
        c == '#' && !quoted
    });
    line[..end.unwrap_or(line.len())].trim()
}

fn value(s: &str) -> Result<(Val, &str), String> {
    let s = s.trim_start();
    if let Some(rest) = s.strip_prefix('"') {
        let end = rest.find('"').ok_or("a string has no end")?;
        // The catalog passes text on as it is, so it takes no escapes.
        return if rest[..end].contains('\\') {
            Err("a string has a backslash in it".into())
        } else {
            Ok((Val::Text(rest[..end].into()), &rest[end + 1..]))
        };
    }
    if let Some(mut rest) = s.strip_prefix('[') {
        let mut list = vec![];
        loop {
            rest = rest.trim_start();
            if let Some(after) = rest.strip_prefix(']') {
                return Ok((Val::List(list), after));
            }
            let (v, after) = value(rest)?;
            list.push(v);
            rest = after.trim_start();
            match rest.strip_prefix(',') {
                Some(after) => rest = after,
                None if rest.starts_with(']') => {}
                None => return Err("a list has no end".into()),
            }
        }
    }
    let end = s.find([',', ']']).unwrap_or(s.len());
    let word = s[..end].trim();
    let v = match word {
        "true" => Val::Flag(true),
        "false" => Val::Flag(false),
        _ => Val::Num(
            word.parse()
                .ok()
                .filter(|n: &f32| n.is_finite())
                .ok_or(format!("`{word}` is not a value"))?,
        ),
    };
    Ok((v, &s[end..]))
}

fn whole(s: &str) -> Result<Val, String> {
    match value(s)? {
        (v, rest) if rest.trim().is_empty() => Ok(v),
        (_, rest) => Err(format!("`{}` does not belong there", rest.trim())),
    }
}

impl Doc {
    pub fn read(text: &str) -> Result<Doc, String> {
        let mut doc = Doc::default();
        let mut at = String::new();
        let mut lines = text.lines().map(bare).filter(|l| !l.is_empty());
        while let Some(line) = lines.next() {
            if let Some(name) = line.strip_prefix('[').and_then(|l| l.strip_suffix(']')) {
                if doc.tables.insert(name.into(), BTreeMap::new()).is_some() {
                    return Err(format!("[{name}] is there twice"));
                }
                at = name.into();
                doc.order.push(at.clone());
                continue;
            }
            let (key, v) = line
                .split_once('=')
                .ok_or(format!("[{at}] `{line}` is not a line of data"))?;
            let (key, mut v) = (key.trim(), v.to_string());
            // A list may run over several lines.
            while v.trim_start().starts_with('[') && v.matches('[').count() > v.matches(']').count()
            {
                v += lines
                    .next()
                    .ok_or(format!("[{at}] {key}: a list has no end"))?;
            }
            let v = whole(&v).map_err(|e| format!("[{at}] {key}: {e}"))?;
            let table = doc
                .tables
                .get_mut(&at)
                .ok_or(format!("`{key}` is not in a table"))?;
            if table.insert(key.into(), v).is_some() {
                return Err(format!("[{at}] {key} is there twice"));
            }
        }
        Ok(doc)
    }

    /// Lays another document over this one. What both have, the other says.
    pub fn lay(&mut self, over: Doc) {
        for name in over.order {
            if !self.tables.contains_key(&name) {
                self.order.push(name);
            }
        }
        for (name, rows) in over.tables {
            self.tables.entry(name).or_default().extend(rows);
        }
    }

    /// Changes one value, as in `gun.repeater.damage=12`.
    pub fn set(&mut self, change: &str) -> Result<(), String> {
        let (path, v) = change
            .split_once('=')
            .ok_or(format!("`{change}` is not a change"))?;
        let (table, key) = path
            .trim()
            .rsplit_once('.')
            .ok_or(format!("`{path}` names no table"))?;
        let v = whole(v).map_err(|e| format!("{path}: {e}"))?;
        self.tables
            .get_mut(table)
            .ok_or(format!("there is no [{table}]"))?
            .insert(key.into(), v);
        Ok(())
    }

    /// The last of these tables, with whatever it leaves out taken from the ones before.
    pub fn table(&self, names: &[&str]) -> Result<Table<'_>, String> {
        let mut rows = BTreeMap::new();
        for &name in names {
            self.seen.borrow_mut().insert(name.into());
            let t = self
                .tables
                .get(name)
                .ok_or(format!("there is no [{name}]"))?;
            rows.extend(t.iter().map(|(k, v)| (k.as_str(), v)));
        }
        let name = names.last().copied().unwrap_or_default().into();
        Ok(Table {
            name,
            rows,
            doc: self,
            used: RefCell::default(),
        })
    }

    /// Every `[group.key]`, as the key and the whole name, in the order of the file.
    pub fn group(&self, group: &str) -> Vec<(String, String)> {
        let keys = self
            .order
            .iter()
            .filter_map(|t| Some((t.strip_prefix(group)?.strip_prefix('.')?, t)));
        keys.map(|(k, t)| (k.to_string(), t.clone())).collect()
    }

    pub fn has(&self, table: &str) -> bool {
        self.tables.contains_key(table)
    }

    /// Fails if there is a table nobody asked for.
    pub fn done(&self) -> Result<(), String> {
        let seen = self.seen.borrow();
        self.tables
            .keys()
            .find(|k| !seen.contains(*k))
            .map_or(Ok(()), |k| Err(format!("nothing reads [{k}]")))
    }
}

impl<'a> Table<'a> {
    pub fn has(&self, key: &str) -> bool {
        self.rows.contains_key(key)
    }
    pub fn get<T: Value>(&self, key: &str) -> Result<T, String> {
        let (&key, v) = self
            .rows
            .get_key_value(key)
            .ok_or(format!("[{}] has no `{key}`", self.name))?;
        self.used.borrow_mut().insert(key);
        T::read(v, self).map_err(|e| format!("[{}] {key}: {e}", self.name))
    }

    /// Every row, for a table of nothing but numbers.
    pub fn numbers(&self) -> Result<Vec<(String, f32)>, String> {
        let keys = self.rows.keys();
        keys.map(|k| Ok((k.to_string(), self.get(k)?))).collect()
    }

    /// Fails if there is a key nobody asked for.
    pub fn done(&self) -> Result<(), String> {
        let used = self.used.borrow();
        let left = self.rows.keys().find(|k| !used.contains(*k));
        left.map_or(Ok(()), |k| {
            Err(format!("[{}] nothing reads `{k}`", self.name))
        })
    }

    /// Puts the numbers in: `{cost}` from this row, `{foundry.holds}` from another table, `{x%}` as a percentage.
    fn fill(&self, text: &str) -> Result<String, String> {
        let mut parts = text.split('{');
        let mut out = parts.next().unwrap_or_default().to_string();
        for part in parts {
            let (name, rest) = part.split_once('}').ok_or("a { has no }")?;
            let (path, percent) = name.strip_suffix('%').map_or((name, false), |p| (p, true));
            let v = match path.rsplit_once('.') {
                Some((table, key)) => self.doc.tables.get(table).and_then(|t| t.get(key)),
                None => self.rows.get(path).copied(),
            };
            let Some(Val::Num(n)) = v else {
                return Err(format!("{{{name}}} is not a number here"));
            };
            out += &if percent { (n * 100.0).round() } else { *n }.to_string();
            out += rest;
        }
        Ok(out)
    }
}

pub trait Value: Sized {
    fn read(v: &Val, t: &Table) -> Result<Self, String>;
}
impl Value for f32 {
    fn read(v: &Val, _: &Table) -> Result<f32, String> {
        if let Val::Num(n) = v {
            Ok(*n)
        } else {
            Err("this has to be a number".into())
        }
    }
}
macro_rules! whole_numbers {
    ($($t:ty),*) => {$(
        impl Value for $t {
            fn read(v: &Val, t: &Table) -> Result<$t, String> {
                let n = f32::read(v, t)?;
                if n as $t as f32 == n { Ok(n as $t) } else { Err(format!("{n} has to be a whole number that fits")) }
            }
        }
    )*};
}
whole_numbers!(u8, u16, u32, i32, usize);
impl Value for bool {
    fn read(v: &Val, _: &Table) -> Result<bool, String> {
        if let Val::Flag(b) = v {
            Ok(*b)
        } else {
            Err("this has to be true or false".into())
        }
    }
}
impl Value for String {
    fn read(v: &Val, t: &Table) -> Result<String, String> {
        if let Val::Text(s) = v {
            t.fill(s)
        } else {
            Err("this has to be text".into())
        }
    }
}
impl<T: Value> Value for Vec<T> {
    fn read(v: &Val, t: &Table) -> Result<Vec<T>, String> {
        if let Val::List(l) = v {
            l.iter().map(|v| T::read(v, t)).collect()
        } else {
            Err("this has to be a list".into())
        }
    }
}
impl<T: Value, const N: usize> Value for [T; N] {
    fn read(v: &Val, t: &Table) -> Result<[T; N], String> {
        Vec::read(v, t)?
            .try_into()
            .map_err(|l: Vec<T>| format!("this has to have {N} entries, not {}", l.len()))
    }
}
