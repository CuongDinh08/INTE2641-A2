import WebSocketManager from "./websocket";
import Database from "./database";
import BlockModel, { BlockManager } from "../models/block";
import WalletModel from "../models/wallet";
import axios from "axios";

export interface NodeSyncData {
  blocks: any[];
  wallets: any[];
  pendingBlocks: any[];
  lastSyncTimestamp: number;
}

export class NodeSynchronizer {
  private static instance: NodeSynchronizer;
  private wsManager: WebSocketManager;
  private isSlave: boolean;
  private masterHost: string;
  private syncInterval: NodeJS.Timeout | null = null;
  private syncIntervalMs: number = 30000; // Sync every 30 seconds

  private constructor() {
    this.wsManager = WebSocketManager.getInstance();
    this.isSlave = process.env.NODE_MODE === "SLAVE";
    this.masterHost = process.env.MASTER_HOST || "http://localhost:3000";
  }

  public static getInstance(): NodeSynchronizer {
    if (!NodeSynchronizer.instance) {
      NodeSynchronizer.instance = new NodeSynchronizer();
    }
    return NodeSynchronizer.instance;
  }

  /**
   * Initialize synchronization for slave nodes
   */
  public async initialize(): Promise<void> {
    if (this.isSlave) {
      console.log(`🔄 Initializing slave node synchronization with master: ${this.masterHost}`);

      // Initial sync
      await this.performFullSync();

      // Start periodic sync
      this.startPeriodicSync();

      this.wsManager.notifyNodeSync("Slave node initialized and syncing with master");
    } else {
      console.log("📡 Running as master node - no synchronization needed");
      this.wsManager.notifyNodeSync("Master node initialized");
    }
  }

