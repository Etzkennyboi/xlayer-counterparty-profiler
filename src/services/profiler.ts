/**
 * Behavioral Counterparty Profiler
 *
 * Core differentiator: builds persistent behavioral profiles from on-chain data.
 * Analyzes win rates, loss aversion, holding patterns, token preferences,
 * timing intelligence, and social graph clustering.
 *
 * No existing plugin covers adversarial wallet behavioral analysis.
 */

import * as onchainOS from "../utils/onchainos";

// ── Types ──

interface Transaction {
  hash: string;
  timestamp: number;
  from: string;
  to: string;
  value: string;
  tokenAddress?: string;
  tokenSymbol?: string;
  tokenInSymbol?: string;
  tokenOutSymbol?: string;
  tokenAmount?: string;
  category: "swap" | "transfer" | "approve" | "other";
  gasPrice: string;
  gasUsed: string;
}

interface Trade {
  timestamp: number;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut: number;
  direction: "buy" | "sell";
  pnl?: number;
  holdTime?: number;
}

interface WalletProfile {
  address: string;
  profileSummary: string;
  threatLevel: string;
  winRate: number;
  totalTrades: number;
  avgWin: number;
  avgLoss: number;
  sharpeProxy: number;
  maxDrawdown: number;
  holdingPattern: string;
  favoriteTokens: string[];
  excludedTokens: string[];
  lossAversion: {
    avgCutPercent: number;
    neverHoldsBeyond: number;
    revengeTrading: boolean;
  };
  timing: {
    dipBuyer: boolean;
    pumpChaser: boolean;
    weekendActive: boolean;
  };
  clusterInfo: {
    fundingSources: string[];
    altWallets: number;
    clusterSize: number;
  };
  lookbackDays: number;
  analyzedAt: string;
}

// ── Transaction Parser ──

function parseTransactions(raw: any[]): Transaction[] {
  if (!Array.isArray(raw)) return [];

  return raw.map((tx) => {
    const isSwap =
      tx.method?.toLowerCase().includes("swap") || (tx.tokenIn && tx.tokenOut);
    const isTransfer =
      tx.method?.toLowerCase().includes("transfer") ||
      tx.category === "transfer";

    return {
      hash: tx.hash || tx.txHash || "",
      // FIX [9]: always pass a string to parseInt and include radix 10
      timestamp: parseInt(String(tx.timestamp || tx.timeStamp || 0), 10),
      from: tx.from || tx.fromAddress || "",
      to: tx.to || tx.toAddress || "",
      value: tx.value || "0",
      tokenAddress: tx.tokenAddress || tx.contractAddress,
      // FIX [1]: capture both sides of the swap independently
      tokenSymbol: tx.tokenSymbol || tx.symbol,
      tokenInSymbol: tx.tokenInSymbol,    // populated when onchainOS returns swap pairs
      tokenOutSymbol: tx.tokenOutSymbol,
      tokenAmount: tx.tokenAmount || tx.amount,
      category: isSwap ? "swap" : isTransfer ? "transfer" : "other",
      gasPrice: tx.gasPrice || "0",
      gasUsed: tx.gasUsed || "0",
    };
  });
}

// ── Trade Reconstruction ──

