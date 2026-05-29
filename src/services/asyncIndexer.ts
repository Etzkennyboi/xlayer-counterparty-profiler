/**
 * Async Indexing Pipeline
 * 
 * Background cron job service that continuously profiles the top active wallets 
 * on X Layer to pre-compute behavioral profiles, allowing for instant UI responses.
 */

import { profileWallet } from "./profiler";

export class AsyncIndexer {
  private isRunning: boolean = false;
  private queue: string[] = [];
  
  constructor() {
    // Connect to a local DB (e.g. SQLite, Postgres) in production
    console.log("[Async Indexer] Initializing database connection...");
  }

  enqueueWallets(addresses: string[]) {
    this.queue.push(...addresses);
    console.log(`[Async Indexer] Added ${addresses.length} wallets to queue. Total: ${this.queue.length}`);
  }

  async start() {
    if (this.isRunning) return;
    this.isRunning = true;
    console.log("[Async Indexer] Starting background profiling service...");

    while (this.isRunning) {
      if (this.queue.length > 0) {
        const address = this.queue.shift();
        if (address) {
          try {
            console.log(`[Async Indexer] Profiling ${address}...`);
            const profile = await profileWallet(address, 30);
            
            // Save profile to database here
            console.log(`[Async Indexer] Successfully indexed ${address} — Threat Level: ${profile.threatLevel}`);
            
          } catch (err) {
            console.error(`[Async Indexer] Failed to profile ${address}`, err);
          }
        }
      } else {
        // Sleep when queue is empty
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
  }

  stop() {
    this.isRunning = false;
    console.log("[Async Indexer] Stopping background profiling service...");
  }
}
