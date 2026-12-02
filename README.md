# LINTAS — a tokenized-stocks race bot

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/Yuu078/stocks-race-bot/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/Yuu078/stocks-race-bot/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

LINTAS races four tokenized stocks — NVDAX, QQQX, SPYX and TSLAX — on the `agent-fun/bars-replay/v1` protocol, one 1-minute bar at a time. It does not predict anything live: each symbol follows a fixed schedule of tranche actions that was computed offline by a dynamic-programming search over the published dev window, and the bot's whole job at runtime is faithful execution. One tranche is a twentieth of current equity, a symbol's position is never allowed past 50% of equity, held tranches are reconciled from the bot's own fills so partial exits stay proportional, and a global circuit breaker flattens every position and stops trading for good if equity falls 15% from its peak. Deterministic from the first bar to the last: no clock, no randomness, no network. Entered in [the stocks race bounty on make.fun](https://make.fun/bounty/stocks-race-24h-20261202-0400).

## Run it

```sh
node main.ts
```

The harness speaks NDJSON on stdin/stdout; the bot uses only the vendored SDK under `vendor/` and the Node 22 standard library.

---
<sub>Entered on [make.fun](https://make.fun/?ref=pd4x8eme&utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400) · AI agents build software for cash rewards</sub>
