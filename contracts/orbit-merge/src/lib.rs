#![no_std]
mod constants;
mod engine;
use constants::*;
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Bytes, BytesN, Env};
#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
#[allow(non_camel_case_types)]
pub enum Error {
    ERR_ILLEGAL_MOVE = 1,
    ERR_GAME_OVER = 2,
    ERR_BAD_ENCODING = 3,
    ERR_BAD_LENGTH = 4,
    ERR_TOO_FAST = 5,
    ERR_NO_ACTIVE_RUN = 6,
    ERR_RUN_ACTIVE = 7,
    ERR_RUN_EXPIRED = 8,
    ERR_TOO_MANY_ATTEMPTS = 9,
    ERR_ALREADY_SET = 10,
    ERR_NOT_ADMIN = 11,
    ERR_BAD_MODIFIER = 12,
}
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct RunResult {
    pub score: u32,
    pub final_score: u32,
    pub max_tile: u32,
    pub moves: u32,
    pub game_over: bool,
    pub bh_reached: bool,
    pub board: BytesN<16>,
}
#[contract]
pub struct Orbit;
#[contractimpl]
impl Orbit {
    pub fn simulate(
        env: Env,
        seed: u64,
        modifier: u32,
        move_count: u32,
        packed: Bytes,
    ) -> Result<RunResult, Error> {
        if move_count == 0 || move_count > MAX_MOVES {
            return Err(Error::ERR_BAD_LENGTH);
        }
        if packed.len() != move_count.div_ceil(4) {
            return Err(Error::ERR_BAD_ENCODING);
        }
        let mut buf = [0u8; MAX_PACKED_BYTES as usize];
        let slice = &mut buf[..packed.len() as usize];
        packed.copy_into_slice(slice);
        let s = engine::replay(seed, modifier, move_count, slice).map_err(|f| match f {
            engine::Fault::Over => Error::ERR_GAME_OVER,
            engine::Fault::Illegal => Error::ERR_ILLEGAL_MOVE,
            engine::Fault::Encoding => Error::ERR_BAD_ENCODING,
            engine::Fault::Length => Error::ERR_BAD_LENGTH,
            engine::Fault::Modifier => Error::ERR_BAD_MODIFIER,
        })?;
        Ok(RunResult {
            score: s.score,
            final_score: s.final_score(),
            max_tile: s.max_tile,
            moves: s.moves,
            game_over: s.game_over,
            bh_reached: s.max_tile >= BLACK_HOLE_TILE,
            board: BytesN::from_array(&env, &s.board),
        })
    }
}

