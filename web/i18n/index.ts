export let zh = (
  localStorage.getItem("om.lang") || navigator.language
).startsWith("zh");
export function toggle() {
  zh = !zh;
  localStorage.setItem("om.lang", zh ? "zh" : "en");
}
export const tr = (en: string, cn: string) => (zh ? cn : en);
export const mode = (m: number) =>
  tr(
    ["Clear Skies", "Nebula", "Solar Wind", "Supernova"][m],
    ["晴空", "星云", "太阳风", "超新星"][m],
  );
export const tile = (e: number) =>
  tr(
    [
      "",
      "Dust",
      "Pebble",
      "Rock",
      "Asteroid",
      "Moon",
      "Planet",
      "Gas Giant",
      "Star",
      "Black Hole",
      "Quasar",
      "Galaxy",
      "Cosmos",
    ][Math.min(e, 12)],
    [
      "",
      "星尘",
      "碎石",
      "岩石",
      "小行星",
      "卫星",
      "行星",
      "气态巨星",
      "恒星",
      "黑洞",
      "类星体",
      "星系",
      "宇宙",
    ][Math.min(e, 12)],
  );
export function error(code: string) {
  const map: Record<string, string[]> = {
    1: ["No shift. Try a different direction.", "这个方向移不动，换个方向吧。"],
    2: ["This run is over. Start a new one.", "本局已结束，请开始新一局。"],
    3: ["Invalid move encoding.", "移动记录格式错误。"],
    4: [
      "Play at least one move. Limit 2,048.",
      "请先移动一步。最多 2,048 步。",
    ],
    5: [
      "Too fast. Wait for the next ledger and retry.",
      "操作太快，请等几秒再试。",
    ],
    6: [
      "No active run. It may already be submitted.",
      "找不到对局，可能已提交。",
    ],
    7: [
      "Finish or abandon your active run first.",
      "请先继续或放弃未完成的对局。",
    ],
    8: ["Run expired after two hours.", "已超过两小时，本局已过期。"],
    9: [
      "All five attempts used. Try again tomorrow.",
      "今天五次机会已用完，明天再来。",
    ],
    10: ["Badge contract already set.", "徽章合约已设置。"],
    11: ["Administrator only.", "仅管理员可操作。"],
    12: [
      "Enter a whole number from 0 to 18446744073709551615.",
      "请输入 0 到 18446744073709551615 之间的整数。",
    ],
    offline: [
      "Testnet unavailable. Reconnect and reload. Practice works offline.",
      "测试网暂不可用。请联网后刷新，或离线练习。",
    ],
    storage: [
      "Wallet storage unavailable. Check browser storage or reset the test wallet.",
      "无法读取钱包，请检查浏览器存储或重置测试钱包。",
    ],
    fund: [
      "Testnet funding failed. Select ranked play to retry.",
      "测试币充值失败，点击排位重试。",
    ],
    wallet: [
      "Connect a funded Varial (Freighter) testnet account.",
      "请连接已有测试币的 Varial (Freighter) 测试网钱包。",
    ],
    params: [
      "Contract rules differ. Ranked play stopped.",
      "合约规则不一致，排位已停止。",
    ],
    timeout: [
      "Confirmation pending. Check the active run before retrying.",
      "等待确认超时，请先查看对局状态。",
    ],
    owner: [
      "Reconnect the account that started this run.",
      "请连接开始本局时使用的钱包。",
    ],
    mismatch: [
      "ENGINE MISMATCH · Submission blocked",
      "引擎结果不一致，已阻止提交",
    ],
    save: [
      "Save unavailable or changed in another tab. Reload before continuing.",
      "存档不可用或已在其他标签页更改。请刷新。",
    ],
    rpc: [
      "Network unavailable. Your moves are saved.",
      "网络不可用。移动记录已保留。",
    ],
  };
  return (map[code] || map.rpc)[zh ? 1 : 0];
}
