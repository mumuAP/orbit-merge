extern crate std;
use super::*;
use engine::*;
use std::{println, vec::Vec};
#[test]
fn smoke() {
    let mut s = initial_board(1, 0);
    assert_eq!(s, initial_board(1, 0));
    s.board = [1; 16];
    assert!(slide(&mut s, MOVE_LEFT));
    assert_eq!(s.score, 32)
}

fn quality(s: State) -> i64 {
    let order = [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12];
    let mut value = 0;
    let mut last = 15;
    for (i, &j) in order.iter().enumerate() {
        let e = s.board[j] as i64;
        if e == 0 {
            value += 2000
        }
        value += (16 - i as i64).pow(2) * e * e;
        if e > last {
            value -= (e - last).pow(2) * 160
        }
        last = e;
    }
    value
}
fn strong(seed: u64, m: u32) -> Vec<u8> {
    let mut beam = std::vec![(initial_board(seed, m), Vec::new(), 0)];
    for _ in 0..MAX_MOVES {
        let mut children = Vec::new();
        for (s, path, _) in &beam {
            for d in 0..4 {
                let mut t = *s;
                if apply_move(&mut t, d).is_ok() && !t.game_over {
                    let mut p = path.clone();
                    p.push(d as u8);
                    children.push((t, p, quality(t)));
                }
            }
        }
        if children.is_empty() {
            break;
        }
        children.sort_unstable_by_key(|x| -x.2);
        children.dedup_by_key(|x| x.0.board);
        children.truncate(24);
        beam = children;
    }
    beam.remove(0).1
}
fn pack(path: &[u8]) -> Vec<u8> {
    let mut out = std::vec![0;path.len().div_ceil(4)];
    for (i, &d) in path.iter().enumerate() {
        out[i / 4] |= d << (2 * (i % 4))
    }
    out
}
#[test]
#[ignore = "Requires a freshly built release contract"]
fn meter() {
    let (seed, path) = (77..200)
        .map(|seed| (seed, strong(seed, 3)))
        .find(|(_, p)| p.len() == 2048)
        .unwrap();
    println!("seed {seed}");
    println!("legal moves {}", path.len());
    let wasm = std::fs::read("../../target/wasm32v1-none/release/orbit_merge.wasm").unwrap();
    for n in [100, 300, 600, 1000, 2048] {
        if n > path.len() {
            break;
        }
        let env = Env::default();
        use soroban_sdk::testutils::Address as _;
        env.mock_all_auths_allowing_non_root_auth();
        let id = env.register(&wasm[..], (Address::generate(&env),));
        let client = OrbitClient::new(&env, &id);
        let bytes = Bytes::from_slice(&env, &pack(&path[..n]));
        let result = client.simulate(&seed, &3, &(n as u32), &bytes);
        let cost = env.cost_estimate();
        println!(
            "moves {} score {} {:?} {:?}",
            n,
            result.score,
            cost.resources(),
            cost.fee()
        );
    }
}

