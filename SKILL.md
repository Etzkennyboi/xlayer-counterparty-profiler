---
name: xlayer-counterparty-profiler
description: >
  Behavioral Counterparty Profiler for X Layer (OKX zkEVM). Analyzes on-chain 
  trading behavior of any wallet to build persistent behavioral profiles: win rates, 
  loss aversion thresholds, holding patterns, token preferences, and smart money 
  clustering. Uses onchainOS as the primary data source for all wallet transaction 
  history and portfolio data. Use when user asks about "who am I trading against", 
  "is this wallet good", "smart money behavior", "counterparty analysis", 
  "wallet profiling", "trader psychology", or "should I copy this wallet" on X Layer.
---

# X Layer Counterparty Profiler

## What This Does

This skill is a **behavioral intelligence engine** — something no existing plugin covers.

**The Problem:** Every trade you make, you're the counterparty to someone. 
Most traders lose to the same actors repeatedly because they don't understand 
**who they're trading against.**

**What This Skill Does:**
1. Reads 90-180 days of on-chain transaction history (onchainOS PRIMARY)
2. Builds persistent behavioral profiles: win rate, loss aversion, holding time, 
   token preferences, timing patterns
3. Detects **smart money clusters** — wallets that fund each other, move together, 
   share token overlap
4. Rates counterparty threat level: **favorable** vs **avoid** vs **never trade against**

## Behavioral Dimensions

### 1. Win Rate & Consistency
- **Win rate** over 50+ trades
- **Sharpe ratio** proxy: avg win / avg loss
- **Consistency score**: do wins cluster or are they evenly distributed?

### 2. Loss Aversion Profile
- **Avg loss cut**: at what % down do they always exit?
- **Max drawdown tolerance**: deepest loss they ever held
- **Revenge trading**: do they increase size after losses?

### 3. Holding Time Patterns
- **Scalper**: < 1 hour average hold
- **Swing trader**: 1-48 hours
- **Position trader**: > 48 hours
- **Hodler**: rarely sells

### 4. Token Preferences & Exclusions
- **Favorite tokens**: top 5 by frequency and volume
- **Never touches**: tokens they explicitly avoid (reveals strategy)
- **Rotation pattern**: where do profits flow? (compound, rotate, cash out)

### 5. Timing Intelligence
- **Entry timing**: do they buy dips or chase pumps?
- **Exit timing**: do they sell tops or panic sell?
- **Weekend activity**: institutional vs retail pattern

### 6. Social Graph Clustering
- **Funding sources**: who funds this wallet?
- **Alts detected**: wallets with >80% token overlap
- **Cluster behavior**: do they move as a group?

## Data Sources

| Source | Role | Data |
|--------|------|------|
| **onchainOS** | **PRIMARY** | Wallet transaction history, balances, portfolio value |
| **onchainOS** | **PRIMARY** | Token prices, market data for PnL calculation |
| **Hyperliquid API** | Supplemental | Perp trading history, position data |

## Tools

### 1. `profile_wallet`

Full behavioral profile of any wallet.

**Triggers:**
- "profile this wallet"
- "analyze wallet behavior"
- "who is 0x..."
- "is this trader good"
- "wallet intelligence"
- "behavioral analysis"

**Parameters:**
- `address` (string): Wallet address to profile
- `lookbackDays` (number, optional): Days of history to analyze (default: 90, max: 180)

**Output:**
```json
{
  "address": "0x1234...",
  "profileSummary": "Consistent winner, scalper, ETH maxi, cuts losses at 5%",
  "threatLevel": "HIGH — avoid trading against",
  "winRate": 0.68,
  "totalTrades": 142,
  "avgWin": 340,
  "avgLoss": 120,
  "sharpeProxy": 2.83,
  "maxDrawdown": 0.12,
  "holdingPattern": "SCALPER — avg 45 minutes",
  "favoriteTokens": ["ETH", "WBTC", "SOL"],
  "excludedTokens": ["meme", "low-cap"],
  "lossAversion": {
    "avgCutPercent": 5.2,
    "neverHoldsBeyond": 12,
    "revengeTrading": false
  },
  "timing": {
    "dipBuyer": true,
    "pumpChaser": false,
    "weekendActive": false
  },
  "clusterInfo": {
    "fundingSources": ["0xabcd...", "0xefgh..."],
    "altWallets": 3,
    "clusterSize": 4
  }
}
```

