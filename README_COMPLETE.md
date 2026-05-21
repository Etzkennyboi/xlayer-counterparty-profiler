# X Layer Counterparty Profiler

**Behavioral Intelligence Engine for On-Chain Trading**

The X Layer Counterparty Profiler analyzes wallet trading behavior to answer the critical question: **"Who am I trading against, and should I fear them?"**

## 🎯 Problem It Solves

Every trade you make on X Layer, you're the counterparty to someone. Most traders lose repeatedly because they don't understand **who they're trading against**. This skill builds persistent behavioral profiles of wallets to:

- **Identify elite traders** to avoid
- **Find consistent losers** to trade with
- **Detect smart money clusters** coordinating trades
- **Make data-driven counterparty decisions** before executing

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- `onchainos` CLI installed: `npm install -g onchainos`
- OKX API credentials (free tier OK)

### Installation

```bash
# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Add your credentials to .env
OKX_API_KEY=your-api-key
OKX_SECRET_KEY=your-secret-key
OKX_PASSPHRASE=your-passphrase
PORT=3000
```

### Start Server

```bash
# Production build
npm run build
npm start

# Development (hot reload)
npm run dev
```

Server will start at `http://localhost:3000`

## 📊 Core Capabilities

### 1. Profile Wallet

Builds a complete behavioral profile of any wallet address.

**Request:**
```bash
curl -X POST http://localhost:3000/execute \
  -H "Content-Type: application/json" \
  -d '{
    "tool": "profile_wallet",
    "params": {
      "address": "0x742d35Cc6634C0532925a3b844Bc1e8c33e33E7C",
      "lookbackDays": 90
    }
  }'
```

**Response:**
```json
{
  "tool": "profile_wallet",
  "result": {
    "address": "0x742d35Cc6634C0532925a3b844Bc1e8c33e33E7C",
    "profileSummary": "Consistent winner, SCALPER, ETH maxi, cuts at 3.2%",
    "threatLevel": "HIGH — avoid trading against",
    "winRate": 0.72,
    "totalTrades": 128,
    "avgWin": 450.50,
    "avgLoss": 220.30,
    "sharpeProxy": 2.04,
    "maxDrawdown": 1840,
    "holdingPattern": "SCALPER — avg < 1 hour",
    "favoriteTokens": ["ETH", "WBTC", "USDC"],
    "excludedTokens": ["HYPE", "PEPE"],
    "lossAversion": {
      "avgCutPercent": 3.2,
      "neverHoldsBeyond": 8.5,
      "revengeTrading": false
    },
    "timing": {
      "dipBuyer": true,
      "pumpChaser": false,
      "weekendActive": false
    }
  }
}
```

**Profile Dimensions:**

| Dimension | Meaning |
|-----------|---------|
| **Win Rate** | % of trades with positive PnL |
| **Sharpe Proxy** | Average win / average loss (risk-adjusted return) |
| **Max Drawdown** | Largest loss ever held |
| **Holding Pattern** | Scalper (< 1h), Day Trader (1-6h), Swing (6-48h), Position (2-7d), Hodler (> 7d) |
| **Loss Aversion** | At what % down do they always exit? |
| **Timing** | Do they buy dips or chase pumps? |
| **Token Preferences** | Which tokens do they specialize in? |

### 2. Analyze Trade Counterparty

Before executing a trade, analyze who you'll be trading against.

**Request:**
```bash
curl -X POST http://localhost:3000/execute \
  -H "Content-Type: application/json" \
  -d '{
    "tool": "analyze_trade_counterparty",
    "params": {
      "token": "ETH",
      "side": "buy",
      "size": 5000
    }
  }'
```

**Response:**
```json
{
  "tool": "analyze_trade_counterparty",
  "result": {
    "token": "ETH",
    "yourSide": "buy",
    "size": 5000,
    "counterparties": [
      {
        "address": "0x7a23...4f21",
        "threatLevel": "HIGH — avoid trading against",
        "profile": "Consistent winner, SCALPER, cuts at 5%",
        "recentActivity": "Recently active on ETH (142 trades analyzed)",
        "recommendation": "AVOID — elite trader, strong edge"
      }
    ],
    "overallRecommendation": "CAUTION — 1 elite trader present. Consider reduced size."
  }
}
```