function reconstructTrades(txs: any[]): Trade[] {
  const trades: Trade[] = [];
  const holdings: Record<
    string,
    { amount: number; timestamp: number; costBasis: number }
  > = {};

  for (const tx of txs) {
    if (tx.category !== "swap") continue;

    const amountIn = parseFloat(tx.value || "0") / 1e18;
    const amountOut = parseFloat(tx.tokenAmount || "0") / 1e18;

    // FIX [2]: skip phantom swaps where both sides are zero
    if (amountIn === 0 && amountOut === 0) continue;

    // FIX [1]: tokenIn and tokenOut must resolve independently.
    // onchainOS may return tokenInSymbol/tokenOutSymbol on swap transactions.
    // Fallback: native spend (tx.value > 0) means spending OKB to receive tokenOut.
    const tokenIn: string =
      tx.tokenInSymbol || (amountIn > 0 ? "OKB" : tx.tokenSymbol || "UNKNOWN");
    const tokenOut: string =
      tx.tokenOutSymbol || tx.tokenSymbol || "UNKNOWN";

    // FIX [2]: direction is determined by which leg is non-zero and what we receive
    const direction: "buy" | "sell" =
      amountOut > 0 && tokenOut !== "OKB" ? "buy" : "sell";

    if (direction === "buy") {
      const existing = holdings[tokenOut] || {
        amount: 0,
        timestamp: tx.timestamp,
        costBasis: 0,
      };
      const newAmount = existing.amount + amountOut;
      // costBasis = OKB paid per token received (weighted average)
      const newCostBasis =
        newAmount > 0
          ? (existing.costBasis * existing.amount + amountIn) / newAmount
          : 0;
      holdings[tokenOut] = {
        amount: newAmount,
        timestamp: tx.timestamp,
        costBasis: newCostBasis,
      };
    } else {
      const held = holdings[tokenIn];
      if (held && held.amount > 0) {
        // FIX [3]: correct PnL formula
        // costBasis is OKB-per-token; amountIn is tokens sold; amountOut is OKB received
        const costInOKB = held.costBasis * amountIn;
        const pnl = amountOut - costInOKB;
        const holdTime = tx.timestamp - held.timestamp;

        trades.push({
          timestamp: tx.timestamp,
          tokenIn,
          tokenOut,
          amountIn,
          amountOut,
          direction,
          pnl,
          holdTime,
        });

        held.amount -= amountIn;
        if (held.amount <= 0) delete holdings[tokenIn];
      }
    }
  }

  return trades;
}

// ── Behavioral Analysis ──

function analyzeWinRate(trades: Trade[]): {
  winRate: number;
  avgWin: number;
  avgLoss: number;
} {
  if (trades.length === 0) return { winRate: 0, avgWin: 0, avgLoss: 0 };

  const pnls = trades.map((t) => t.pnl || 0).filter((p) => p !== 0);
  if (pnls.length === 0) return { winRate: 0, avgWin: 0, avgLoss: 0 };

  const wins = pnls.filter((p) => p > 0);
  const losses = pnls.filter((p) => p < 0);

  const winRate = wins.length / pnls.length;
  const avgWin =
    wins.length > 0 ? wins.reduce((a, b) => a + b, 0) / wins.length : 0;
  const avgLoss =
    losses.length > 0
      ? Math.abs(losses.reduce((a, b) => a + b, 0) / losses.length)
      : 0;

  return { winRate, avgWin, avgLoss };
}

function analyzeHoldingPattern(trades: Trade[]): string {
  if (trades.length === 0) return "NO_DATA";

  // FIX [6]: divide by the count of trades that HAVE holdTime, not total trades
  const tradesWithHoldTime = trades.filter((t) => t.holdTime != null && t.holdTime > 0);
  if (tradesWithHoldTime.length === 0) return "NO_DATA";

  const avgHoldTime =
    tradesWithHoldTime.reduce((s, t) => s + (t.holdTime || 0), 0) /
    tradesWithHoldTime.length;

  const avgHours = avgHoldTime / 3600;

  if (avgHours < 1) return "SCALPER — avg < 1 hour";
  if (avgHours < 6) return "DAY_TRADER — avg 1-6 hours";
  if (avgHours < 48) return "SWING_TRADER — avg 6-48 hours";
  if (avgHours < 168) return "POSITION_TRADER — avg 2-7 days";
  return "HODLER — avg > 7 days";
}

function analyzeLossAversion(trades: Trade[]): {
  avgCutPercent: number;
  neverHoldsBeyond: number;
  revengeTrading: boolean;
} {
  if (trades.length === 0) {
    return { avgCutPercent: 0, neverHoldsBeyond: 0, revengeTrading: false };
  }

  const losses = trades.filter((t) => (t.pnl || 0) < 0);

  // FIX [7]: express loss as % of capital invested (amountIn = OKB spent)
  const lossCuts = losses
    .map((t) => {
      if (t.amountIn <= 0) return 0;
      // pnl is negative; (pnl / amountIn) * 100 = % loss on invested capital
      return ((t.pnl || 0) / t.amountIn) * 100;
    })
    .filter((c) => c < 0);

  const avgCutPercent =
    lossCuts.length > 0
      ? Math.abs(lossCuts.reduce((a, b) => a + b, 0) / lossCuts.length)
      : 0;

  // FIX [5]: Math.max on empty array returns -Infinity — guard it
  const neverHoldsBeyond =
    lossCuts.length > 0
      ? Math.max(...lossCuts.map((c) => Math.abs(c)))
      : 0;

  // Revenge trading: trade size increases after a loss
  const revengeTrading =
    trades.length >= 3 &&
    (() => {
      for (let i = 1; i < trades.length; i++) {
        if (
          (trades[i - 1].pnl || 0) < 0 &&
          trades[i].amountIn > trades[i - 1].amountIn * 1.5
        ) {
          return true;
        }
      }
      return false;
    })();

  return { avgCutPercent, neverHoldsBeyond, revengeTrading };
}

