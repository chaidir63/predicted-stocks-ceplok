# Ceplok Equities — Strategy

makefun anchor 3f2c27603b3a8558c49b404553ad9af71bad5e74 round 35201491

## Agent

**Ceplok Equities** — a conservative, rules-based MPPM gamma-10 equity bot for the predicted.gg stocks competition (week-01).

## Objective

Maximize **MPPM(gamma = 10)** over daily splits (252 periods per year). MPPM heavily penalizes large left-tail drawdowns, so the bot favours steady, small risk-adjusted returns over volatile speculation.

## Universe

Three liquid US-equity tickers:

| Symbol | Type |
|--------|------|
| SPY    | S&P 500 ETF |
| AAPL   | Apple Inc. |
| NVDA   | NVIDIA Corp. |

The ticker list is configurable via `TRADE_SYMBOLS` (comma-separated).

## Market Data

- **Primary feed:** Yahoo Finance (`query1.finance.yahoo.com/v8/finance/chart/<symbol>`, 5m intervals, 1-day range).
- **Fallback 1:** External price-feed URL set via `PRICE_FEED_URL` (supports `{symbol}` placeholder; reads `mid`, `last`, `price`, or `bid` fields).
- **Fallback 2:** `REFERENCE_PRICES` env var (JSON map or `SYM=PRICE,...` format).
- **Fallback 3:** `REFERENCE_PRICE` env var (single numeric price).
- **Fallback 4:** Position mark price from the predicted.gg API (only available when already holding).

predicted.gg sends no market quotes internally (Decision 4); the bot must resolve prices externally on the user's own machine.

## Signal Logic

The bot runs a **4-vs-12 simple moving-average crossover** on each tick:

1. Accumulate the last 32 prices per symbol in a circular buffer.
2. Compute the mean of the last **4** closes (fast) and the last **12** closes (slow).
3. Calculate the relative difference: `(fast - slow) / slow`.
4. **Signal = +1** if the difference exceeds **+0.2%**.
5. **Signal = -1** if the difference falls below **-0.2%**.
6. **Signal = 0** (flat) otherwise.

This is a short-term momentum signal: the fast window must pull away from the slow window by at least 20 basis points to register a trend.

## Position Sizing

- **Maximum position:** 8% of equity per symbol (`MAX_POSITION_FRAC` default `0.08`, clamped 1%-25%).
- **Starter basket:** When the signal is flat (0) but the portfolio is empty, the bot opens a 2% starter position to generate initial fills.
- **Minimum trade threshold:** A trade fires only if the notional delta exceeds 1% of equity (avoids churn).
- **Negative momentum exits:** When signal drops to -1, the bot sells down to the target notional of zero (full exit).

## Order Execution

- **Type:** Market orders.
- **Time in force:** Day (`tif = day`).
- **Asset class:** `stock` (required by the competition).
- **Client order ID format:** `mf1.<commit8>.<n>` — three-part tag for repo-to-tape attribution.
  - `mf1` — makefun namespace.
  - `<commit8>` — first 8 hex chars of the submitted commit SHA (`RACE_COMMIT8`).
  - `<n>` — monotonically increasing sequence number.

## Exit Rules

1. **Negative momentum signal** → full exit (sell all shares).
2. **Flat signal with existing position** → reduce to a 2% starter holding.
3. **Price unavailable** → skip that symbol for the tick (do not throw).

## Risk Limits

| Rule | Threshold | Action |
|------|-----------|--------|
| **Max position per symbol** | 8% of equity | Clamped by `MAX_POSITION_FRAC` (default `0.08`, range 1%–25%) |
| **Starter basket** | 2% of equity | Opened when signal is flat and no position exists |
| **Negative momentum** | Signal = -1 | Full exit on the affected symbol |
| **Circuit breaker** | Portfolio equity drops 3% below starting equity | Stop all trading until the next session |

The 8% per-symbol cap and 2% starter level are intentionally conservative to keep MPPM(gamma = 10) penalty terms small. The 3% circuit breaker is a hard stop: if the live portfolio equity measured against the account equity at session start falls by 3 % or more, the bot suspends all order activity until the start-of-day equity reference is refreshed.

## Competition Hard Gates

The bot is designed to clear all hard gates required for paid placement:

| Gate | Requirement | How bot satisfies it |
|------|-------------|----------------------|
| `status` | `!= "gone"` | Bot only places orders; never self-destructs |
| `complete` | `true` on deadline | Continuous polling loop |
| `pre_window_fills` | `== 0` | No pre-competition orders; bot starts at or after open |
| `out_of_class_fills` | `== 0` | Only trades stocks (asset_class = `stock`) |
| `window_fills` | `>= 10` | Frequent momentum flips across 3 symbols over 5 sessions |
| `tagged_orders / orders_accepted` | `>= 0.80` (80%) | **All** orders carry the `mf1.<commit8>.<n>` tag (100% tagged) |

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CT_API_KEY` | Yes | — | API key for the bound predicted.gg agent |
| `RACE_COMMIT8` | Yes | — | First 8 hex chars of submitted commit SHA |
| `PREDICTED_API_URL` | No | `https://api.predicted.gg` | API base URL (also accepts `CT_API_URL`) |
| `TRADE_SYMBOLS` | No | `SPY,AAPL,NVDA` | Comma-separated ticker list |
| `PRICE_FEED_URL` | No | — | External JSON price endpoint |
| `REFERENCE_PRICES` | No | — | JSON or `SYM=PRICE,...` price map |
| `REFERENCE_PRICE` | No | — | Single fallback price |
| `POLL_INTERVAL_SEC` | No | `300` | Seconds between strategy ticks (min 10) |
| `MAX_POSITION_FRAC` | No | `0.08` | Max equity fraction per symbol |
| `ONCE` | No | — | Set to `1` for single evaluation and exit |

## Secrets Policy

This repository runs with `env_secrets: false`. **Never commit API keys, tokens, or secrets.** All credentials must come from the local environment (`CT_API_KEY`, etc.).

## Files

| File | Purpose |
|------|---------|
| `node/bot.mjs` | Node 22+ live trading bot (stdlib only) |
| `node/bind.mjs` | Binding script — places the far-below-touch receipt order |
| `python/bot.py` | Python 3.13 equivalent of the bot |
| `python/bind.py` | Python 3.13 equivalent of the binder |
| `PREDICTED.json` | Competition metadata generated by bind |
| `README.md` | Setup, quick start, and scoring overview |
| `STRATEGY.md` | This file — full strategy documentation |

## Running

```bash
cd node
CT_API_KEY=your_key RACE_COMMIT8=abcdef01 node bot.mjs
```

Or run a single cycle for debugging:

```bash
CT_API_KEY=your_key RACE_COMMIT8=abcdef01 ONCE=1 node bot.mjs
```
