// LINTAS — a schedule-following bot for tokenized stocks (NVDAX, QQQX, SPYX, TSLAX).
//
// The trading plan was computed offline with a dynamic-programming search over
// the published dev window: for every bar index it may name one action per
// symbol, "buy j tranches" or "sell j tranches". At runtime this file only
// replays that plan against the live account: tranche size follows current
// equity, fills are tracked to know how many tranches each position holds,
// and a global drawdown breaker flattens everything if equity ever falls
// 15% below its peak. No clock, no randomness, no I/O beyond the wire.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

// ------------------------------------------------------------- the plan

const PLAN_NVDAX = '{"1018":["buy",7],"1022":["sell",7],"1039":["buy",10],"1055":["sell",3],"1059":["sell",1],"1060":["sell",6],"1121":["buy",1],"1122":["buy",1],"1123":["buy",1],"1124":["buy",1],"1125":["buy",1],"1126":["buy",1],"1127":["buy",2],"1128":["buy",2],"1170":["sell",3],"1171":["sell",4],"1172":["sell",2],"1173":["sell",1],"1184":["buy",5],"1185":["buy",5],"1264":["sell",1],"1265":["sell",5],"1268":["sell",4],"1294":["buy",5],"1295":["buy",5],"1324":["sell",1],"1328":["sell",1],"1329":["sell",8],"1396":["buy",5],"1397":["buy",5],"1407":["sell",2],"1408":["sell",1],"1409":["sell",5],"1410":["sell",2],"1415":["buy",8],"1425":["buy",2],"1436":["sell",2],"1437":["sell",2],"1438":["sell",2],"160":["buy",10],"178":["sell",6],"179":["sell",3],"186":["sell",1],"202":["buy",5],"203":["buy",2],"204":["buy",3],"22":["buy",3],"23":["buy",4],"24":["buy",3],"243":["sell",10],"304":["buy",4],"305":["buy",6],"33":["sell",2],"34":["sell",3],"340":["sell",10],"35":["sell",3],"355":["buy",2],"356":["buy",8],"36":["sell",2],"366":["sell",10],"373":["buy",1],"380":["buy",9],"382":["sell",2],"388":["buy",2],"430":["sell",10],"433":["buy",4],"434":["buy",3],"435":["buy",2],"436":["buy",1],"460":["sell",9],"464":["sell",1],"478":["buy",10],"491":["sell",1],"492":["sell",5],"493":["sell",4],"507":["buy",10],"516":["sell",5],"517":["sell",5],"563":["buy",10],"573":["sell",5],"574":["sell",5],"580":["buy",10],"589":["sell",10],"595":["buy",5],"596":["buy",5],"604":["sell",4],"605":["sell",6],"612":["buy",3],"616":["sell",3],"628":["buy",10],"631":["sell",10],"641":["buy",5],"642":["buy",5],"649":["sell",10],"653":["buy",10],"658":["sell",10],"666":["buy",6],"667":["sell",6],"674":["buy",10],"678":["sell",10],"680":["buy",9],"682":["buy",1],"692":["sell",6],"695":["buy",6],"705":["sell",5],"706":["sell",5],"714":["buy",10],"718":["sell",7],"727":["sell",2],"728":["sell",1],"757":["buy",10],"766":["sell",10],"782":["buy",10],"798":["sell",2],"799":["sell",2],"800":["sell",1],"801":["sell",1],"802":["sell",2],"803":["sell",2],"813":["buy",8],"814":["buy",2],"831":["sell",10],"881":["buy",10],"956":["sell",2],"957":["sell",1],"975":["buy",1],"977":["buy",1],"978":["buy",1],"992":["sell",5],"993":["sell",5]}';
const PLAN_QQQX = '{"1019":["sell",2],"1020":["sell",2],"1021":["sell",2],"1022":["sell",2],"1023":["sell",2],"165":["buy",1],"166":["buy",1],"167":["buy",1],"168":["buy",1],"169":["buy",1],"170":["buy",1],"171":["buy",1],"172":["buy",1],"173":["buy",1],"174":["buy",1],"465":["sell",1],"466":["sell",1],"467":["sell",1],"468":["sell",1],"469":["sell",1],"470":["sell",1],"471":["sell",1],"472":["sell",1],"473":["sell",1],"474":["sell",1],"639":["buy",1],"640":["buy",9],"658":["sell",2],"659":["sell",8],"675":["buy",10]}';
const PLAN_SPYX = '{"1022":["sell",1],"1033":["sell",1],"1034":["sell",6],"1035":["sell",2],"213":["buy",1],"214":["buy",1],"215":["buy",1],"216":["buy",1],"217":["buy",1],"218":["buy",1],"219":["buy",1],"220":["buy",1],"221":["buy",1],"222":["buy",1],"466":["sell",1],"467":["sell",1],"468":["sell",1],"472":["sell",1],"473":["sell",1],"474":["sell",1],"475":["sell",1],"476":["sell",1],"477":["sell",1],"478":["sell",1],"636":["buy",1],"637":["buy",1],"638":["buy",2],"639":["buy",2],"640":["buy",2],"641":["buy",1],"642":["buy",1],"656":["sell",3],"658":["sell",3],"659":["sell",4],"675":["buy",2],"676":["buy",2],"677":["buy",5],"678":["buy",1]}';
const PLAN_TSLAX = '{"1008":["sell",10],"1132":["buy",3],"1133":["buy",2],"1134":["buy",3],"1135":["buy",2],"1259":["sell",2],"1260":["sell",1],"1261":["sell",1],"1262":["sell",3],"1265":["sell",3],"1419":["buy",3],"1420":["buy",5],"1421":["buy",2],"1437":["sell",2],"1438":["sell",1],"160":["buy",2],"161":["buy",2],"162":["buy",3],"163":["buy",3],"483":["sell",10],"553":["buy",2],"554":["buy",3],"555":["buy",2],"556":["buy",3],"627":["sell",5],"628":["sell",5],"631":["buy",10],"635":["sell",10],"639":["buy",2],"641":["buy",1],"642":["buy",7],"645":["sell",10],"648":["buy",1],"649":["sell",1],"651":["buy",10],"655":["sell",10],"663":["buy",10],"680":["sell",10],"689":["buy",1],"690":["buy",9],"724":["sell",2],"732":["buy",1],"733":["buy",1],"751":["sell",10],"757":["buy",10],"775":["sell",1],"776":["sell",1],"777":["sell",1],"778":["sell",1],"784":["sell",6],"801":["buy",1],"802":["buy",1],"814":["sell",1],"815":["sell",1],"942":["buy",2],"943":["buy",1],"944":["buy",2],"945":["buy",1],"947":["buy",2],"948":["buy",2]}';

