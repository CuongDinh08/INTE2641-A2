import { config } from "dotenv";
import express from "express";
import path from "path";
import http from "http";
import walletRouter from "./controllers/wallets";
import blockRouter from "./controllers/blocks";
import synchronizeRouter from "./controllers/synchronize";
import Database from "./core/database";
import loggingMiddleware from "./middlewares/logging";
import BlockModel from "./models/block";
import WalletModel from "./models/wallet";
import WebSocketManager from "./core/websocket";
import NodeSynchronizer from "./core/node-sync";
import fs from "fs";

(async () => {
  try {
    console.log("🚀 Starting blockchain server...");

    // Load environment variables from .env file
    config({ path: ".env", override: true, quiet: true });
    console.log("✅ Environment variables loaded");

    // Connect to database
    console.log("📊 Connecting to database...");
    const database = await Database.getInstance();
    console.log("✅ Database connected successfully");

    // Check if there is any block
    console.log("🔍 Checking for existing blocks...");
    const blockCount = await database.manager.count(BlockModel);
    console.log(`📊 Found ${blockCount} existing blocks`);

    if (blockCount === 0) {
      console.log("🏗️ Creating genesis block...");

      try {
        // Create the genesis wallet
        console.log("👛 Creating genesis wallet...");
        const { privateKey, wallet } = await WalletModel.createWallet(1);
        console.log(`✅ Genesis wallet created: ${wallet.address}`);

        // Save the private key into genesisPrivKey.pem file
        console.log("💾 Saving genesis private key...");
        fs.writeFileSync("genesisPrivKey.pem", privateKey);
        console.log("✅ Genesis private key saved to genesisPrivKey.pem");

        // Generate genesis block
        console.log("⛏️ Mining genesis block...");
        const genesisBlock = await BlockModel.create(wallet, wallet, 1);
        console.log("✅ Genesis block created, starting mining...");

        await genesisBlock.registerGenesisBlock();
        console.log("✅ Genesis block mined and registered successfully");
      } catch (genesisError) {
        console.error("❌ Error creating genesis block:", genesisError);
        if (genesisError instanceof Error) {
          console.error("Error message:", genesisError.message);
          console.error("Error stack:", genesisError.stack);
        }
        throw genesisError; // Re-throw to be caught by outer try-catch
      }
    } else {
      console.log("✅ Genesis block already exists");
    }

    console.log("🌐 Setting up Express server...");
    const server = express();

    // Middleware
    server.use(loggingMiddleware);
    server.use(express.json({}));
    server.use(express.urlencoded({ extended: true }));

    // Serve static files from public directory
    server.use(express.static(path.join(__dirname, "../public")));

    // API Routes
    server.use("/api/wallets", walletRouter);
    server.use("/api/blocks", blockRouter);
    server.use("/api/synchronize", synchronizeRouter);

    // Serve index.html for root route
    server.get("/", (req, res) => {
      res.sendFile(path.join(__dirname, "../public/index.html"));
    });

    // Add error handling middleware
    server.use((error: any, req: any, res: any, _next: any) => {
      console.error("Express error:", error);
      res.status(500).json({ error: "Internal server error" });
    });

    const port = process.env.API_PORT || 3050;
    console.log(`🚀 Starting server on port ${port}...`);

    // Create HTTP server for WebSocket integration
    const httpServer = http.createServer(server);

    // Initialize WebSocket Manager
    const wsManager = WebSocketManager.getInstance();
    wsManager.initialize(httpServer);

    // Initialize Node Synchronizer for master-slave functionality
    console.log("🔄 Initializing node synchronization...");
    const nodeSynchronizer = NodeSynchronizer.getInstance();
    await nodeSynchronizer.initialize();

    const serverInstance = httpServer.listen(port, () => {
      console.log(`✅ Server is running on port ${port}...`);
      console.log(`🌐 Access the application at: http://localhost:${port}`);
      console.log(`🔌 WebSocket server is running on ws://localhost:${port}`);

      const nodeInfo = wsManager.getNodeInfo();
      console.log(`📡 Node mode: ${nodeInfo.mode}`);
      if (nodeInfo.masterHost) {
        console.log(`🎯 Master host: ${nodeInfo.masterHost}`);
      }
    });

    // Handle server errors
    serverInstance.on("error", (error) => {
      console.error("❌ Server error:", error);
    });

    // Handle graceful shutdown
    process.on("SIGTERM", () => {
      console.log("🛑 SIGTERM received, shutting down gracefully...");
      wsManager.close();
      serverInstance.close(() => {
        console.log("✅ Server closed");
        process.exit(0);
      });
    });

    process.on("SIGINT", () => {
      console.log("🛑 SIGINT received, shutting down gracefully...");
      wsManager.close();
      serverInstance.close(() => {
        console.log("✅ Server closed");
        process.exit(0);
      });
    });
  } catch (error) {
    console.error("❌ Fatal error starting the server:", error);
    if (error instanceof Error) {
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }
    process.exit(1); // Exit the process with failure
  }
})();

// Handle unhandled promise rejections
process.on("unhandledRejection", (reason, promise) => {
  console.error("❌ Unhandled Rejection at:", promise, "reason:", reason);
  process.exit(1);
});

// Handle uncaught exceptions
process.on("uncaughtException", (error) => {
  console.error("❌ Uncaught Exception:", error);
  process.exit(1);
});