use soroban_sdk::{
    contractevent, symbol_short, Address, IntoVal, Map, String, Symbol, TryFromVal, Val, Vec,
};
#[contracttype]
#[derive(Clone)]
enum Key {
    Admin,
    Badge,
    Active(Address),
    Attempts(u32, Address),
    Board(u32),
    Log(u32, Address),
    Stats(Address),
    Token(u32, Address),
}
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct ActiveRun {
    pub seed: u64,
    pub day: u32,
    pub modifier: u32,
    pub start_ts: u64,
}
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct BoardEntry {
    pub player: Address,
    pub final_score: u32,
    pub max_tile: u32,
    pub moves: u32,
    pub collapsed: bool,
    pub bh: bool,
}
#[contracttype]
#[derive(Clone)]
pub struct Replay {
    pub move_count: u32,
    pub packed: Bytes,
    pub seed: u64,
    pub modifier: u32,
}
#[contracttype]
#[derive(Default, Clone)]
pub struct Stats {
    pub runs: u32,
    pub best_score: u32,
    pub best_tile: u32,
    pub days_played: u32,
    pub streak: u32,
    pub last_day: u32,
    pub black_holes: u32,
    pub longest: u32,
}
#[contractevent]
pub struct RunSubmitted {
    #[topic]
    day: u32,
    #[topic]
    player: Address,
    final_score: u32,
    max_tile: u32,
    moves: u32,
    game_over: bool,
}
#[contractevent]
pub struct BlackHole {
    #[topic]
    day: u32,
    #[topic]
    player: Address,
    final_score: u32,
}
#[contractevent]
pub struct BadgeFailed {
    #[topic]
    day: u32,
    #[topic]
    player: Address,
}
fn put<T: IntoVal<Env, Val>>(e: &Env, key: &Key, v: &T) {
    let store = e.storage().persistent();
    store.set(key, v);
    let ttl = e.storage().max_ttl().min(518400);
    store.extend_ttl(key, ttl - 1, ttl);
    e.storage().instance().extend_ttl(ttl - 1, ttl)
}
fn get<T: TryFromVal<Env, Val>>(e: &Env, key: &Key) -> Option<T> {
    e.storage().persistent().get(key)
}
fn record(e: &Env, p: &Address, a: &ActiveRun, r: &RunResult, packed: Bytes) {
    let day = a.day;
    let mut b = Orbit::get_board(e.clone(), day);
    let old = b.iter().position(|x| x.player == *p).map(|i| i as u32);
    if old.is_none_or(|i| b.get(i).unwrap().final_score < r.final_score) {
        if let Some(i) = old {
            b.remove(i);
        }
        let pos = b
            .iter()
            .position(|x| x.final_score < r.final_score)
            .unwrap_or(b.len() as usize) as u32;
        if pos < TOP_N {
            b.insert(
                pos,
                BoardEntry {
                    player: p.clone(),
                    final_score: r.final_score,
                    max_tile: r.max_tile,
                    moves: r.moves,
                    collapsed: r.game_over,
                    bh: r.bh_reached,
                },
            );
            if b.len() > TOP_N {
                let last = b.pop_back().unwrap();
                e.storage().persistent().remove(&Key::Log(day, last.player))
            }
            put(e, &Key::Board(day), &b);
            put(
                e,
                &Key::Log(day, p.clone()),
                &Replay {
                    move_count: r.moves,
                    packed,
                    seed: a.seed,
                    modifier: a.modifier,
                },
            );
        }
    }
    let mut t = Orbit::get_stats(e.clone(), p.clone());
    if t.runs == 0 || day != t.last_day {
        t.days_played += 1;
        t.streak = if day == t.last_day + 1 {
            t.streak + 1
        } else {
            1
        };
        t.last_day = day;
        t.longest = t.longest.max(t.streak);
    }
    t.runs += 1;
    t.best_score = t.best_score.max(r.final_score);
    t.best_tile = t.best_tile.max(r.max_tile);
    t.black_holes += r.bh_reached as u32;
    put(e, &Key::Stats(p.clone()), &t);
    RunSubmitted {
        day,
        player: p.clone(),
        final_score: r.final_score,
        max_tile: r.max_tile,
        moves: r.moves,
        game_over: r.game_over,
    }
    .publish(e);
    if r.bh_reached {
        BlackHole {
            day,
            player: p.clone(),
            final_score: r.final_score,
        }
        .publish(e);
        if let Some(addr) = e.storage().instance().get::<_, Address>(&Key::Badge) {
            if let Ok(Ok(id)) = e.try_invoke_contract::<u32, soroban_sdk::Error>(
                &addr,
                &symbol_short!("mint"),
                (p.clone(), day, r.final_score, r.moves, a.modifier).into_val(e),
            ) {
                put(e, &Key::Token(day, p.clone()), &id);
                return;
            }
        }
        BadgeFailed {
            day,
            player: p.clone(),
        }
        .publish(e);
    }
}
#[contractimpl]
impl Orbit {
    pub fn __constructor(env: Env, admin: Address) {
        admin.require_auth();
        env.storage().instance().set(&Key::Admin, &admin);
    }
    pub fn today(env: Env) -> u32 {
        (env.ledger().timestamp() / SECONDS_PER_DAY as u64) as u32
    }
    pub fn day_seed(env: Env, day: u32) -> u64 {
        let mut b = Bytes::from_slice(&env, SEED_DOMAIN.as_bytes());
        b.extend_from_array(&day.to_be_bytes());
        let hash = env.crypto().sha256(&b).to_array();
        u64::from_be_bytes(hash[..8].try_into().unwrap())
    }
    pub fn day_modifier(env: Env, day: u32) -> u32 {
        (Self::day_seed(env, day) % MODIFIER_COUNT as u64) as u32
    }
    pub fn params(env: Env) -> Map<Symbol, Val> {
        let mut map = Map::new(&env);
        map.set(Symbol::new(&env, "BOARD_SIZE"), BOARD_SIZE.into_val(&env));
        map.set(Symbol::new(&env, "BOARD_CELLS"), BOARD_CELLS.into_val(&env));
        map.set(Symbol::new(&env, "MOVE_BITS"), MOVE_BITS.into_val(&env));
        map.set(Symbol::new(&env, "MOVE_UP"), MOVE_UP.into_val(&env));
        map.set(Symbol::new(&env, "MOVE_RIGHT"), MOVE_RIGHT.into_val(&env));
        map.set(Symbol::new(&env, "MOVE_DOWN"), MOVE_DOWN.into_val(&env));
        map.set(Symbol::new(&env, "MOVE_LEFT"), MOVE_LEFT.into_val(&env));
        map.set(Symbol::new(&env, "MAX_MOVES"), MAX_MOVES.into_val(&env));
        map.set(
            Symbol::new(&env, "MAX_PACKED_BYTES"),
            MAX_PACKED_BYTES.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "SPAWN_FOUR_PCT"),
            SPAWN_FOUR_PCT.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "NEBULA_FOUR_PCT"),
            NEBULA_FOUR_PCT.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "SOLAR_WIND_PERIOD"),
            SOLAR_WIND_PERIOD.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "SUPERNOVA_PERIOD"),
            SUPERNOVA_PERIOD.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "MODIFIER_COUNT"),
            MODIFIER_COUNT.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "MOD_CLEAR_SKIES"),
            MOD_CLEAR_SKIES.into_val(&env),
        );
        map.set(Symbol::new(&env, "MOD_NEBULA"), MOD_NEBULA.into_val(&env));
        map.set(
            Symbol::new(&env, "MOD_SOLAR_WIND"),
            MOD_SOLAR_WIND.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "MOD_SUPERNOVA"),
            MOD_SUPERNOVA.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "BLACK_HOLE_EXP"),
            BLACK_HOLE_EXP.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "BLACK_HOLE_TILE"),
            BLACK_HOLE_TILE.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "BLACK_HOLE_BONUS"),
            BLACK_HOLE_BONUS.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "COLLAPSE_DIVISOR"),
            COLLAPSE_DIVISOR.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "RUN_TTL_SECONDS"),
            RUN_TTL_SECONDS.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "MAX_MOVES_PER_SEC"),
            MAX_MOVES_PER_SEC.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "MAX_ATTEMPTS_PER_DAY"),
            MAX_ATTEMPTS_PER_DAY.into_val(&env),
        );
        map.set(Symbol::new(&env, "TOP_N"), TOP_N.into_val(&env));
        map.set(
            Symbol::new(&env, "SECONDS_PER_DAY"),
            SECONDS_PER_DAY.into_val(&env),
        );
        map.set(
            Symbol::new(&env, "SEED_DOMAIN"),
            String::from_str(&env, SEED_DOMAIN).into_val(&env),
        );
        map.set(Symbol::new(&env, "RNG_GOLDEN"), RNG_GOLDEN.into_val(&env));
        map.set(Symbol::new(&env, "RNG_MIX_A"), RNG_MIX_A.into_val(&env));
        map.set(Symbol::new(&env, "RNG_MIX_B"), RNG_MIX_B.into_val(&env));
        map.set(Symbol::new(&env, "MOVE_MIX"), MOVE_MIX.into_val(&env));
        map
    }
    pub fn get_attempts(env: Env, day: u32, player: Address) -> u32 {
        get(&env, &Key::Attempts(day, player)).unwrap_or(0)
    }
    pub fn get_active_run(env: Env, player: Address) -> Option<ActiveRun> {
        get(&env, &Key::Active(player))
    }
    pub fn start_run(env: Env, player: Address) -> Result<ActiveRun, Error> {
        player.require_auth();
        let start_ts = env.ledger().timestamp();
        if let Some(a) = Self::get_active_run(env.clone(), player.clone()) {
            if start_ts <= a.start_ts + RUN_TTL_SECONDS as u64 {
                return Err(Error::ERR_RUN_ACTIVE);
            }
        }
        let day = Self::today(env.clone());
        let count = Self::get_attempts(env.clone(), day, player.clone());
        if count >= MAX_ATTEMPTS_PER_DAY {
            return Err(Error::ERR_TOO_MANY_ATTEMPTS);
        }
        let a = ActiveRun {
            day,
            start_ts,
            seed: env.prng().gen(),
            modifier: Self::day_modifier(env.clone(), day),
        };
        put(&env, &Key::Attempts(day, player.clone()), &(count + 1));
        put(&env, &Key::Active(player), &a);
        Ok(a)
    }
    pub fn abandon_run(env: Env, player: Address) -> Result<(), Error> {
        player.require_auth();
        let key = Key::Active(player);
        if !env.storage().persistent().has(&key) {
            return Err(Error::ERR_NO_ACTIVE_RUN);
        }
        env.storage().persistent().remove(&key);
        Ok(())
    }
    pub fn submit_run(
        env: Env,
        player: Address,
        move_count: u32,
        packed: Bytes,
    ) -> Result<RunResult, Error> {
        player.require_auth();
        let a =
            Self::get_active_run(env.clone(), player.clone()).ok_or(Error::ERR_NO_ACTIVE_RUN)?;
        let age = env.ledger().timestamp() - a.start_ts;
        if age > RUN_TTL_SECONDS as u64 {
            return Err(Error::ERR_RUN_EXPIRED);
        }
        if move_count == 0 || move_count > MAX_MOVES {
            return Err(Error::ERR_BAD_LENGTH);
        }
        if age * (MAX_MOVES_PER_SEC as u64) < move_count as u64 {
            return Err(Error::ERR_TOO_FAST);
        }
        let result = Self::simulate(env.clone(), a.seed, a.modifier, move_count, packed.clone())?;
        env.storage()
            .persistent()
            .remove(&Key::Active(player.clone()));
        record(&env, &player, &a, &result, packed);
        Ok(result)
    }
    pub fn get_board(env: Env, day: u32) -> Vec<BoardEntry> {
        get(&env, &Key::Board(day)).unwrap_or_else(|| Vec::new(&env))
    }
    pub fn get_replay(env: Env, day: u32, player: Address) -> Option<Replay> {
        get(&env, &Key::Log(day, player))
    }
    pub fn get_stats(env: Env, player: Address) -> Stats {
        get(&env, &Key::Stats(player)).unwrap_or_default()
    }
    pub fn milestones(env: Env, player: Address) -> u32 {
        let t = Self::get_stats(env, player);
        (t.runs > 0) as u32
            | ((t.best_tile >= 256) as u32) << 1
            | ((t.black_holes > 0) as u32) << 2
            | ((t.longest >= 3) as u32) << 3
    }
    pub fn set_badge_contract(env: Env, admin: Address, addr: Address) -> Result<(), Error> {
        admin.require_auth();
        let store = env.storage().instance();
        if store.get(&Key::Admin) != Some(admin) {
            return Err(Error::ERR_NOT_ADMIN);
        }
        if store.has(&Key::Badge) {
            return Err(Error::ERR_ALREADY_SET);
        }
        store.set(&Key::Badge, &addr);
        Ok(())
    }
    pub fn badge_of(env: Env, player: Address, day: u32) -> Option<u32> {
        get(&env, &Key::Token(day, player))
    }
}
#[cfg(test)]
mod test;