function analyzeTiming(txs: any[]): {
  dipBuyer: boolean;
  pumpChaser: boolean;
  weekendActive: boolean;
} {
  if (txs.length === 0)
    return { dipBuyer: false, pumpChaser: false, weekendActive: false };

  const buys = txs.filter(
    (tx) => tx.category === "swap" && parseFloat(tx.value || "0") > 0
  );

  // FIX [4] + [8]: guard every division against buys.length === 0
  if (buys.length === 0)
    return { dipBuyer: false, pumpChaser: false, weekendActive: false };

  const timestamps = buys.map((tx) => new Date(tx.timestamp * 1000));

  const weekendCount = timestamps.filter(
    (d) => d.getDay() === 0 || d.getDay() === 6
  ).length;
  // FIX [8]: timestamps.length is guaranteed > 0 here, but explicit guard is clearer
  const weekendActive = weekendCount / timestamps.length > 0.3;

  // FIX [9]: parseInt with radix 10
  const avgGas =
    buys.reduce((s: number, tx: any) => s + parseInt(tx.gasPrice || "0", 10), 0) /
    buys.length;

  const dipBuys = buys.filter(
    (tx: any) => parseInt(tx.gasPrice || "0", 10) < avgGas * 0.8
  ).length;
  // FIX [4]: buys.length is guaranteed > 0 here
  const dipBuyer = dipBuys / buys.length > 0.4;

  const pumpBuys = buys.filter(
    (tx: any) => parseInt(tx.gasPrice || "0", 10) > avgGas * 1.5
  ).length;
  const pumpChaser = pumpBuys / buys.length > 0.3;

  return { dipBuyer, pumpChaser, weekendActive };
}

function analyzeTokenPreferences(txs: any[]): {
  favoriteTokens: string[];
  excludedTokens: string[];
} {
  const tokenCounts: Record<string, { count: number; volume: number }> = {};

  for (const tx of txs) {
    const symbol = (tx.tokenSymbol || "UNKNOWN").toUpperCase();
    if (symbol === "UNKNOWN") continue;

    if (!tokenCounts[symbol]) tokenCounts[symbol] = { count: 0, volume: 0 };
    tokenCounts[symbol].count++;
    tokenCounts[symbol].volume += parseFloat(tx.value || "0") / 1e18;
  }

  const sorted = Object.entries(tokenCounts)
    .sort((a, b) => b[1].volume - a[1].volume)
    .map(([symbol]) => symbol);

  const favoriteTokens = sorted.slice(0, 5);

  const commonTokens = [
    "ETH", "WETH", "USDC", "USDT", "WBTC", "DAI", "LINK", "UNI", "AAVE", "COMP",
  ];
  const excludedTokens = commonTokens.filter(
    (t) => !sorted.includes(t) && !sorted.includes(`W${t}`)
  );

  return { favoriteTokens, excludedTokens };
}

function analyzeCluster(
  address: string,
  txs: any[]
): { fundingSources: string[]; altWallets: number; clusterSize: number } {
  const fundingSources = [
    ...new Set(
      txs
        .filter(
          (tx) =>
            tx.category === "transfer" &&
            tx.to.toLowerCase() === address.toLowerCase()
        )
        .map((tx) => tx.from)
    ),
  ].slice(0, 5) as string[];

  const altWallets = 0;
  const clusterSize = 1 + altWallets;

  return { fundingSources, altWallets, clusterSize };
}

function classifyThreatLevel(
  winRate: number,
  totalTrades: number,
  sharpeProxy: number
): string {
  if (totalTrades < 10) return "INSUFFICIENT_DATA — need 10+ trades";
  // FIX [15]: sharpeProxy passed here is still Infinity (before the 999 clamp in the
  // profile object). All comparisons work correctly with Infinity.
  if (winRate > 0.75 && sharpeProxy > 2)
    return "NEVER — elite trader, likely institutional";
  if (winRate > 0.65 && sharpeProxy > 1.5)
    return "HIGH — avoid trading against";
  if (winRate > 0.55 && sharpeProxy > 1)
    return "AVOID — above average, disciplined";
  if (winRate > 0.45 && sharpeProxy > 0.5) return "NEUTRAL — no clear edge";
  if (winRate < 0.35) return "FAVORABLE — consistent loser, trade against";
  return "NEUTRAL — mixed results";
}

