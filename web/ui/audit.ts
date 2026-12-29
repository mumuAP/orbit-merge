import { replay, same, pack, type Result } from "../engine/index.ts";
import { simulateRun, mock, type Entry, type Run } from "../chain/index.ts";
import { tr as t } from "../i18n/index.ts";
type Check = { local: Result; remote: Result; row: Entry; ok: boolean };
let check: Check | undefined,
  failed = false,
  change: Result | number | "rpc" | undefined;
export async function audit(run: Run, row: Entry) {
  check = undefined;
  failed = false;
  change = undefined;
  try {
    const local = replay(
      BigInt(run.seed),
      run.modifier,
      run.path.length,
      pack(run.path),
    );
    const remote = await simulateRun(run, run.path.length, pack(run.path));
    const ok =
      same(local, remote) &&
      local.moves === row.moves &&
      local.game_over === row.collapsed &&
      local.final_score === row.final_score &&
      local.max_tile === row.max_tile &&
      local.bh_reached === row.bh;
    check = { local, remote, row, ok };
  } catch {
    failed = true;
  }
}
export async function tamper(run: Run, bad: boolean) {
  const moves = run.path.slice();
  moves[moves.length - 1] = (moves.at(-1)! + 1) % 4;
  try {
    change = await simulateRun(
      run,
      moves.length,
      bad ? new Uint8Array() : pack(moves),
    );
  } catch (e) {
    change =
      e instanceof Error && /^\d+$/.test(e.message) ? Number(e.message) : "rpc";
    if (change === "rpc") {
      failed = true;
      check = undefined;
    }
  }
}
export function panel() {
  const yes = (x: boolean) => (x ? t("Yes", "是") : t("No", "否"));
  const values = (name: string, r: Entry | Result) =>
    `<tr><th>${name}</th><td>${r.final_score}</td><td>${r.max_tile}</td><td>${r.moves}</td><td>${yes("collapsed" in r ? r.collapsed : r.game_over)}</td></tr>`;
  return `<section class="audit"><div><button class="pill" id="audit">${t("Verify this run", "验证本局")}</button>
 <strong id="verdict" data-match="${check?.ok}">${failed ? t("Unable to verify", "无法验证") : check?.ok ? (mock ? t("Local match", "本地一致") : t("Verified", "验证通过")) : t("Mismatch", "结果不符")}</strong></div>
 <small>${mock ? t("Local simulation", "本地模拟") : t("Read-only simulation · no transaction", "只读模拟 · 不发送交易")}</small>
 ${check ? `<table><thead><tr><th>${t("Source", "来源")}</th><th>${t("Score", "得分")}</th><th>${t("Tile", "最高块")}</th><th>${t("Moves", "步数")}</th><th>${t("Collapsed", "坍塌")}</th></tr></thead><tbody>${values(t("Local", "本地"), check.local) + values(mock ? t("Mock", "模拟") : t("Contract", "合约"), check.remote) + values(t("Board", "榜单"), check.row)}</tbody></table>` : ""}
 <b>${t("Tamper test", "篡改试试")}</b> · ${t("The contract computes the score. It accepts no claimed score.", "合约自行计分，不接收自报分数。")}
 <div><button id="badBytes" class="pill">${t("Erase move bytes", "清空走法字节")}</button><button id="changeMove" class="pill">${t("Rotate last move", "改变最后一步")}</button></div>
 <strong id="changed" aria-live="polite">${change === "rpc" ? t("Simulation unavailable", "模拟失败") : typeof change === "number" ? t("Rejected · error #", "已拒绝 · 错误码 #") + change : change ? t("Modified score · ", "修改后得分 · ") + change.final_score : ""}</strong></section>`;
}