### 3. Find Smart Money Clusters

Discover coordinated wallet clusters on X Layer.

**Request:**
```bash
curl -X POST http://localhost:3000/execute \
  -H "Content-Type: application/json" \
  -d '{
    "tool": "find_smart_money_clusters",
    "params": {
      "token": "ETH",
      "minWinRate": 0.65,
      "minTrades": 30
    }
  }'
```

**Response:**
```json
{
  "tool": "find_smart_money_clusters",
  "result": {
    "clusters": [
      {
        "clusterId": "cluster-0",
        "size": 5,
        "sharedTokens": ["ETH", "WBTC", "SOL"],
        "avgWinRate": 0.71,
        "totalVolume": 2400000,
        "behavior": "Coordinated scalping — high frequency, quick exits",
        "fundingPattern": "Cluster members detected with token overlap",
        "threatLevel": "HIGH — coordinated smart money"
      }
    ],
    "totalClustersFound": 1,
    "totalWalletsAnalyzed": 47
  }
}
```

## 📡 API Endpoints

### Health Check
```bash
GET /health
```

### Agent Discovery (A2A Protocol)
```bash
GET /agent.json
```

### List Tools
```bash
GET /tools
```

### Execute Tool
```bash
POST /execute
Content-Type: application/json

{
  "tool": "tool_name",
  "params": { "param1": "value1" }
}
```

## 🔐 Rate Limiting

- **General API**: 100 requests per 15 minutes per IP
- **Tool Execution**: 20 requests per minute per IP

Rate limit headers included in all responses:
```
RateLimit-Limit: 100
RateLimit-Remaining: 95
RateLimit-Reset: 1621234567
```

## 📊 Behavioral Metrics Explained

### Win Rate
- **Meaning**: Percentage of trades that make money
- **Range**: 0-100%
- **Interpretation**:
  - 65%+: Consistent winner, elite trader
  - 55-65%: Above average
  - 45-55%: Average
  - <45%: Consistent loser

### Sharpe Proxy
- **Formula**: Average Win / Average Loss
- **Meaning**: Risk-adjusted return (like Sharpe ratio)
- **Interpretation**:
  - 2.0+: Elite risk management
  - 1.0-2.0: Good risk management
  - <1.0: Poor risk management

### Holding Pattern
- **SCALPER** (< 1 hour): High frequency, quick profits
- **DAY_TRADER** (1-6 hours): Daily swings
- **SWING_TRADER** (6-48 hours): Multi-day positions
- **POSITION_TRADER** (2-7 days): Week-long positions
- **HODLER** (> 7 days): Long-term accumulation

### Loss Aversion
- **Meaning**: How quickly they exit losing positions
- **Example**: 5% = they exit positions at 5% loss
- **Interpretation**:
  - 1-3%: Very aggressive stop loss (elite discipline)
  - 5-10%: Normal retail trader
  - 15%+: Holds too long (weak discipline)

### Threat Level Classification

| Level | Criteria | Your Action |
|-------|----------|-------------|
| **NEVER** | >75% win, Sharpe >2 | NEVER trade against |
| **HIGH** | >65% win, Sharpe >1.5 | AVOID - reduced size |
| **AVOID** | >55% win, Sharpe >1 | CAUTION - be careful |
| **NEUTRAL** | 45-55% win | NORMAL - standard trading |
| **FAVORABLE** | <35% win | TRADE WITH - edge for you |

## 🛠️ Configuration

### Environment Variables

```bash
# Required
OKX_API_KEY=your-api-key
OKX_SECRET_KEY=your-secret-key
OKX_PASSPHRASE=your-passphrase

# Optional
PORT=3000 (default: 3000)
XLAYER_RPC_URL=https://xlayer.drpc.org (default: public RPC)
```