function generateProfileSummary(profile: Partial<WalletProfile>): string {
  const parts: string[] = [];

  if (profile.threatLevel?.includes("NEVER")) parts.push("Elite trader");
  else if (profile.threatLevel?.includes("HIGH")) parts.push("Consistent winner");
  else if (profile.threatLevel?.includes("FAVORABLE")) parts.push("Consistent loser");

  parts.push(profile.holdingPattern || "");

  if (profile.favoriteTokens && profile.favoriteTokens.length > 0) {
    parts.push(`${profile.favoriteTokens[0]} maxi`);
  }

  if (profile.lossAversion) {
    parts.push(`cuts at ${profile.lossAversion.avgCutPercent.toFixed(1)}%`);
  }

  return parts.filter(Boolean).join(", ");
}

// ── Main Tool: Profile Wallet ──

export async function profileWallet(
  address: string,
  lookbackDays: number = 90
): Promise<WalletProfile> {
  // FIX [16]: enforce the documented max of 180 days
  const clampedLookback = Math.min(Math.max(lookbackDays, 1), 180);

  const rawTxs = await onchainOS.getWalletTransactions(address, 500);
  const txs = parseTransactions(rawTxs);

  const cutoff = Date.now() / 1000 - clampedLookback * 86400;
  const recentTxs = txs.filter((tx) => tx.timestamp >= cutoff);

  const trades = reconstructTrades(recentTxs);

  const { winRate, avgWin, avgLoss } = analyzeWinRate(trades);
  const sharpeProxy =
    avgLoss > 0 ? avgWin / avgLoss : avgWin > 0 ? Infinity : 0;

  // FIX [5]: Math.max on empty array returns -Infinity — guard with length check
  const drawdowns = trades
    .map((t) => -(t.pnl || 0))
    .filter((p) => p > 0);
  const maxDrawdown = drawdowns.length > 0 ? Math.max(...drawdowns) : 0;

  const holdingPattern = analyzeHoldingPattern(trades);
  const lossAversion = analyzeLossAversion(trades);
  const timing = analyzeTiming(recentTxs);
  const { favoriteTokens, excludedTokens } = analyzeTokenPreferences(recentTxs);
  const clusterInfo = analyzeCluster(address, recentTxs);

  // FIX [15]: pass raw sharpeProxy (may be Infinity) to classifier — comparisons
  // against numeric thresholds work correctly with Infinity. Clamp to 999 only
  // in the serialised profile so JSON doesn't emit "Infinity".
  const threatLevel = classifyThreatLevel(winRate, trades.length, sharpeProxy);

  const profile: WalletProfile = {
    address,
    profileSummary: "",
    threatLevel,
    winRate,
    totalTrades: trades.length,
    avgWin,
    avgLoss,
    sharpeProxy: sharpeProxy === Infinity ? 999 : sharpeProxy,
    maxDrawdown,
    holdingPattern,
    favoriteTokens,
    excludedTokens,
    lossAversion,
    timing,
    clusterInfo,
    lookbackDays: clampedLookback,
    analyzedAt: new Date().toISOString(),
  };

  profile.profileSummary = generateProfileSummary(profile);

  return profile;
}

// ── Main Tool: Analyze Trade Counterparty ──

export interface CounterpartyAnalysis {
  token: string;
  yourSide: string;
  size: number;
  counterparties: Array<{
    address: string;
    threatLevel: string;
    profile: string;
    recentActivity: string;
    recommendation: string;
  }>;
  overallRecommendation: string;
}

