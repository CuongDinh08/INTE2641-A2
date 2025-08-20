import { config } from "dotenv";
import express from "express";
import path from "path";
import walletRouter from "./controllers/wallets";
import blockRouter from "./controllers/blocks";
import synchronizeRouter from "./controllers/synchronize";
import Database from "./core/database";
import loggingMiddleware from "./middlewares/logging";
import BlockModel from "./models/block";
import WalletModel from "./models/wallet";
import fs from "fs";

(async () => {
  // Load environment variables from .env file
  config({ path: ".env", override: true, quiet: true });

  // Connect to database
  const database = await Database.getInstance();

  // Check if there is any block
  if ((await database.manager.count(BlockModel)) === 0) {
    // Create the genesis wallet
    const { privateKey, wallet } = await WalletModel.createWallet(1);

    // Save the private key into genesisPrivKey.pem file
    fs.writeFileSync("genesisPrivKey.pem", privateKey);

    // Generate genesis block
    await (await BlockModel.create(wallet, wallet, 1)).registerGenesisBlock();
  }

  const server = express();
  server.use(loggingMiddleware);
  server.use(express.json());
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

  server.listen(process.env.API_PORT || 3050, () => {
    console.log(`Server is running on port ${process.env.API_PORT || 3050}...`);
  });
})();