### onchainos CLI Setup

```bash
# Install globally
npm install -g onchainos

# Configure credentials
onchainos config set OKX_API_KEY your-key
onchainos config set OKX_SECRET_KEY your-secret
onchainos config set OKX_PASSPHRASE your-passphrase

# Verify installation
onchainos --version
```

## 📖 Use Cases

### 1. Risk Assessment Before Trading
```javascript
// Check if you should trade against a specific wallet
const analysis = await analyzeTradeCounterparty("ETH", "buy", 1000);
if (analysis.overallRecommendation.includes("AVOID")) {
  // Reduce size or wait for better entry
}
```

### 2. Smart Money Following
```javascript
// Detect elite traders coordinating trades
const clusters = await findSmartMoneyClusters({
  token: "ETH",
  minWinRate: 0.75,
  minTrades: 50
});
// Follow the NEVER-level traders
```

### 3. Retail Trading Targets
```javascript
// Find consistent losers to trade with
const profile = await profileWallet(address, 90);
if (profile.threatLevel.includes("FAVORABLE")) {
  // This is a retail trader with poor edge
  // Trade confidently with reduced risk
}
```

### 4. Pattern Recognition
```javascript
// Identify scalpers vs long-term holders
const profile = await profileWallet(address);
if (profile.holdingPattern.includes("SCALPER")) {
  // Avoid quick/aggressive entries
} else if (profile.holdingPattern.includes("HODLER")) {
  // Less pressure for immediate moves
}
```

## 🔍 Data Sources

| Source | Purpose | Data |
|--------|---------|------|
| **onchainOS** | PRIMARY | Wallet transactions, portfolio data, price history |
| **Hyperliquid** | Supplemental | Perpetual trading data (future) |
| **X Layer RPC** | Fallback | Direct on-chain verification |

## 📈 Performance Considerations

- **Wallet Profiling**: ~5-30 seconds per wallet (depends on transaction volume)
- **Cluster Detection**: ~15-60 seconds (analyzes 50+ wallets)
- **API Rate Limits**: 100/15min general, 20/1min for tool execution
- **Caching**: Currently real-time (add caching layer for production)

## ⚠️ Limitations & Known Issues

1. **Sample Data Mode** (if onchainOS unavailable):
   - Returns representative but not real data
   - Install `onchainos` CLI for full functionality

2. **Historical Data**:
   - Analyzes up to 180 days of history (default: 90)
   - Limited by onchainOS data retention

3. **Multi-Chain**:
   - Currently X Layer only
   - Extensible to other chains

4. **Real-Time Latency**:
   - 5-30 second profiling time
   - Not suitable for sub-second decisions

## 🚀 Development

### Build
```bash
npm run build
```

### Development Server (with hot reload)
```bash
npm run dev
```

### Type Checking
```bash
npx tsc --noEmit
```

## 📝 Contributing

Issues and PRs welcome! Please:
1. Add tests for new features
2. Update README with new endpoints
3. Follow existing code style
4. Add type safety where possible

## 📄 License

MIT

## 🤝 Support

- **Documentation**: See [SKILL.md](SKILL.md) for full behavioral dimensions
- **Issues**: Open a GitHub issue
- **Discord**: Link to community (if applicable)

---

## 🏆 Why This Skill?

Most traders lose to the same actors repeatedly because they don't understand **who they're trading against**. This skill changes that by providing:

✓ **Behavioral profiles** of any wallet
✓ **Threat level ratings** (NEVER/HIGH/AVOID/NEUTRAL/FAVORABLE)
✓ **Smart money clustering** to identify coordinated actors
✓ **Actionable recommendations** before you trade

**Problem**: "Why do I keep losing to 0x7a23...?"
**Solution**: "Profile shows 72% win rate scalper → reduce size or wait"

---

**Built for the Agentic Wallet Competition**
**Chain**: X Layer (Chain ID: 196)
**Data Source**: onchainOS
**Version**: 1.0.0