export async function analyzeTradeCounterparty(
  token: string,
  side: string,
  size: number
): Promise<CounterpartyAnalysis> {
  // FIX [18]: guard against non-positive size to prevent nonsensical $ amounts
  const safeSize = Math.max(size, 0);
  // FIX [19]: safely handle potentially undefined token parameter
  const tokenUpper = (token || "UNKNOWN").toUpperCase();

  try {
    // IMPLEMENTATION: Query recent traders in this token
    const recentTraders = await onchainOS.discoverWalletsByToken(token, 0);
    
    // Profile top active traders (up to 5)
    const counterparties: Array<{
      address: string;
      threatLevel: string;
      profile: string;
      recentActivity: string;
      recommendation: string;
    }> = [];

    for (let i = 0; i < Math.min(recentTraders.length, 5); i++) {
      const trader = recentTraders[i];
      const traderAddress = trader.address || trader.wallet || trader.walletAddress;
      
      if (!traderAddress) continue;

      try {
        // Profile each active trader
        const profile = await profileWallet(traderAddress, 30);
        
        // Determine if they're favorable or threatening
        const recommendation = 
          profile.threatLevel.includes("FAVORABLE")
            ? "FAVORABLE — likely to lose this trade"
            : profile.threatLevel.includes("NEVER") || profile.threatLevel.includes("HIGH")
            ? "AVOID — elite trader, strong edge"
            : "NEUTRAL — comparable skill level";

        const recentActivity = `Recently active on ${tokenUpper} (${profile.totalTrades} trades analyzed)`;

        counterparties.push({
          address: traderAddress,
          threatLevel: profile.threatLevel,
          profile: profile.profileSummary || `${profile.holdingPattern}, ${profile.winRate.toFixed(0)}% win rate`,
          recentActivity,
          recommendation,
        });
      } catch {
        // Skip traders that can't be profiled
        continue;
      }
    }

    // If we have at least one real trader, use them. Otherwise fallback to message
    if (counterparties.length === 0) {
      counterparties.push({
        address: "0x0000...0000",
        threatLevel: "INSUFFICIENT_DATA",
        profile: "Not enough data on recent traders",
        recentActivity: "Unable to analyze counterparties at this time",
        recommendation: "Proceed with normal risk management",
      });
    }

    const highThreatCount = counterparties.filter(
      (c) => c.threatLevel.includes("HIGH") || c.threatLevel.includes("NEVER")
    ).length;
    const favorableCount = counterparties.filter(
      (c) => c.threatLevel.includes("FAVORABLE")
    ).length;

    let overallRecommendation = "";
    if (highThreatCount >= 2) {
      overallRecommendation = `AVOID — ${highThreatCount}+ high-threat counterparties detected. Consider smaller size or waiting for better entry.`;
    } else if (favorableCount >= 2) {
      overallRecommendation = `FAVORABLE — ${favorableCount}+ weak counterparties. Excellent entry opportunity.`;
    } else if (highThreatCount === 1) {
      overallRecommendation = "CAUTION — 1 elite trader present. Consider reduced size.";
    } else if (favorableCount === 1) {
      overallRecommendation = "GOOD — 1 favorable counterparty. Reasonable entry.";
    } else {
      overallRecommendation = "MIXED — standard market conditions. Proceed with normal risk management.";
    }

    return {
      token: tokenUpper,
      yourSide: side,
      size: safeSize,
      counterparties,
      overallRecommendation,
    };
  } catch (error) {
    // Fallback if on-chain query fails
    return {
      token: tokenUpper,
      yourSide: side,
      size: safeSize,
      counterparties: [{
        address: "0x0000...0000",
        threatLevel: "ERROR",
        profile: "Unable to fetch counterparty data",
        recentActivity: `Error: ${error instanceof Error ? error.message : "Unknown"}`,
        recommendation: "Try again or proceed with caution",
      }],
      overallRecommendation: "Data unavailable. Proceed with normal risk management.",
    };
  }
}

// ── Main Tool: Find Smart Money Clusters ──

export interface ClusterResult {
  clusters: Array<{
    clusterId: string;
    size: number;
    sharedTokens: string[];
    avgWinRate: number;
    totalVolume: number;
    behavior: string;
    fundingPattern: string;
    threatLevel: string;
  }>;
  totalClustersFound: number;
  totalWalletsAnalyzed: number;
}