use serde_json::{json, Value};
use soroban_sdk::testutils::{Address as _, Ledger};
use std::{format, string::ToString};
#[test]
fn directions() {
    for d in 0..4 {
        for (src, want) in [
            ([1, 1, 1, 1], [2, 2, 0, 0]),
            ([1, 1, 1, 0], [2, 1, 0, 0]),
            ([1, 1, 2, 0], [2, 2, 0, 0]),
            ([0, 2, 2, 3], [3, 3, 0, 0]),
        ] {
            let pos = [[0, 4, 8, 12], [3, 2, 1, 0], [12, 8, 4, 0], [0, 1, 2, 3]][d];
            let mut s = initial_board(0, 0);
            s.board = [0; 16];
            for i in 0..4 {
                s.board[pos[i]] = src[i]
            }
            assert!(slide(&mut s, d as u32));
            assert_eq!(pos.map(|i| s.board[i]), want)
        }
    }
}
#[test]
fn entropy() {
    let mut x = 0;
    assert_eq!(next(&mut x), 0xe220a8397b1dcdaf);
    assert_eq!(next(&mut x), 0x6e789e6aa1b965f4);
    let mut a = initial_board(9, 0);
    let mut b = a;
    apply_move(&mut a, 0).unwrap();
    apply_move(&mut b, 2).unwrap();
    assert_ne!(a.rng, b.rng);
    assert!((0..100).any(|i| initial_board(i, 0).board != initial_board(i, 1).board))
}
#[test]
fn modifiers() {
    let mut x = [0, 2, 1, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    nova(&mut x);
    assert_eq!((x[2], x[4]), (0, 1));
    for (m, k, n) in [
        (0, 1, 3),
        (2, SOLAR_WIND_PERIOD, 4),
        (3, SUPERNOVA_PERIOD, 2),
    ] {
        let mut s = initial_board(0, m);
        s.moves = k - 1;
        s.board = [0; 16];
        s.board[1] = 1;
        s.board[2] = 2;
        apply_move(&mut s, 3).unwrap();
        assert_eq!(s.board.iter().filter(|&&x| x > 0).count(), n)
    }
}
#[test]
fn bonus() {
    let mut s = initial_board(0, 0);
    s.board = [8; 16];
    s.max_tile = 256;
    slide(&mut s, 3);
    assert_eq!(s.score, 4096 + BLACK_HOLE_BONUS);
    slide(&mut s, 3);
    assert_eq!(s.score, 8192 + BLACK_HOLE_BONUS);
    assert_eq!(s.final_score(), s.score);
    s.game_over = true;
    assert_eq!(s.final_score(), s.score / 2)
}
fn simple(seed: u64, m: u32, limit: u32) -> Vec<u8> {
    let mut s = initial_board(seed, m);
    let mut p = Vec::new();
    while !s.game_over && s.moves < limit {
        let d = [3, 0, 1, 2]
            .into_iter()
            .find(|&d| apply_move(&mut s, d).is_ok())
            .unwrap();
        p.push(d as u8)
    }
    p
}
#[test]
fn validation() {
    assert_eq!(replay(1, 0, 0, &[]), Err(Fault::Length));
    assert_eq!(replay(1, 0, 1, &[4]), Err(Fault::Encoding));
    assert_eq!(replay(1, 0, 5, &[0]), Err(Fault::Encoding));
    let mut s = initial_board(1, 0);
    s.board = [0; 16];
    s.board[0] = 1;
    assert_eq!(apply_move(&mut s, 0), Err(Fault::Illegal));
    let mut p = simple(1, 0, MAX_MOVES);
    let t = replay(1, 0, p.len() as u32, &pack(&p)).unwrap();
    assert!(t.game_over && collapsed(&t.board));
    assert_eq!(t.final_score(), t.score / 2);
    p.push(0);
    assert_eq!(replay(1, 0, p.len() as u32, &pack(&p)), Err(Fault::Over));
}
fn setup(e: &Env) -> (Address, Address) {
    e.mock_all_auths();
    e.ledger().set_timestamp(100 * 86400);
    let p = Address::generate(e);
    let id = e.register(Orbit, (p.clone(),));
    (id, p)
}
#[test]
fn lifecycle() {
    let e = Env::default();
    let (id, p) = setup(&e);
    let c = OrbitClient::new(&e, &id);
    let a = c.start_run(&p);
    assert_eq!(c.try_start_run(&p), Err(Ok(Error::ERR_RUN_ACTIVE)));
    let bytes = Bytes::from_slice(&e, &pack(&simple(a.seed, a.modifier, 1)));
    assert_eq!(
        c.try_submit_run(&p, &1, &bytes),
        Err(Ok(Error::ERR_TOO_FAST))
    );
    e.ledger().set_timestamp(a.start_ts + 7201);
    assert_eq!(
        c.try_submit_run(&p, &1, &bytes),
        Err(Ok(Error::ERR_RUN_EXPIRED))
    );
    let b = c.start_run(&p);
    assert_ne!(a.seed, b.seed);
    c.abandon_run(&p);
    for _ in 0..3 {
        c.start_run(&p);
        c.abandon_run(&p)
    }
    assert_eq!(c.try_start_run(&p), Err(Ok(Error::ERR_TOO_MANY_ATTEMPTS)));
    assert_eq!(c.get_attempts(&100, &p), 5);
    let q = Address::generate(&e);
    assert_eq!(
        c.try_set_badge_contract(&q, &p),
        Err(Ok(Error::ERR_NOT_ADMIN))
    );
    c.set_badge_contract(&p, &q);
    assert_eq!(
        c.try_set_badge_contract(&p, &q),
        Err(Ok(Error::ERR_ALREADY_SET))
    );
}
#[test]
fn ranking() {
    let e = Env::default();
    let (id, _) = setup(&e);
    let c = OrbitClient::new(&e, &id);
    let mut players = Vec::new();
    for i in 0..13 {
        let p = Address::generate(&e);
        let a = c.start_run(&p);
        let path = simple(a.seed, a.modifier, if i < 10 { 1 } else { 50 });
        e.ledger().set_timestamp(a.start_ts + 20);
        let n = path.len() as u32;
        let bytes = Bytes::from_slice(&e, &pack(&path));
        let r = c.submit_run(&p, &n, &bytes);
        assert_eq!(
            c.try_submit_run(&p, &n, &bytes),
            Err(Ok(Error::ERR_NO_ACTIVE_RUN))
        );
        players.push((p, r.final_score));
    }
    players.sort_by_key(|x| core::cmp::Reverse(x.1));
    let board = c.get_board(&100);
    assert_eq!(board.len(), 10);
    for (i, (p, _)) in players.iter().enumerate() {
        assert_eq!(c.get_replay(&100, p).is_some(), i < 10);
        if i < 10 {
            assert_eq!(&board.get(i as u32).unwrap().player, p)
        }
    }
}
#[test]
fn streak() {
    let e = Env::default();
    let (id, p) = setup(&e);
    let c = OrbitClient::new(&e, &id);
    for day in [100, 100, 101, 102, 104] {
        e.ledger()
            .set_timestamp(day * 86400 + e.ledger().timestamp() % 86400);
        let a = c.start_run(&p);
        let path = strong(a.seed, a.modifier);
        let n = path.len() as u32;
        e.ledger().set_timestamp(a.start_ts + 600);
        c.submit_run(&p, &n, &Bytes::from_slice(&e, &pack(&path)));
    }
    let t = c.get_stats(&p);
    assert_eq!((t.runs, t.days_played, t.streak), (5, 4, 1));
    assert_eq!(c.milestones(&p), 15)
}
#[test]
fn export_vectors() {
    let e = Env::default();
    let (id, _) = setup(&e);
    let c = OrbitClient::new(&e, &id);
    let mut cases = Vec::new();
    for m in 0..4 {
        for i in 0..12 {
            let seed = if i == 11 {
                77
            } else {
                (i as u64 + 1).wrapping_mul(RNG_GOLDEN)
            };
            let p = if i == 11 {
                strong(seed, m)
            } else {
                simple(seed, m, if i < 6 { 1 + i * 7 } else { MAX_MOVES })
            };
            let n = p.len() as u32;
            let b = pack(&p);
            let r = c.simulate(&seed, &m, &n, &Bytes::from_slice(&e, &b));
            let packed: std::string::String = b.iter().map(|x| format!("{x:02x}")).collect();
            cases.push(json!({"seed":seed.to_string(),"modifier":m,"move_count":n,"packed":packed,"expected":{"moves":n,"board":r.board.to_array(),"score":r.score,"final_score":r.final_score,"game_over":r.game_over,"max_tile":r.max_tile,"bh_reached":r.bh_reached}}))
        }
    }
    let days: Vec<Value> = [0, 1, 20000, 20802, 4294967295]
        .into_iter()
        .map(|d| json!({"day":d,"seed":c.day_seed(&d).to_string(),"modifier":c.day_modifier(&d)}))
        .collect();
    let constants = json!({"BOARD_SIZE":BOARD_SIZE,"BOARD_CELLS":BOARD_CELLS,"MOVE_BITS":MOVE_BITS,"MOVE_UP":MOVE_UP,"MOVE_RIGHT":MOVE_RIGHT,"MOVE_DOWN":MOVE_DOWN,"MOVE_LEFT":MOVE_LEFT,"MAX_MOVES":MAX_MOVES,"MAX_PACKED_BYTES":MAX_PACKED_BYTES,"SPAWN_FOUR_PCT":SPAWN_FOUR_PCT,"NEBULA_FOUR_PCT":NEBULA_FOUR_PCT,"SOLAR_WIND_PERIOD":SOLAR_WIND_PERIOD,"SUPERNOVA_PERIOD":SUPERNOVA_PERIOD,"MODIFIER_COUNT":MODIFIER_COUNT,"MOD_CLEAR_SKIES":MOD_CLEAR_SKIES,"MOD_NEBULA":MOD_NEBULA,"MOD_SOLAR_WIND":MOD_SOLAR_WIND,"MOD_SUPERNOVA":MOD_SUPERNOVA,"BLACK_HOLE_EXP":BLACK_HOLE_EXP,"BLACK_HOLE_TILE":BLACK_HOLE_TILE,"BLACK_HOLE_BONUS":BLACK_HOLE_BONUS,"COLLAPSE_DIVISOR":COLLAPSE_DIVISOR,"RUN_TTL_SECONDS":RUN_TTL_SECONDS,"MAX_MOVES_PER_SEC":MAX_MOVES_PER_SEC,"MAX_ATTEMPTS_PER_DAY":MAX_ATTEMPTS_PER_DAY,"TOP_N":TOP_N,"SECONDS_PER_DAY":SECONDS_PER_DAY,"SEED_DOMAIN":SEED_DOMAIN,"RNG_GOLDEN":RNG_GOLDEN.to_string(),"RNG_MIX_A":RNG_MIX_A.to_string(),"RNG_MIX_B":RNG_MIX_B.to_string(),"MOVE_MIX":MOVE_MIX.to_string()});
    assert_eq!(
        c.params().len(),
        constants.as_object().unwrap().len() as u32
    );
    for (name, data) in [
        ("vectors", json!({"days":days,"cases":cases})),
        ("constants", constants),
    ] {
        std::fs::write(
            format!("../../vectors/{name}.json"),
            serde_json::to_string_pretty(&data).unwrap(),
        )
        .unwrap()
    }
}

#[test]
#[ignore = "Requires a freshly built release contract"]
fn meter_submit() {
    use soroban_sdk::testutils::{Address as _, Ledger};
    let e = Env::default();
    e.mock_all_auths_allowing_non_root_auth();
    let wasm = std::fs::read("../../target/wasm32v1-none/release/orbit_merge.wasm").unwrap();
    let p = Address::generate(&e);
    let id = e.register(&wasm[..], (p.clone(),));
    let c = OrbitClient::new(&e, &id);
    for i in 0..2 {
        let a = c.start_run(&p);
        let path = strong(a.seed, a.modifier);
        e.ledger().set_timestamp(a.start_ts + 600);
        let count = path.len() as u32;
        let b = Bytes::from_slice(&e, &pack(&path));
        let sim = c.simulate(&a.seed, &a.modifier, &count, &b);
        let actual = c.submit_run(&p, &count, &b);
        assert_eq!(actual, sim);
        println!(
            "local submit {i}, {count} moves {:?} {:?}",
            e.cost_estimate().resources(),
            e.cost_estimate().fee()
        );
        assert_eq!(
            c.try_submit_run(&p, &count, &b),
            Err(Ok(Error::ERR_NO_ACTIVE_RUN))
        );
    }
    assert_eq!(c.get_stats(&p).runs, 2);
}

#[test]
fn auth_required() {
    let e = Env::default();
    let (id, p) = setup(&e);
    e.mock_auths(&[]);
    let c = OrbitClient::new(&e, &id);
    assert!(c.try_start_run(&p).is_err());
    assert_eq!(c.get_attempts(&100, &p), 0);
}
mod badges {
    use super::*;
    mod nft {
        use super::std::{fs, path::Path, process::Command, sync::OnceLock};
        use soroban_sdk::{contractclient, contracttype, Address, Env, String, Vec};

        // Describe the cross-SDK boundary without a compile-time dependency on target/.
        #[contracttype]
        #[derive(Clone, Debug, PartialEq)]
        pub struct Achievement {
            pub player: Address,
            pub day: u32,
            pub final_score: u32,
            pub moves: u32,
            pub modifier: u32,
            pub min_tile: u32,
        }

        #[contractclient(name = "Client")]
        #[allow(dead_code)]
        pub trait Badge {
            fn game(e: Env) -> Address;
            fn name(e: Env) -> String;
            fn symbol(e: Env) -> String;
            fn total_supply(e: Env) -> u32;
            fn mint(
                e: Env,
                player: Address,
                day: u32,
                final_score: u32,
                moves: u32,
                modifier: u32,
            ) -> u32;
            fn owner_of(e: Env, token_id: u32) -> Address;
            fn balance(e: Env, owner: Address) -> u32;
            fn achievement(e: Env, token_id: u32) -> Achievement;
            fn transfer(e: Env, from: Address, to: Address, token_id: u32);
            fn collection(e: Env, owner: Address, offset: u32) -> Vec<(u32, Achievement)>;
        }

        pub fn wasm() -> &'static [u8] {
            // Run after Cargo has released the build lock. Let Cargo check freshness
            // on every test invocation and share the result across test threads.
            static BUILD: OnceLock<super::std::vec::Vec<u8>> = OnceLock::new();
            BUILD.get_or_init(|| {
                let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
                let out = root.join("target/badge-tests");
                let status = Command::new("stellar")
                    .current_dir(&root)
                    .args(["contract", "build", "--locked", "--package", "orbit-badge", "--out-dir"])
                    .arg(&out)
                    .status()
                    .expect("Install Stellar CLI 30 and ensure stellar is on PATH");
                assert!(status.success(), "Badge build failed. Check the wasm32v1-none Rust target and Stellar CLI output.");
                fs::read(out.join("orbit_badge.wasm")).expect("Read the compiled orbit-badge Wasm")
            })
        }
    }

    fn pair(e: &Env) -> (OrbitClient<'_>, nft::Client<'_>, Address) {
        let (id, p) = setup(e);
        let g = OrbitClient::new(e, &id);
        let badge = e.register(nft::wasm(), (id,));
        g.set_badge_contract(&p, &badge);
        (g, nft::Client::new(e, &badge), p)
    }

    // Use an actual start and legal moves. Stop at the first 512.
    fn play(e: &Env, g: &OrbitClient, p: &Address) -> RunResult {
        let a = g.start_run(p);
        let mut state = initial_board(a.seed, a.modifier);
        let mut path = Vec::new();
        for d in strong(a.seed, a.modifier) {
            apply_move(&mut state, d as u32).unwrap();
            path.push(d);
            if state.max_tile >= 512 {
                break;
            }
        }
        e.ledger().set_timestamp(a.start_ts + 600);
        let r = g.submit_run(p, &(path.len() as u32), &Bytes::from_slice(e, &pack(&path)));
        assert!(r.bh_reached);
        r
    }

    #[test]
    fn collection_identity() {
        let e = Env::default();
        let (g, n, _) = pair(&e);
        assert_eq!(n.game(), g.address);
        assert_eq!(n.name(), String::from_str(&e, "Orbit Merge Black Hole"));
        assert_eq!(n.symbol(), String::from_str(&e, "OMBH"));
    }
    #[test]
    fn no_badge_for_small_run() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        let a = g.start_run(&p);
        e.ledger().set_timestamp(a.start_ts + 30);
        let b = Bytes::from_slice(&e, &pack(&simple(a.seed, a.modifier, 1)));
        assert!(!g.submit_run(&p, &1, &b).bh_reached);
        assert_eq!(n.total_supply(), 0);
        assert_eq!(g.badge_of(&p, &a.day), None);
    }
    #[test]
    fn black_hole_mints() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        let r = play(&e, &g, &p);
        let id = g.badge_of(&p, &100).unwrap();
        assert_eq!(n.owner_of(&id), p);
        let m = n.achievement(&id);
        assert_eq!(
            (
                m.player,
                m.final_score,
                m.day,
                m.moves,
                m.modifier,
                m.min_tile
            ),
            (p, r.final_score, 100, r.moves, g.day_modifier(&100), 512)
        );
    }
    #[test]
    fn repeat_keeps_first_metadata() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        play(&e, &g, &p);
        let id = g.badge_of(&p, &100).unwrap();
        let old = n.achievement(&id);
        play(&e, &g, &p);
        assert_eq!(g.get_stats(&p).black_holes, 2);
        assert_eq!(n.total_supply(), 1);
        assert_eq!(n.achievement(&id), old);
    }
    #[test]
    fn next_day_mints() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        play(&e, &g, &p);
        e.ledger().set_timestamp(101 * 86400);
        play(&e, &g, &p);
        assert_ne!(g.badge_of(&p, &100).unwrap(), g.badge_of(&p, &101).unwrap());
        assert_eq!(n.balance(&p), 2);
    }
    #[test]
    fn distinct_players() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        let q = Address::generate(&e);
        play(&e, &g, &p);
        play(&e, &g, &q);
        assert_eq!(n.total_supply(), 2);
        assert_ne!(g.badge_of(&p, &100), g.badge_of(&q, &100));
    }
    #[test]
    fn transfer_updates_collection() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        let q = Address::generate(&e);
        play(&e, &g, &p);
        let id = g.badge_of(&p, &100).unwrap();
        n.transfer(&p, &q, &id);
        assert_eq!(n.owner_of(&id), q);
        assert_eq!(n.balance(&p), 0);
        assert_eq!(
            n.collection(&q, &0).get(0).unwrap(),
            (id, n.achievement(&id))
        );
        assert_eq!(n.achievement(&id).player, p);
        assert!(n.collection(&q, &1).is_empty());
    }
    #[test]
    fn transfer_never_reopens_mint() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        let q = Address::generate(&e);
        play(&e, &g, &p);
        let id = g.badge_of(&p, &100).unwrap();
        n.transfer(&p, &q, &id);
        play(&e, &g, &p);
        assert_eq!(g.badge_of(&p, &100), Some(id));
        assert_eq!(n.balance(&p), 0);
        assert_eq!(n.owner_of(&id), q);
    }
    #[test]
    fn direct_mint_rejected() {
        let e = Env::default();
        let (_, n, p) = pair(&e);
        e.mock_auths(&[]);
        assert!(n.try_mint(&p, &100, &1000, &300, &0).is_err());
        assert_eq!(n.total_supply(), 0);
    }
    #[test]
    fn unauthorized_transfer_rejected() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        play(&e, &g, &p);
        let id = g.badge_of(&p, &100).unwrap();
        e.mock_auths(&[]);
        assert!(n.try_transfer(&p, &Address::generate(&e), &id).is_err());
        assert_eq!(n.owner_of(&id), p);
    }
    #[test]
    fn wrong_owner_rejected() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        play(&e, &g, &p);
        let id = g.badge_of(&p, &100).unwrap();
        assert!(n.try_transfer(&Address::generate(&e), &p, &id).is_err());
        assert_eq!(n.owner_of(&id), p);
    }
    #[test]
    fn binding_is_permanent() {
        let e = Env::default();
        let (g, _, p) = pair(&e);
        assert_eq!(
            g.try_set_badge_contract(&p, &Address::generate(&e)),
            Err(Ok(Error::ERR_ALREADY_SET))
        );
    }
    #[test]
    fn missing_badge_preserves_score() {
        let e = Env::default();
        let (id, p) = setup(&e);
        let g = OrbitClient::new(&e, &id);
        let r = play(&e, &g, &p);
        assert_eq!(g.get_stats(&p).best_score, r.final_score);
        assert_eq!(g.badge_of(&p, &100), None);
    }
    #[test]
    fn rejected_mint_preserves_score_and_replay() {
        let e = Env::default();
        let (id, p) = setup(&e);
        let g = OrbitClient::new(&e, &id);
        // Wrong game address: nested authorization cannot succeed.
        let other = e.register(Orbit, (p.clone(),));
        let bad = e.register(nft::wasm(), (other,));
        g.set_badge_contract(&p, &bad);
        let r = play(&e, &g, &p);
        assert_eq!(g.get_board(&100).get(0).unwrap().final_score, r.final_score);
        assert_eq!(g.get_replay(&100, &p).unwrap().move_count, r.moves);
        assert_eq!(g.get_stats(&p).black_holes, 1);
        assert!(g.get_active_run(&p).is_none());
        assert_eq!(g.badge_of(&p, &100), None);
    }
    #[test]
    fn forged_run_cannot_mint() {
        let e = Env::default();
        let (g, n, p) = pair(&e);
        let a = g.start_run(&p);
        e.ledger().set_timestamp(a.start_ts + 100);
        assert!(g
            .try_submit_run(&p, &1, &Bytes::from_array(&e, &[255]))
            .is_err());
        assert_eq!(n.total_supply(), 0);
        assert_eq!(g.get_stats(&p).runs, 0);
    }
}
