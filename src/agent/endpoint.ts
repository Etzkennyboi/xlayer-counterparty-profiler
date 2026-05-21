/**
 * Agent HTTP Endpoint — A2A-compatible agent server.
 */

import express from "express";
import rateLimit from "express-rate-limit";
import { tools, getTool } from "./tools";

// FIX [24]: Add rate limiting to prevent DOS attacks
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP, please try again after 15 minutes",
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

const executeLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // limit each IP to 20 tool executions per minute
  message: "Too many tool executions, please try again after 1 minute",
  skipSuccessfulRequests: false,
});

export function createServer() {
  const app = express();
  app.use(express.json());

  // Apply general rate limiter to all routes
  app.use(apiLimiter);

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      agent: "xlayer-counterparty-profiler",
      version: "1.0.0",
      chain: "X Layer",
      chainId: 196,
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/agent.json", (_req, res) => {
    res.json({
      name: "X Layer Counterparty Profiler",
      description:
        "Behavioral intelligence engine that analyzes on-chain trading behavior to build persistent wallet profiles, detect smart money clusters, and rate counterparty threat levels. Uses onchainOS as the primary data source for all wallet transaction history and portfolio data.",
      version: "1.0.0",
      capabilities: [
        "wallet_profiling",
        "counterparty_analysis",
        "smart_money_clustering",
        "behavioral_intelligence",
      ],
      protocols: ["X Layer DeFi", "Hyperliquid"],
      chain: "X Layer",
      chainId: 196,
      interfaces: {
        tools: "/tools",
        execute: "/execute",
        health: "/health",
      },
      dataSource: "onchainOS",
    });
  });

  app.get("/tools", (_req, res) => {
    const toolList = tools.map((t) => ({
      name: t.name,
      description: t.description,
      category: t.category,
      parameters: t.parameters,
    }));
    res.json({ tools: toolList, count: toolList.length });
  });

  app.post("/execute", executeLimiter, async (req, res) => {
    const { tool: toolName, params } = req.body;

    if (!toolName) {
      res.status(400).json({ error: "Missing 'tool' field" });
      return;
    }

    const tool = getTool(toolName);
    if (!tool) {
      res.status(404).json({
        error: `Unknown tool: ${toolName}`,
        available: tools.map((t) => t.name),
      });
      return;
    }

    try {
      const startTime = Date.now();
      const result = await tool.handler(params || {});
      const durationMs = Date.now() - startTime;

      res.json({
        tool: toolName,
        result,
        meta: {
          durationMs,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (err) {
      // FIX [23]: Better error type handling
      const errorMessage = err instanceof Error 
        ? err.message 
        : typeof err === "string" 
          ? err 
          : "Tool execution failed";
      
      res.status(500).json({
        error: errorMessage,
        tool: toolName,
      });
    }
  });

  return app;
}
