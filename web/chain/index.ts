import config from "../../deployments/testnet.json";
import { replay, same, pack, daySeed, type Result } from "../engine/index.ts";
import * as c from "../engine/constants.ts";
export const endpoint = "https://soroban-testnet.stellar.org";
export const contractId = config.contractId;
export const flags = new URLSearchParams(location.search);
export const mock = flags.get("mock") === "1";
export const enabled = mock || (!!contractId && navigator.onLine);
export type Active = {
  seed: string;
  modifier: number;
  day: number;
  start_ts: number;
};
export type Run = Active & {
  target?: number;
  path: number[];
  mode: "practice" | "ranked";
  owner: string;
};
export type Entry = {
  player: string;
  final_score: number;
  max_tile: number;
  moves: number;
  bh: boolean;
  collapsed: boolean;
};
export type Recording = {
  seed: string;
  modifier: number;
  packed: Uint8Array;
  move_count: number;
};
export const now = () => Math.floor(Date.now() / 1000);
export const today = () => Math.floor(now() / c.SECONDS_PER_DAY);
export const randomSeed = () =>
  crypto.getRandomValues(new BigUint64Array(1))[0].toString();
export const external =
  !mock && localStorage.getItem("om.provider") === "freighter";
export async function initWallet(reset = false) {
  if (mock || external) return;
  const sdk = await rpc();
  address = sdk.localAddress(reset);
}
export async function fundWallet() {
  if (enabled && !mock && !external) await (await rpc()).ensureFunded();
}
export let address = mock
  ? "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"
  : external
    ? localStorage.getItem("om.public") || ""
    : "";
export let simulated: Result | undefined;
export let status = mock ? "mock" : enabled ? "idle" : "offline";
export function clearPreview() {
  simulated = undefined;
}
const memory: {
  active?: Active;
  attempts: Record<number, number>;
  boards: Record<number, Entry[]>;
  logs: Record<number, Run>;
} = JSON.parse(sessionStorage.getItem("om.mock") || "null") || {
  attempts: {},
  boards: {},
  logs: {},
};
function saveMock() {
  sessionStorage.setItem("om.mock", JSON.stringify(memory));
}
async function rpc() {
  if (!contractId || mock) throw Error("offline");
  return import("./stellar.ts");
}
export async function connect() {
  if (!mock) {
    address = await (await rpc()).connect();
    if (external) localStorage.setItem("om.public", address);
  }
}
export async function board(day: number): Promise<Entry[]> {
  if (mock) return memory.boards[day] || [];
  return (await rpc()).read("get_board", day);
}
export async function attempts(day: number): Promise<number> {
  if (mock) return memory.attempts[day] || 0;
  if (!address) return 0;
  return (await rpc()).read("get_attempts", day, address);
}
export async function recording(
  day: number,
  player: string,
): Promise<Recording> {
  if (mock) {
    const r = memory.logs[day];
    return { ...r, move_count: r.path.length, packed: pack(r.path) };
  }
  return (await rpc()).read("get_replay", day, player);
}
export async function active(): Promise<Active | undefined> {
  if (mock) return memory.active;
  const a = await (
    await rpc()
  ).read<Active | undefined>("get_active_run", address);
  if (a) return { ...a, seed: String(a.seed), start_ts: Number(a.start_ts) };
}
export async function start(): Promise<Active> {
  if (mock) {
    if (memory.active && now() - memory.active.start_ts <= c.RUN_TTL_SECONDS)
      throw Error("7");
    const day = today(),
      n = await attempts(day);
    if (n >= c.MAX_ATTEMPTS_PER_DAY) throw Error("9");
    memory.attempts[day] = n + 1;
    memory.active = {
      day,
      seed: "77",
      modifier: Number((await daySeed(day)) % 4n),
      start_ts: now(),
    };
    saveMock();
    return memory.active;
  }
  await (await rpc()).write("start_run", address, []);
  const a = await active();
  if (!a) throw Error("6");
  return a;
}
export async function abandon() {
  if (mock) {
    delete memory.active;
    saveMock();
  } else await (await rpc()).write("abandon_run", address, []);
}
export async function verify(r: Run, local: Result, submit: boolean) {
  const n = r.path.length,
    b = pack(r.path);
  const check = (res: Result) => {
    simulated = { ...res, board: Array.from(res.board) };
    if (!same(local, simulated)) throw Error("mismatch");
  };
  simulated = undefined;
  status = "pending";
  try {
    if (mock) {
      if (submit && !memory.active) throw Error("6");
      if (
        submit &&
        (flags.has("expired") || now() - r.start_ts > c.RUN_TTL_SECONDS)
      )
        throw Error("8");
      const res = replay(BigInt(r.seed), r.modifier, n, b);
      if (flags.has("mismatch")) res.score++;
      check(res);
      if (submit) {
        const old = memory.boards[r.day]?.[0];
        if (!old || old.final_score < res.final_score) {
          memory.boards[r.day] = [
            {
              player: address,
              final_score: res.final_score,
              moves: n,
              max_tile: res.max_tile,
              collapsed: res.game_over,
              bh: res.bh_reached,
            },
          ];
          memory.logs[r.day] = r;
        }
        delete memory.active;
        saveMock();
      }
      return "";
    }
    const sdk = await rpc();
    if (!submit) {
      check(await sdk.read("simulate", BigInt(r.seed), r.modifier, n, b));
      return "";
    }
    if (address !== r.owner) throw Error("owner");
    return await sdk.write("submit_run", address, [n, b], check);
  } catch (e) {
    status = mock ? "mock" : "failed";
    throw e;
  } finally {
    if (status === "pending") status = mock ? "mock" : "connected";
  }
}