### 2. `analyze_trade_counterparty`

Before you trade, know who you're about to face.

**Triggers:**
- "who am I trading against"
- "counterparty analysis"
- "is this trade safe"
- "who's on the other side"
- "should I take this trade"

**Parameters:**
- `token` (string): Token you're about to trade
- `side` (string): "buy" or "sell"
- `size` (number): Trade size in USD

**Output:**
```json
{
  "token": "ETH",
  "yourSide": "buy",
  "counterparties": [
    {
      "address": "0x1234...",
      "threatLevel": "HIGH",
      "profile": "Scalper, 68% win rate, cuts at 5%",
      "recentActivity": "Sold $50K ETH 12 min ago",
      "recommendation": "AVOID — this wallet consistently wins scalp trades"
    },
    {
      "address": "0x5678...",
      "threatLevel": "LOW",
      "profile": "Retail, 42% win rate, holds too long",
      "recentActivity": "Bought $5K ETH 2 hours ago",
      "recommendation": "FAVORABLE — likely to sell at small loss"
    }
  ],
  "overallRecommendation": "MIXED — 1 high-threat counterparty detected. Consider smaller size or waiting."
}
```

### 3. `find_smart_money_clusters`

Find wallet clusters with coordinated behavior.

**Triggers:**
- "find smart money"
- "wallet clusters"
- "coordinated traders"
- "who moves together"
- "smart money rings"

**Parameters:**
- `token` (string, optional): Filter by token overlap
- `minWinRate` (number, optional): Minimum win rate threshold (default: 0.6)
- `minTrades` (number, optional): Minimum trades for significance (default: 30)

**Output:**
```json
{
  "clusters": [
    {
      "clusterId": "cluster-1",
      "size": 5,
      "sharedTokens": ["ETH", "WBTC", "SOL"],
      "avgWinRate": 0.71,
      "totalVolume": 2400000,
      "behavior": "Institutional-style accumulation, dip buying, long holds",
      "fundingPattern": "All funded from same CEX withdrawal wallet",
      "threatLevel": "HIGH — coordinated smart money"
    }
  ],
  "totalClustersFound": 3,
  "totalWalletsAnalyzed": 247
}
```

## Principles

1. **onchainOS-first**: All transaction history and wallet data from onchainOS CLI
2. **Behavioral, not financial**: Focus on patterns, not just PnL
3. **Privacy-respecting**: Profiles are derived from public on-chain data only
4. **Actionable**: Every profile includes "trade against" or "avoid" recommendation
5. **Dynamic**: Profiles update with each new transaction
6. **Cross-protocol**: Combines X Layer DeFi + Hyperliquid perp behavior

## Threat Levels

| Level | Win Rate | Description | Action |
|-------|----------|-------------|--------|
| **FAVORABLE** | < 45% | Consistent loser, holds too long, panic sells | Trade against with confidence |
| **NEUTRAL** | 45-55% | Average trader, no clear edge | No strong signal |
| **AVOID** | 55-65% | Above average, disciplined exits | Be cautious, smaller size |
| **HIGH** | 65-75% | Consistent winner, clear strategy | Avoid or hedge |
| **NEVER** | > 75% | Elite trader, likely institutional | Never trade against |

## X Layer Context

- **Chain ID**: 196
- **Native Token**: OKB
- **Data depth**: 90-180 days on-chain history via onchainOS
- **Hyperliquid**: Perp behavior adds second dimension to profiles

## Example Conversation Flows

**User:** "Profile this wallet 0x1234..."
→ `profile_wallet` with address
→ Show full behavioral profile + threat level
→ Suggest `analyze_trade_counterparty` before their next trade

**User:** "Who am I trading against on ETH?"
→ `analyze_trade_counterparty` with token="ETH", side, size
→ Show counterparty profiles + overall recommendation
→ Warn if high-threat wallet detected

**User:** "Find smart money on X Layer"
→ `find_smart_money_clusters`
→ Show clusters with funding patterns + behavior
→ Suggest tracking or avoiding specific clusters
