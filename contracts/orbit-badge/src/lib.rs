#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, Vec};
use stellar_tokens::non_fungible::{
    enumerable::{Enumerable, NonFungibleEnumerable},
    Base, Compose, NonFungibleToken,
};

#[contract]
pub struct Survivor;

#[contracttype]
#[derive(Clone)]
enum Key {
    Game,
    Earned(Address, u32),
    Record(u32),
}

#[contracttype]
#[derive(Clone)]
pub struct Achievement {
    pub player: Address,
    pub day: u32,
    pub final_score: u32,
    pub moves: u32,
    pub modifier: u32,
    // core-v1 attests to the threshold, not the exact largest tile.
    pub min_tile: u32,
}

#[contractimpl(contracttrait)]
impl NonFungibleToken for Survivor {
    type ContractType = Compose<(Enumerable,)>;
}

#[contractimpl(contracttrait)]
impl NonFungibleEnumerable for Survivor {}

#[contractimpl]
impl Survivor {
    pub fn __constructor(e: &Env, game: Address) {
        e.storage().instance().set(&Key::Game, &game);
        Base::set_metadata(
            e,
            String::from_str(e, "https://mumuap.github.io/orbit-merge/?badge="),
            String::from_str(e, "Orbit Merge Black Hole"),
            String::from_str(e, "OMBH"),
        );
    }

    pub fn game(e: &Env) -> Address {
        e.storage().instance().get(&Key::Game).unwrap()
    }

    // The immutable game is the direct invoker. Its verified run determines the UTC day.
    pub fn mint(
        e: &Env,
        player: Address,
        day: u32,
        final_score: u32,
        moves: u32,
        modifier: u32,
    ) -> u32 {
        Self::game(e).require_auth();
        let store = e.storage().persistent();
        let key = Key::Earned(player.clone(), day);
        if let Some(id) = store.get(&key) {
            return id;
        }
        let id = Enumerable::mint(e, &player);
        let record = Key::Record(id);
        store.set(&key, &id);
        store.set(
            &record,
            &Achievement {
                player,
                day,
                final_score,
                moves,
                modifier,
                min_tile: 512,
            },
        );
        let ttl = e.storage().max_ttl().min(518400);
        for k in [key, record] {
            store.extend_ttl(&k, ttl - 1, ttl);
        }
        e.storage().instance().extend_ttl(ttl - 1, ttl);
        id
    }

    pub fn achievement(e: &Env, token_id: u32) -> Achievement {
        e.storage()
            .persistent()
            .get(&Key::Record(token_id))
            .unwrap()
    }

    // One bounded read for a page of currently owned badges, including transfers.
    pub fn collection(e: &Env, owner: Address, offset: u32) -> Vec<(u32, Achievement)> {
        let mut out = Vec::new(e);
        let end = Self::balance(e, owner.clone()).min(offset.saturating_add(10));
        for i in offset..end {
            let id = Enumerable::get_owner_token_id(e, &owner, i);
            out.push_back((id, Self::achievement(e, id)));
        }
        out
    }
}