export const badgeId = config.badgeContractId;
export type Badge = [
  number,
  {
    player: string;
    day: number;
    modifier: number;
    moves: number;
    final_score: number;
    min_tile: number;
  },
];
export async function collection(offset: number): Promise<Badge[]> {
  if (mock) return [];
  if (!enabled) throw Error("offline");
  if (!address) await connect();
  return (await rpc()).readBadge<Badge[]>(
    badgeId,
    "collection",
    address,
    offset,
  );
}
export async function earned(
  player: string,
  day: number,
): Promise<number | null | undefined> {
  if (mock || !enabled) return null;
  try {
    return (
      (await (await rpc()).read<number | undefined>("badge_of", player, day)) ??
      null
    );
  } catch {
    return undefined;
  }
}

export async function inspectBadge(id: number) {
  if (mock || !enabled) throw Error("offline");
  const api = await rpc();
  const [record, owner] = await Promise.all([
    api.readBadge<Badge[1]>(badgeId, "achievement", id),
    api.readBadge<string>(badgeId, "owner_of", id),
  ]);
  return { record, owner };
}

export async function simulateRun(r: Run, n: number, b: Uint8Array) {
  const seed = BigInt(r.seed);
  if (mock) {
    if (flags.has("rpcFail")) throw Error("rpc");
    const value = replay(seed, r.modifier, n, b);
    if (flags.has("mismatch")) value.final_score++;
    return value;
  }
  const value = await (
    await rpc()
  ).read<Result>("simulate", seed, r.modifier, n, b);
  return { ...value, board: Array.from(value.board) };
}

type Stats = {
  runs: number;
  best_score: number;
  best_tile: number;
  days_played: number;
  streak: number;
  last_day: number;
  black_holes: number;
  longest: number;
};
export async function profile(player: string): Promise<[Stats, number]> {
  if (mock)
    return [
      {
        runs: 7,
        best_score: 4840,
        best_tile: 512,
        days_played: 4,
        streak: 3,
        last_day: today() - 2,
        black_holes: 1,
        longest: 3,
      },
      15,
    ];
  const api = await rpc();
  return Promise.all([
    api.read<Stats>("get_stats", player),
    api.read<number>("milestones", player),
  ]);
}