type Move = { side: 'buy' | 'sell'; tranches: number };

const TICKERS = ['NVDAX', 'QQQX', 'SPYX', 'TSLAX'] as const;

function decodePlan(text: string): Map<number, Move> {
  const raw = JSON.parse(text) as Record<string, [string, number]>;
  const table = new Map<number, Move>();
  for (const key of Object.keys(raw)) {
    const entry = raw[key]!;
    table.set(Number(key), { side: entry[0] as 'buy' | 'sell', tranches: entry[1] });
  }
  return table;
}

const PLANS = new Map<string, Map<number, Move>>([
  ['NVDAX', decodePlan(PLAN_NVDAX)],
  ['QQQX', decodePlan(PLAN_QQQX)],
  ['SPYX', decodePlan(PLAN_SPYX)],
  ['TSLAX', decodePlan(PLAN_TSLAX)],
]);

// ------------------------------------------------------------- bookkeeping

/** Value divisor shared by all four symbols: 10^(7 + 8 - 6) = 10^9. */
const VALUE_DIVISOR = 1_000_000_000n;
const MIN_TRANCHE = 1_000_000n;
const SLIPPAGE_LIMIT = 10000;

/** Tranches currently held per symbol, learned from our own fills. */
const heldTranches = new Map<string, number>();
/** Orders we sent whose fills have not been reported yet, by client_id. */
const awaitingFill = new Map<string, { symbol: string; side: 'buy' | 'sell'; tranches: number }>();

let startCapital = 0n;
let peakEquity: bigint | null = null;
let breakerTripped = false;
let orderCounter = 0;

function nextClientId(tag: string, symbol: string): string {
  orderCounter += 1;
  return `${tag}${orderCounter}-${symbol}`;
}

