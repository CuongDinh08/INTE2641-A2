import { v4 as uuidv4 } from "uuid";
import sha256 from "../core/sha256";
import WalletModel from "./wallet";
import { Column, Entity, ManyToOne, PrimaryColumn } from "typeorm";
import Database from "../core/database";
import MerkleTree, { Transaction } from "../core/merkle";
import WebSocketManager from "../core/websocket";

// Add these for master-slave functionality
let NodeSynchronizer: any;
try {
  NodeSynchronizer = require("../core/node-sync").default;
} catch {
  // NodeSynchronizer might not be available during compilation
}

function getDifficulty() {
  return parseInt(process.env.DIFFICULTY || "2"); // Difficulty level for proof of work
}

export class BlockManager {
  static pendingBlocks: BlockModel[] = [];
  static miningProcesses: Map<string, boolean> = new Map(); // Track mining processes across nodes

  /**
   * This method adds a block to the pending blocks list.
   */
  static addPendingBlock(block: BlockModel) {
    this.pendingBlocks.push(block);
    this.miningProcesses.set(block.blockID, true);
  }

  /**
   * This method retrieves all pending blocks.
   */
  static getPendingBlocks() {
    return this.pendingBlocks;
  }

  /**
   * This method removes a block from the pending blocks list.
   */
  static removePendingBlock(block: BlockModel) {
    const index = this.pendingBlocks.indexOf(block);
    if (index > -1) this.pendingBlocks.splice(index, 1); // If found then remove it
    this.miningProcesses.delete(block.blockID);
  }

  /**
   * Stop mining for a specific block (when another node finds the nonce)
   */
  static stopMining(blockID: string) {
    this.miningProcesses.set(blockID, false);
    console.log(`⛏️ Stopped mining for block ${blockID} - nonce found by another node`);
  }

  /**
   * Check if mining should continue for a block
   */
  static shouldContinueMining(blockID: string): boolean {
    return this.miningProcesses.get(blockID) !== false;
  }

  /**
   * This method retrieves the unspent balance of a given wallet.
   * It calculates the balance by subtracting the amounts of all pending blocks from the wallet's current balance.
   */
  static async getUnspendedBalance(targetWallet: WalletModel) {
    const database = await Database.getInstance();
    const latestTransaction = await database.manager.findOne(WalletModel, { where: { address: targetWallet.address } });
    if (!latestTransaction) return 0;

    // Check if the wallet have any pending blocks
    let returnValue = latestTransaction.balance;
    const pendingBlocks = this.getPendingBlocks().filter((block) => block.senderWallet.address === targetWallet.address);
    for (const block of pendingBlocks) {
      returnValue -= block.amount; // Subtract the amount from the pending blocks
    }
    return returnValue;
  }
}

@Entity("blocks")
export default class BlockModel {
  // ---------- Block properties ----------
  @PrimaryColumn({ type: "text", unique: true })
  blockID: string; // Unique identifier for the block

  @ManyToOne(() => WalletModel, { eager: true })
  senderWallet: WalletModel;

  @ManyToOne(() => WalletModel, { eager: true })
  receiverWallet: WalletModel;

  @Column({ type: "real" })
  amount: number;

  @Column({ type: "text", nullable: false })
  previousBlockHash: string;

  @Column({ type: "text", nullable: false })
  currentBlockHash: string; // Hash of the current block, to be calculated later

  @Column({ type: "text", nullable: true, default: null })
  merkleRoot: string; // Merkle root of the transaction data

  @Column({ type: "integer", nullable: false })
  timestamp: number; // Timestamp of when the block was successfully created (when nonce is found)

  @Column({ type: "integer", default: 0 })
  nonce: number; // Nonce for proof of work

  @Column({ type: "integer", default: getDifficulty() })
  difficulty: number; // Difficulty level for proof of work, default is set from environment variable

  // ------- Methods ----------
  /**
   * This method is used to get the latest transaction from the database.
   */
  public async getLatestTransaction() {
    const database = await Database.getInstance();
    const blocks = await database.manager.find(BlockModel, { order: { timestamp: "DESC" } });
    return blocks[0];
  }