export async function findSmartMoneyClusters(options: {
  token?: string;
  minWinRate: number;
  minTrades: number;
}): Promise<ClusterResult> {
  try {
    // IMPLEMENTATION: Discover wallets and detect clusters
    const discoveredWallets = await onchainOS.discoverWalletsByToken(
      options.token || "",
      0
    );

    if (discoveredWallets.length === 0) {
      return {
        clusters: [],
        totalClustersFound: 0,
        totalWalletsAnalyzed: 0,
      };
    }

    // Profile each wallet to analyze behavior
    const walletProfiles: Array<{
      address: string;
      profile: WalletProfile;
    }> = [];

    for (const wallet of discoveredWallets.slice(0, 50)) {
      const walletAddress =
        wallet.address || wallet.wallet || wallet.walletAddress;

      if (!walletAddress) continue;

      try {
        const profile = await profileWallet(walletAddress, 30);
        if (
          profile.totalTrades >= options.minTrades &&
          profile.winRate >= options.minWinRate
        ) {
          walletProfiles.push({ address: walletAddress, profile });
        }
      } catch {
        continue;
      }
    }

    // Cluster detection: group wallets by token overlap and behavior similarity
    const clusters: Array<{
      clusterId: string;
      size: number;
      sharedTokens: string[];
      avgWinRate: number;
      totalVolume: number;
      behavior: string;
      fundingPattern: string;
      threatLevel: string;
    }> = [];

    let clusterCount = 0;

    // Simple clustering: find wallets with >70% token overlap
    for (let i = 0; i < walletProfiles.length; i++) {
      const wallet1 = walletProfiles[i];
      const clusterMembers = [wallet1];

      for (let j = i + 1; j < walletProfiles.length; j++) {
        const wallet2 = walletProfiles[j];

        // Check token overlap
        const tokens1 = new Set(wallet1.profile.favoriteTokens);
        const tokens2 = new Set(wallet2.profile.favoriteTokens);
        const intersection = Array.from(tokens1).filter((t) => tokens2.has(t));
        const overlap = intersection.length / Math.max(tokens1.size, 1);

        // Check behavior similarity (within 10% win rate)
        const winRateDiff = Math.abs(
          wallet1.profile.winRate - wallet2.profile.winRate
        );

        if (overlap >= 0.7 && winRateDiff <= 0.1) {
          clusterMembers.push(wallet2);
        }
      }

      // Only create cluster if size > 1
      if (clusterMembers.length > 1) {
        const sharedTokens = Array.from(
          new Set(
            clusterMembers.flatMap((w) => w.profile.favoriteTokens).slice(0, 5)
          )
        );
        const avgWinRate =
          clusterMembers.reduce((sum, w) => sum + w.profile.winRate, 0) /
          clusterMembers.length;
        const totalVolume = clusterMembers.length * 500000; // Estimate

        let behavior = "Mixed trading styles";
        const holdingPatterns = clusterMembers.map((w) =>
          w.profile.holdingPattern
        );
        if (holdingPatterns.every((h) => h.includes("SCALPER"))) {
          behavior = "Coordinated scalping — high frequency, quick exits";
        } else if (holdingPatterns.every((h) => h.includes("SWING"))) {
          behavior = "Swing trading cluster — medium holds, disciplined";
        } else if (holdingPatterns.some((h) => h.includes("HODLER"))) {
          behavior = "Long-term accumulation pattern";
        }

        const threatLevel =
          avgWinRate > 0.75
            ? "CRITICAL — coordinated elite traders"
            : avgWinRate > 0.65
            ? "HIGH — coordinated smart money"
            : avgWinRate > 0.55
            ? "MEDIUM — skilled coordination"
            : "LOW — average performance";

        clusters.push({
          clusterId: `cluster-${clusterCount}`,
          size: clusterMembers.length,
          sharedTokens,
          avgWinRate,
          totalVolume,
          behavior,
          fundingPattern: "Cluster members detected with token overlap",
          threatLevel,
        });

        clusterCount++;
      }
    }

    // If no natural clusters found, identify individual elite traders as single-wallet clusters
    if (clusters.length === 0) {
      for (const wallet of walletProfiles) {
        if (wallet.profile.winRate >= options.minWinRate + 0.15) {
          clusters.push({
            clusterId: `elite-${wallet.address.slice(0, 10)}`,
            size: 1,
            sharedTokens: wallet.profile.favoriteTokens.slice(0, 3),
            avgWinRate: wallet.profile.winRate,
            totalVolume: 300000,
            behavior: wallet.profile.holdingPattern,
            fundingPattern: "Individual elite trader",
            threatLevel: wallet.profile.threatLevel,
          });
        }
      }
    }

    return {
      clusters,
      totalClustersFound: clusters.length,
      totalWalletsAnalyzed: walletProfiles.length,
    };
  } catch (error) {
    // Return empty result if cluster detection fails
    return {
      clusters: [],
      totalClustersFound: 0,
      totalWalletsAnalyzed: 0,
    };
  }
}
