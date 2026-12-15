use crate::constants::*;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Fault {
    Illegal,
    Over,
    Encoding,
    Length,
    Modifier,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct State {
    pub board: [u8; 16],
    pub rng: u64,
    pub modifier: u32,
    pub moves: u32,
    pub score: u32,
    pub max_tile: u32,
    pub game_over: bool,
}
pub fn next(state: &mut u64) -> u64 {
    *state = state.wrapping_add(RNG_GOLDEN);
    let mut z = *state;
    z = (z ^ (z >> 30)).wrapping_mul(RNG_MIX_A);
    z = (z ^ (z >> 27)).wrapping_mul(RNG_MIX_B);
    z ^ (z >> 31)
}
fn spawn(s: &mut State) {
    let mut holes = [0usize; 16];
    let mut n = 0;
    for i in 0..16 {
        if s.board[i] == 0 {
            holes[n] = i;
            n += 1;
        }
    }
    if n == 0 {
        return;
    }
    let i = holes[(next(&mut s.rng) % n as u64) as usize];
    let pct = if s.modifier == MOD_NEBULA {
        NEBULA_FOUR_PCT
    } else {
        SPAWN_FOUR_PCT
    };
    let e = 1 + (next(&mut s.rng) % 100 < pct as u64) as u8;
    s.board[i] = e;
    s.max_tile = s.max_tile.max(1 << e);
}
pub fn initial_board(seed: u64, modifier: u32) -> State {
    let mut s = State {
        board: [0; 16],
        rng: seed,
        modifier,
        moves: 0,
        score: 0,
        max_tile: 0,
        game_over: false,
    };
    spawn(&mut s);
    spawn(&mut s);
    s
}
pub fn collapsed(b: &[u8; 16]) -> bool {
    for i in 0..16 {
        if b[i] == 0 || i % 4 > 0 && b[i] == b[i - 1] || i >= 4 && b[i] == b[i - 4] {
            return false;
        }
    }
    true
}
pub fn nova(b: &mut [u8; 16]) {
    let mut low = 255;
    let mut pos = 0;
    for i in 0..16 {
        if b[i] > 0 && b[i] < low {
            low = b[i];
            pos = i
        }
    }
    b[pos] = 0;
}
pub fn slide(s: &mut State, d: u32) -> bool {
    let before = s.board;
    let mut out = [0u8; 16];
    for row in 0..4 {
        let idx = |j: usize| match d {
            MOVE_UP => row + j * 4,
            MOVE_RIGHT => row * 4 + 3 - j,
            MOVE_DOWN => row + 12 - j * 4,
            _ => row * 4 + j,
        };
        let mut pending = 0;
        let mut k = 0;
        for j in 0..4 {
            let x = before[idx(j)];
            if x == 0 {
                continue;
            }
            if x == pending {
                let val = 2u32 << x;
                s.score += val;
                if val >= BLACK_HOLE_TILE && s.max_tile < BLACK_HOLE_TILE {
                    s.score += BLACK_HOLE_BONUS
                }
                s.max_tile = s.max_tile.max(val);
                out[idx(k)] = x + 1;
                k += 1;
                pending = 0;
            } else {
                if pending > 0 {
                    out[idx(k)] = pending;
                    k += 1;
                }
                pending = x;
            }
        }
        if pending != 0 {
            out[idx(k)] = pending
        }
    }
    s.board = out;
    out != before
}
pub fn apply_move(s: &mut State, d: u32) -> Result<(), Fault> {
    if s.game_over || s.moves >= MAX_MOVES {
        return Err(Fault::Over);
    }
    if d > MOVE_LEFT || !slide(s, d) {
        return Err(Fault::Illegal);
    }
    s.moves += 1;
    s.rng ^= (d as u64 + 1).wrapping_mul(MOVE_MIX) ^ s.moves as u64;
    spawn(s);
    if s.modifier == MOD_SOLAR_WIND && s.moves % SOLAR_WIND_PERIOD == 0 {
        spawn(s)
    }
    if s.modifier == MOD_SUPERNOVA && s.moves % SUPERNOVA_PERIOD == 0 {
        nova(&mut s.board)
    }
    s.game_over = collapsed(&s.board);
    Ok(())
}
impl State {
    pub fn final_score(&self) -> u32 {
        if self.game_over {
            self.score / COLLAPSE_DIVISOR
        } else {
            self.score
        }
    }
}
pub fn replay(seed: u64, modifier: u32, count: u32, bytes: &[u8]) -> Result<State, Fault> {
    if count == 0 || count > MAX_MOVES {
        return Err(Fault::Length);
    }
    if modifier >= MODIFIER_COUNT {
        return Err(Fault::Modifier);
    }
    if bytes.len() != count.div_ceil(4) as usize
        || count % 4 != 0 && bytes[bytes.len() - 1] >> (2 * (count % 4)) != 0
    {
        return Err(Fault::Encoding);
    }
    let mut s = initial_board(seed, modifier);
    for i in 0..count {
        apply_move(
            &mut s,
            ((bytes[(i / 4) as usize] >> (2 * (i % 4))) & 3) as u32,
        )?
    }
    Ok(s)
}