  /**
   * This method is used to get the block's information as a JSON object.
   */
  public toJSON() {
    return {
      blockID: this.blockID,
      senderWalletAddress: this.senderWallet.address,
      receiverWalletAddress: this.receiverWallet.address,
      amount: this.amount,
      previousBlockHash: this.previousBlockHash,
      currentBlockHash: this.currentBlockHash,
      merkleRoot: this.merkleRoot,
      timestamp: this.timestamp,
      nonce: this.nonce,
      difficulty: this.difficulty
    };
  }

  /**
   * This method is used to get the block's information as a string.
   */
  public toString() {
    return JSON.stringify(this.toJSON());
  }

  /**
   * This wallet is used to create a new block. Please note that this method does not save the block to the database or the pending blocks list.
   * It is not used to register a block in the blockchain. It is simply used to create a new block object and check if the sender wallet has enough balance.
   */
  public static async create(senderWallet: WalletModel, receiverWallet: WalletModel, amount: number) {
    if (amount <= 0) throw new Error("Amount must be greater than zero.");
    if ((await BlockManager.getUnspendedBalance(senderWallet)) < amount) throw new Error("Sender wallet does not have enough balance.");

    // Check if this is the genesis block
    const database = await Database.getInstance();
    const count = await database.manager.count(BlockModel);
    if (count !== 0 && senderWallet.address === receiverWallet.address)
      throw new Error("Sender and receiver wallets cannot be the same for a non-genesis block.");

    // Create a new block instance
    const block = new BlockModel();
    block.blockID = sha256(uuidv4());
    block.senderWallet = senderWallet;
    block.receiverWallet = receiverWallet;
    block.amount = amount;

    // Calculate Merkle root for the transaction
    block.calculateMerkleRoot();

    // Notify WebSocket clients that a new block has been created
    const wsManager = WebSocketManager.getInstance();
    wsManager.notifyBlockCreated(block);

    return block;
  }

  /**
   * Calculates the Merkle root for this block's transaction data
   */
  public calculateMerkleRoot(): string {
    // Create transaction object for this block
    const transaction: Transaction = {
      senderAddress: this.senderWallet.address,
      receiverAddress: this.receiverWallet.address,
      amount: this.amount,
      timestamp: this.timestamp || Date.now()
    };

    // Create Merkle tree with single transaction
    const merkleTree = MerkleTree.createSingleTransactionTree(transaction);
    this.merkleRoot = merkleTree.getRoot();

    return this.merkleRoot;
  }

  /**
   * Verifies the Merkle root of this block
   */
  public verifyMerkleRoot(): boolean {
    const expectedRoot = this.calculateMerkleRoot();
    return this.merkleRoot === expectedRoot;
  }

  /**
   * This method calculates the current block hash based on the block's properties.

  /**
   * This method calculates the current block hash based on the block's properties.
   * It uses the SHA-256 algorithm to hash the string representation of the block.
   * The block's properties include the sender wallet, receiver wallet, amount, previous block hash, timestamp, nonce, and difficulty.
   * This method is called during the mining process to update the current block hash.
   */
  public calculateBlockHash() {
    const data = {
      senderWallet: this.senderWallet.address,
      receiverWallet: this.receiverWallet.address,
      amount: this.amount,
      previousBlockHash: this.previousBlockHash,
      timestamp: this.timestamp,
      nonce: this.nonce,
      difficulty: this.difficulty
    };
    return sha256(JSON.stringify(data));
  }

  /**
   * This method calculates the current block hash based on the block's properties.
   * It updates the nonce, timestamp, previous block hash, merkle root, and current block hash.
   * The previous block hash is retrieved from the latest transaction in the database.
   * The current block hash is calculated using the SHA-256 algorithm on the string representation of the block.
   */
  private async mine(nonce: number = parseInt(process.env.DEFAULT_NONCE || "0")) {
    const previousBlock = await this.getLatestTransaction();

    this.nonce = nonce;
    this.difficulty = getDifficulty();
    this.timestamp = Date.now();
    this.previousBlockHash = previousBlock!.currentBlockHash;

    // Recalculate Merkle root with updated timestamp
    this.calculateMerkleRoot();

    this.currentBlockHash = this.calculateBlockHash();

    return this.currentBlockHash;
  }