  /**
   * Perform a full synchronization with master node using /api/synchronize
   */
  public async performFullSync(): Promise<void> {
    if (!this.isSlave) {
      console.log("⚠️ Cannot sync - this node is not configured as a slave");
      return;
    }

    try {
      console.log("🔄 Starting full synchronization with master node...");
      this.wsManager.notifyNodeSync("Starting full sync with master node", 0);

      // Get comprehensive sync data from master
      const syncData = await this.getSyncDataFromMaster();

      // Sync wallets first (blocks depend on wallets)
      await this.syncWalletsFromData(syncData.wallets);
      this.wsManager.notifyNodeSync("Wallets synchronized", 25);

      // Sync confirmed blocks
      await this.syncBlocksFromData(syncData.blocks);
      this.wsManager.notifyNodeSync("Blocks synchronized", 50);

      // Sync pending blocks and start mining
      await this.syncPendingBlocksFromData(syncData.pendingBlocks);
      this.wsManager.notifyNodeSync("Pending blocks synchronized", 75);

      // Start mining pending blocks
      await this.startMiningPendingBlocks();
      this.wsManager.notifyNodeSync("Mining operations started", 100);

      console.log("✅ Full synchronization completed successfully");
      this.wsManager.notifyNodeSync("Full synchronization completed successfully");
    } catch (error) {
      console.error("❌ Error during synchronization:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      this.wsManager.notifyError(`Synchronization failed: ${errorMessage}`);
    }
  }

  /**
   * Get comprehensive sync data from master using /api/synchronize
   */
  private async getSyncDataFromMaster(): Promise<NodeSyncData> {
    try {
      console.log("📡 Fetching sync data from master...");
      const response = await axios.get(`${this.masterHost}/api/synchronize`, {
        timeout: 15000,
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "BlockchainSlaveNode"
        }
      });

      if (!response.data) {
        throw new Error("No data received from master node");
      }

      console.log(`📊 Received sync data:`, {
        wallets: response.data.wallets?.length || 0,
        blocks: response.data.blocks?.length || 0,
        pendingBlocks: response.data.pendingBlocks?.length || 0
      });

      return {
        blocks: response.data.blocks || [],
        wallets: response.data.wallets || [],
        pendingBlocks: response.data.pendingBlocks || [],
        lastSyncTimestamp: Date.now()
      };
    } catch (error) {
      console.error("❌ Error fetching sync data from master:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      throw new Error(`Failed to fetch sync data: ${errorMessage}`);
    }
  }

  /**
   * Sync wallets from master data
   */
  private async syncWalletsFromData(walletsData: any[]): Promise<void> {
    try {
      console.log(`👛 Syncing ${walletsData.length} wallets from master...`);
      const database = await Database.getInstance();
      const walletRepository = database.getRepository(WalletModel);

      for (const walletData of walletsData) {
        // Check if wallet already exists locally
        const existingWallet = await walletRepository.findOne({
          where: { address: walletData.address }
        });

        if (!existingWallet) {
          // Create new wallet from master data
          const newWallet = new WalletModel();
          newWallet.address = walletData.address;
          newWallet.publicKey = walletData.publicKey;
          newWallet.privateKey = walletData.privateKey || "";
          newWallet.balance = walletData.balance;
          newWallet.initialBalance = walletData.initialBalance;
          newWallet.walletName = walletData.walletName;
          newWallet.createdAt = new Date(walletData.createdAt || Date.now());

          await walletRepository.save(newWallet);
          console.log(`👛 Synced wallet: ${walletData.address.substring(0, 20)}...`);
        } else {
          // Update existing wallet balance if different
          if (existingWallet.balance !== walletData.balance) {
            existingWallet.balance = walletData.balance;
            await walletRepository.save(existingWallet);
            console.log(`� Updated wallet balance: ${walletData.address.substring(0, 20)}...`);
          }
        }
      }

      console.log("✅ Wallet sync completed");
    } catch (error) {
      console.error("❌ Error syncing wallets:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      throw new Error(`Wallet sync failed: ${errorMessage}`);
    }
  }

  /**
   * Sync confirmed blocks from master data
   */
  private async syncBlocksFromData(blocksData: any[]): Promise<void> {
    try {
      console.log(`� Syncing ${blocksData.length} confirmed blocks from master...`);
      const database = await Database.getInstance();
      const blockRepository = database.getRepository(BlockModel);

      for (const blockData of blocksData) {
        // Check if block already exists locally
        const existingBlock = await blockRepository.findOne({
          where: { blockID: blockData.blockID }
        });

        if (!existingBlock) {
          await this.saveBlockFromMaster(blockData);
        }
      }

      console.log("✅ Confirmed blocks sync completed");
    } catch (error) {
      console.error("❌ Error syncing confirmed blocks:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      throw new Error(`Confirmed blocks sync failed: ${errorMessage}`);
    }
  }

  /**
   * Sync pending blocks from master data and add to local pending list
   */
  private async syncPendingBlocksFromData(pendingBlocksData: any[]): Promise<void> {
    try {
      console.log(`⏳ Syncing ${pendingBlocksData.length} pending blocks from master...`);
      const database = await Database.getInstance();

      // Clear existing pending blocks
      BlockManager.pendingBlocks = [];

      for (const blockData of pendingBlocksData) {
        // Recreate the block object with proper wallet references
        const senderWallet = await database.getRepository(WalletModel).findOne({
          where: { address: blockData.senderWallet.address }
        });

        const receiverWallet = await database.getRepository(WalletModel).findOne({
          where: { address: blockData.receiverWallet.address }
        });

        if (senderWallet && receiverWallet) {
          const pendingBlock = await BlockModel.create(senderWallet, receiverWallet, blockData.amount);

          // Copy additional properties from master
          pendingBlock.blockID = blockData.blockID;
          pendingBlock.previousBlockHash = blockData.previousBlockHash;
          pendingBlock.difficulty = blockData.difficulty;
          pendingBlock.timestamp = blockData.timestamp;

          // Add to pending blocks for mining
          BlockManager.addPendingBlock(pendingBlock);
          console.log(`⏳ Added pending block: ${blockData.blockID.substring(0, 16)}...`);
        } else {
          console.warn(`⚠️ Could not find wallets for pending block ${blockData.blockID}`);
        }
      }

      console.log("✅ Pending blocks sync completed");
    } catch (error) {
      console.error("❌ Error syncing pending blocks:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      throw new Error(`Pending blocks sync failed: ${errorMessage}`);
    }
  }

  /**
   * Start mining all pending blocks
   */
  private async startMiningPendingBlocks(): Promise<void> {
    try {
      const pendingBlocks = BlockManager.getPendingBlocks();
      console.log(`⛏️ Starting mining for ${pendingBlocks.length} pending blocks...`);

      if (pendingBlocks.length === 0) {
        console.log("✅ No pending blocks to mine");
        return;
      }

      // Start mining each pending block in parallel
      const miningPromises = pendingBlocks.map(async (block) => {
        try {
          console.log(`⛏️ Starting mining for block: ${block.blockID.substring(0, 16)}...`);
          await block.register();
          console.log(`✅ Successfully mined block: ${block.blockID.substring(0, 16)}...`);
        } catch (error) {
          console.error(`❌ Error mining block ${block.blockID}:`, error);
          // Continue mining other blocks even if one fails
        }
      });

      // Wait for all mining operations to complete
      await Promise.allSettled(miningPromises);
      console.log("✅ All mining operations initiated");
    } catch (error) {
      console.error("❌ Error starting mining operations:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      throw new Error(`Failed to start mining: ${errorMessage}`);
    }
  }

  /**
   * Save a block from master node data
   */
  private async saveBlockFromMaster(blockData: any): Promise<void> {
    try {
      const database = await Database.getInstance();
      const blockRepository = database.getRepository(BlockModel);

      // Check if block already exists
      const existingBlock = await blockRepository.findOne({
        where: { blockID: blockData.blockID }
      });

      if (!existingBlock) {
        // Get wallet references
        const senderWallet = await database.getRepository(WalletModel).findOne({
          where: { address: blockData.senderWallet.address }
        });

        const receiverWallet = await database.getRepository(WalletModel).findOne({
          where: { address: blockData.receiverWallet.address }
        });

        if (senderWallet && receiverWallet) {
          const newBlock = new BlockModel();
          newBlock.blockID = blockData.blockID;
          newBlock.previousBlockHash = blockData.previousBlockHash;
          newBlock.currentBlockHash = blockData.currentBlockHash;
          newBlock.merkleRoot = blockData.merkleRoot;
          newBlock.senderWallet = senderWallet;
          newBlock.receiverWallet = receiverWallet;
          newBlock.amount = blockData.amount;
          newBlock.nonce = blockData.nonce;
          newBlock.difficulty = blockData.difficulty;
          newBlock.timestamp = typeof blockData.timestamp === "string" ? new Date(blockData.timestamp).getTime() : blockData.timestamp;

          await blockRepository.save(newBlock);
          console.log(`📦 Saved block: ${blockData.blockID.substring(0, 16)}...`);
        } else {
          console.warn(`⚠️ Could not find wallets for block ${blockData.blockID}`);
        }
      }
    } catch (error) {
      console.error(`❌ Error saving block ${blockData.blockID}:`, error);
      throw error;
    }
  }

  /**
   * Start periodic synchronization
   */
  private startPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(async () => {
      console.log("🔄 Performing periodic sync...");
      try {
        await this.performFullSync();
      } catch (error) {
        console.error("❌ Periodic sync failed:", error);
      }
    }, this.syncIntervalMs);

    console.log(`⏰ Periodic sync started (every ${this.syncIntervalMs / 1000} seconds)`);
  }

  /**
   * Stop periodic synchronization
   */
  public stopPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      console.log("⏰ Periodic sync stopped");
    }
  }

  /**
   * Check if this node is a slave
   */
  public isSyncEnabled(): boolean {
    return this.isSlave;
  }

  /**
   * Get master host URL
   */
  public getMasterHost(): string {
    return this.masterHost;
  }

  /**
   * Handle mining notification from other nodes
   */
  public async handleRemoteMiningComplete(blockData: any, sourceNodeId: string): Promise<void> {
    if (this.isSlave) {
      console.log(`🎯 Remote mining complete notification from node ${sourceNodeId}`);

      try {
        // Save the mined block locally
        await this.saveBlockFromMaster(blockData);

        // Notify about the remote mining success
        this.wsManager.notifyNonceFound(blockData, sourceNodeId);
        this.wsManager.notifyBlockMined(blockData);

        console.log(`✅ Processed remote mining result from node ${sourceNodeId}`);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error("❌ Error processing remote mining result:", error);
        this.wsManager.notifyError(`Failed to process remote mining result: ${errorMessage}`);
      }
    }
  }

  /**
   * Handle wallet creation notification from other nodes
   */
  public async handleRemoteWalletCreation(walletData: any, sourceNodeId: string): Promise<void> {
    try {
      console.log(`👛 Remote wallet creation notification from node ${sourceNodeId}`);

      const database = await Database.getInstance();
      const walletRepository = database.getRepository(WalletModel);

      // Check if wallet already exists
      const existingWallet = await walletRepository.findOne({
        where: { address: walletData.address }
      });

      if (!existingWallet) {
        // Create new wallet from remote data
        const newWallet = new WalletModel();
        newWallet.address = walletData.address;
        newWallet.publicKey = walletData.publicKey;
        newWallet.privateKey = walletData.privateKey || "";
        newWallet.createdAt = new Date(walletData.createdAt || Date.now());

        await walletRepository.save(newWallet);

        // Notify about the remote wallet creation
        this.wsManager.notifyWalletCreated(walletData);

        console.log(`✅ Processed remote wallet creation from node ${sourceNodeId}`);
      } else {
        console.log(`👛 Wallet already exists locally: ${walletData.address.substring(0, 20)}...`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("❌ Error processing remote wallet creation:", error);
      this.wsManager.notifyError(`Failed to process remote wallet creation: ${errorMessage}`);
    }
  }
}

export default NodeSynchronizer;
