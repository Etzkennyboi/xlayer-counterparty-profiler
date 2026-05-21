/**
 * Agent Tool Definitions — Counterparty Profiler interface.
 */

import * as profiler from "../services/profiler";

// FIX [22]: Better type definitions for tool parameters
interface ProfileWalletParams {
  address: string;
  lookbackDays?: number;
}

interface TradeCounterpartyParams {
  token: string;
  side: "buy" | "sell";
  size: number;
}

interface SmartMoneyClustersParams {
  token?: string;
  minWinRate?: number;
  minTrades?: number;
}

export interface ToolDef {
  name: string;
  description: string;
  category: string;
  parameters: Record<string, any>;
  // FIX [22]: Use unknown + type guards instead of any
  handler: (params: unknown) => Promise<unknown>;
}

export const tools: ToolDef[] = [
  {
    name: "profile_wallet",
    description:
      "Builds a full behavioral profile of any wallet address: win rate, loss aversion, holding patterns, token preferences, timing intelligence, and social graph clustering. Uses onchainOS as the primary data source for transaction history and portfolio data. Returns threat level and actionable trading recommendation.",
    category: "intelligence",
    parameters: {
      type: "object",
      properties: {
        address: {
          type: "string",
          description: "Wallet address to profile (0x...)",
        },
        lookbackDays: {
          type: "number",
          description: "Days of history to analyze (default: 90, max: 180)",
          default: 90,
        },
      },
      required: ["address"],
    },
    handler: async (params: unknown) => {
      // FIX [22]: Type guard for params
      const p = params as ProfileWalletParams;
      // FIX [17]: validate address format before hitting onchainOS
      if (!p.address || !/^0x[0-9a-fA-F]{40}$/.test(p.address)) {
        throw new Error("Invalid address: must be a 0x-prefixed 42-character hex string");
      }
      // FIX [16]: clamp lookbackDays at the tool layer as well (profiler also clamps internally)
      const lookbackDays = Math.min(Math.max(p.lookbackDays || 90, 1), 180);
      const profile = await profiler.profileWallet(p.address, lookbackDays);
      return {
        ...profile,
        profiledAt: new Date().toISOString(),
        dataSource: "onchainOS (Transaction History + Portfolio)",
      };
    },
  },

  {
    name: "analyze_trade_counterparty",
    description:
      "Before executing a trade, analyze who you're about to be the counterparty to. Scans recent order flow and wallet profiles to identify high-threat or favorable counterparties. Returns overall recommendation: proceed, caution, or avoid. Uses onchainOS for wallet data and transaction history.",
    category: "intelligence",
    parameters: {
      type: "object",
      properties: {
        token: {
          type: "string",
          description: "Token symbol you're trading (ETH, BTC, etc.)",
        },
        side: {
          type: "string",
          enum: ["buy", "sell"],
          description: "Your side of the trade",
        },
        size: {
          type: "number",
          description: "Trade size in USD",
        },
      },
      required: ["token", "side", "size"],
    },
    handler: async (params: unknown) => {
      // FIX [22]: Type guard for params
      const p = params as TradeCounterpartyParams;
      const analysis = await profiler.analyzeTradeCounterparty(
        p.token,
        p.side,
        p.size
      );
      return {
        ...analysis,
        analyzedAt: new Date().toISOString(),
        dataSource: "onchainOS (Wallet Data) + Hyperliquid API (Order Flow)",
      };
    },
  },

  {
    name: "find_smart_money_clusters",
    description:
      "Discovers coordinated wallet clusters on X Layer: wallets funded from the same source, with >80% token overlap, and similar behavioral patterns. Filters by minimum win rate and trade count for statistical significance. Uses onchainOS for all wallet transaction history and portfolio data.",
    category: "intelligence",
    parameters: {
      type: "object",
      properties: {
        token: {
          type: "string",
          description: "Filter clusters by token overlap (optional)",
        },
        minWinRate: {
          type: "number",
          description: "Minimum win rate threshold (default: 0.6)",
          default: 0.6,
        },
        minTrades: {
          type: "number",
          description: "Minimum trades for significance (default: 30)",
          default: 30,
        },
      },
    },
    handler: async (params: unknown) => {
      // FIX [22]: Type guard for params
      const p = params as SmartMoneyClustersParams;
      const clusters = await profiler.findSmartMoneyClusters({
        token: p.token,
        minWinRate: p.minWinRate || 0.6,
        minTrades: p.minTrades || 30,
      });
      return {
        ...clusters,
        discoveredAt: new Date().toISOString(),
        dataSource: "onchainOS (Transaction History + Portfolio)",
      };
    },
  },
];

export function getTool(name: string): ToolDef | undefined {
  return tools.find((t) => t.name === name);
}