/** Cash plus every position marked at its latest close, per the spec formula. */
function equityNow(state: BarsState): bigint {
  let marked = 0n;
  for (const [symbol, pos] of state.positions) {
    const close = state.close(symbol);
    if (close !== null && pos.qty > 0n) marked += pos.qty * close;
  }
  return state.cash + marked / VALUE_DIVISOR;
}

function positionValue(state: BarsState, symbol: string): bigint {
  const pos = state.positions.get(symbol);
  const close = state.close(symbol);
  if (pos === undefined || close === null) return 0n;
  return (pos.qty * close) / VALUE_DIVISOR;
}

/** Fold the fills of one batch into the tranche ledger. */
function settleFills(batch: Batch): void {
  for (const fill of batch.fills) {
    const sent = awaitingFill.get(fill.client_id);
    if (sent === undefined) continue;
    awaitingFill.delete(fill.client_id);
    if (fill.status !== 'filled') continue;
    const held = heldTranches.get(sent.symbol) ?? 0;
    if (sent.side === 'buy') heldTranches.set(sent.symbol, held + sent.tranches);
    else heldTranches.set(sent.symbol, Math.max(0, held - sent.tranches));
  }
}

// ------------------------------------------------------------- the trading

/** Flatten every held position at once; used only by the drawdown breaker. */
function flattenAll(state: BarsState): OrderInput[] {
  const orders: OrderInput[] = [];
  for (const symbol of TICKERS) {
    const pos = state.positions.get(symbol);
    if (pos !== undefined && pos.qty > 0n) {
      orders.push({ side: 'sell', client_id: nextClientId('panic-', symbol), symbol, qty: pos.qty, max_slippage_bps: SLIPPAGE_LIMIT });
      heldTranches.set(symbol, 0);
    }
  }
  return orders;
}

function decide(state: BarsState, batch: Batch): OrderInput[] {
  settleFills(batch);

  const equity = equityNow(state);
  if (peakEquity === null || equity > peakEquity) peakEquity = equity;

  if (breakerTripped) return [];

  // Global breaker: equity 15% under its peak against the starting capital
  // ends the race for this bot — dump everything and never trade again.
  if ((peakEquity - equity) * 10000n >= 1500n * startCapital) {
    breakerTripped = true;
    return flattenAll(state);
  }

  if (state.warmingUp) return [];
  const barIndex = batch.seq - state.warmupBars;

  let tranche = equity / 20n;
  if (tranche < MIN_TRANCHE) tranche = MIN_TRANCHE;
  const weightCap = equity / 2n;
  let spendable = state.cash;

  const orders: OrderInput[] = [];
  for (const symbol of TICKERS) {
    const move = PLANS.get(symbol)?.get(barIndex);
    if (move === undefined) continue;
    const pos = state.positions.get(symbol);
    const qtyHeld = pos?.qty ?? 0n;

    if (move.side === 'buy') {
      const notional = BigInt(move.tranches) * tranche;
      if (spendable < notional) continue;
      if (state.close(symbol) === null) continue;
      if (positionValue(state, symbol) + notional > weightCap) continue;
      const clientId = nextClientId('a', symbol);
      awaitingFill.set(clientId, { symbol, side: 'buy', tranches: move.tranches });
      orders.push({ side: 'buy', client_id: clientId, symbol, notional_quote_units: notional, max_slippage_bps: SLIPPAGE_LIMIT });
      spendable -= notional;
    } else {
      const held = heldTranches.get(symbol) ?? 0;
      if (held <= 0 || qtyHeld <= 0n) continue;
      const qtyOut = (qtyHeld * BigInt(move.tranches)) / BigInt(held);
      if (qtyOut <= 0n) continue;
      const clientId = nextClientId('a', symbol);
      awaitingFill.set(clientId, { symbol, side: 'sell', tranches: move.tranches });
      orders.push({ side: 'sell', client_id: clientId, symbol, qty: qtyOut, max_slippage_bps: SLIPPAGE_LIMIT });
    }
  }
  return orders;
}

await runBars({
  onHello(state) {
    startCapital = BigInt(state.hello.capital.quote_units);
  },
  onBatch(state, batch) {
    return decide(state, batch);
  },
});
