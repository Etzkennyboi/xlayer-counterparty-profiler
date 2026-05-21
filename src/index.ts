import dotenv from "dotenv";
dotenv.config();

import { createServer } from "./agent/endpoint";
import { verifyOnchainOSCLI } from "./utils/onchainos";

// FIX [21]: Verify onchainOS CLI is available at startup
if (!verifyOnchainOSCLI()) {
  console.error(
    "⚠️  WARNING: onchainOS CLI not found in PATH. Some features may not work.\n" +
    "   Install with: npm install -g onchainos\n" +
    "   Or set OKX_API_KEY, OKX_SECRET_KEY, OKX_PASSPHRASE environment variables.\n"
  );
}

const PORT = parseInt(process.env.PORT || "3000", 10);
const app = createServer();

app.listen(PORT, "0.0.0.0", () => {
  console.log(`
╔══════════════════════════════════════════════════════════╗
║  X Layer Counterparty Profiler v1.0.0                  ║
╠══════════════════════════════════════════════════════════╣
║  Chain: X Layer (Chain ID: 196)                          ║
║  Data Source: onchainOS (PRIMARY)                         ║
║  Focus: Behavioral wallet intelligence                 ║
╠══════════════════════════════════════════════════════════╣
║  Endpoints:                                              ║
║  GET  /health      — Health check                        ║
║  GET  /agent.json  — Agent Card (A2A discovery)           ║
║  GET  /tools       — List all capabilities               ║
║  POST /execute     — Run a tool                          ║
╠══════════════════════════════════════════════════════════╣
║  Server: http://localhost:${String(PORT).padEnd(5)}                        ║
╚══════════════════════════════════════════════════════════╝
  `);
});
