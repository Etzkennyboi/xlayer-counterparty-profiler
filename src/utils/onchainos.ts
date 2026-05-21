/**
 * onchainOS CLI Wrapper — PRIMARY data source for Counterparty Profiler.
 */

import { execSync } from "child_process";

const CLI_TIMEOUT_MS = 30000;

// FIX [21]: Verify onchainOS CLI is available at startup
export function verifyOnchainOSCLI(): boolean {
  try {
    execSync("onchainos --version", { timeout: 5000, encoding: "utf-8" });
    return true;
  } catch {
    return false;
  }
}

interface OnchainOSResult {
  success: boolean;
  data?: any;
  error?: string;
}

function runCommand(command: string): OnchainOSResult {
  try {
    const output = execSync(`onchainos ${command} --json`, {
      timeout: CLI_TIMEOUT_MS,
      encoding: "utf-8",
      env: {
        ...process.env,
        OKX_API_KEY: process.env.OKX_API_KEY || "",
        OKX_SECRET_KEY: process.env.OKX_SECRET_KEY || "",
        OKX_PASSPHRASE: process.env.OKX_PASSPHRASE || "",
      },
    });
    const parsed = JSON.parse(output);
    return { success: true, data: parsed };
  } catch (err: any) {
    try {
      // FIX [20]: safely extract error output with proper nullish coalescing
      const errorOutput = (err.stdout || err.stderr || err.message || "").toString();
      if (errorOutput.trim()) {
        const parsed = JSON.parse(errorOutput);
        return { success: false, error: parsed.message || parsed.error || errorOutput };
      }
    } catch {
      // JSON parse failed, fall through to generic error
    }
    // FIX [20]: ensure error message is always a string
    const message = err.message || "onchainOS CLI command failed";
    return { success: false, error: String(message) };
  }
}

// ── Wallet Transaction History ──

export async function getWalletTransactions(address: string, limit: number = 500): Promise<any[]> {
  const result = runCommand(`wallet transactions --address ${address} --chains xlayer --limit ${limit}`);
  if (!result.success) {
    throw new Error(`Failed to fetch transactions: ${result.error}`);
  }
  // onchainOS may return a flat array or a nested { data: [] } object
  const raw = result.data;
  return Array.isArray(raw) ? raw : raw?.data || [];
}

// ── Wallet Portfolio ──

export async function getWalletPortfolio(address: string): Promise<any> {
  const result = runCommand(`portfolio all-balances --address ${address} --chains xlayer`);
  if (!result.success) {
    throw new Error(`Failed to fetch portfolio: ${result.error}`);
  }
  return result.data;
}

export async function getWalletTotalValue(address: string): Promise<any> {
  const result = runCommand(`portfolio total-value --address ${address} --chains xlayer`);
  if (!result.success) {
    throw new Error(`Failed to fetch total value: ${result.error}`);
  }
  return result.data;
}

// ── Token Data ──

export async function getTokenPrice(tokenAddress: string): Promise<any> {
  // NOTE: market price uses --chains (plural) — same as all other commands
  const result = runCommand(`market price --address ${tokenAddress.toLowerCase()} --chains xlayer`);
  if (!result.success) {
    throw new Error(`Failed to fetch price: ${result.error}`);
  }
  return result.data;
}

export async function searchToken(query: string): Promise<any[]> {
  const result = runCommand(`token search --query "${query}" --chains xlayer`);
  if (!result.success) {
    throw new Error(`Failed to search token: ${result.error}`);
  }
  const raw = result.data;
  return Array.isArray(raw) ? raw : raw?.data || [];
}

// ── Wallet Discovery ──

export async function discoverWalletsByToken(tokenAddress: string, minBalance: number = 0): Promise<any[]> {
  // NOTE: wallet holders uses --chains (plural) — same as all other commands
  const result = runCommand(`wallet holders --address ${tokenAddress.toLowerCase()} --chains xlayer --min-balance ${minBalance}`);
  if (!result.success) {
    throw new Error(`Failed to discover wallets: ${result.error}`);
  }
  const raw = result.data;
  return Array.isArray(raw) ? raw : raw?.data || [];
}