  /**
   * This method registers the block in the blockchain.
   * It starts the proof of work process, increments the nonce until the current block hash meets the difficulty requirement,
   * and saves the block to the database.
   * It also updates the sender and receiver wallets' balances accordingly.
   * The block is added to the pending blocks list before starting the proof of work process.
   * In master-slave mode, all nodes participate in mining and coordinate when a nonce is found.
   */
  public async register() {
    const wsManager = WebSocketManager.getInstance();

    // Add the block to the pending blocks list
    BlockManager.addPendingBlock(this);

    // Notify that mining has started
    wsManager.notifyMiningStarted(this);

    // Start the proof of work process
    await this.mine();

    // Increment the nonce until the current block hash meets the difficulty requirement
    let miningIterations = 0;
    const progressReportInterval = 10000; // Report progress every 10k nonces

    while (!this.currentBlockHash.startsWith("0".repeat(getDifficulty()))) {
      // Check if mining should continue (for master-slave coordination)
      if (!BlockManager.shouldContinueMining(this.blockID)) {
        console.log(`⛏️ Mining stopped for block ${this.blockID} - nonce found by another node`);
        return null; // Return null to indicate this node didn't complete mining
      }

      await this.mine(this.nonce + 1);

      // Optionally notify mining progress every progressReportInterval iterations
      miningIterations++;
      if (miningIterations % progressReportInterval === 0) {
        wsManager.notifyMiningProgress(this, this.nonce, this.currentBlockHash);
      }
    }

    // Nonce found! Notify all nodes immediately
    console.log(`🎯 Nonce found! Block ${this.blockID} mined with nonce: ${this.nonce}`);
    wsManager.notifyNonceFound(this);

    // Stop mining on all nodes for this block
    BlockManager.stopMining(this.blockID);

    const database = await Database.getInstance();

    // Once the nonce is found, save the block to the database
    await database.manager.save(this);

    // Remove the block from the pending blocks list
    BlockManager.removePendingBlock(this);

    // Update the sender wallet's balance
    this.senderWallet.balance -= this.amount;
    try {
      await database.manager.save(this.senderWallet);
    } catch (error) {
      console.error("Error saving sender wallet:", error);
      throw new Error("Failed to update sender wallet balance.");
    }

    // Update the receiver wallet's balance
    this.receiverWallet.balance += this.amount;
    await database.manager.save(this.receiverWallet);

    // Notify WebSocket clients that the block has been successfully mined
    wsManager.notifyBlockMined(this);
    wsManager.notifyMiningCompleted(this);

    return this;
  }

  /**
   * This method calculates the genesis block hash.
   */
  private mineGenesisBlock(nonce: number = parseInt(process.env.DEFAULT_NONCE || "0")) {
    this.nonce = nonce;
    this.difficulty = getDifficulty();
    this.timestamp = Date.now();
    this.previousBlockHash = "0"; // Genesis block has no previous block

    // Recalculate Merkle root with updated timestamp
    this.calculateMerkleRoot();

    this.currentBlockHash = this.calculateBlockHash();
  }

  /**
   * This method registers the genesis block in the blockchain.
   * It starts the proof of work process, increments the nonce until the current block hash meets the difficulty requirement,
   * and saves the genesis block to the database.
   * The genesis block is a special block that serves as the first block in the blockchain.
   */
  public async registerGenesisBlock() {
    const wsManager = WebSocketManager.getInstance();

    // Notify that genesis block mining has started
    wsManager.notifyMiningStarted(this);

    // Start the proof of work process for the genesis block
    this.mineGenesisBlock();

    // Increment the nonce until the current block hash meets the difficulty requirement
    while (!this.currentBlockHash.startsWith("0".repeat(getDifficulty()))) {
      this.mineGenesisBlock(this.nonce + 1);
    }

    const database = await Database.getInstance();

    // Once the nonce is found, save the genesis block to the database
    await database.manager.save(this);

    // Notify WebSocket clients that the genesis block has been successfully mined
    wsManager.notifyBlockMined(this);

    return this;
  }
}
