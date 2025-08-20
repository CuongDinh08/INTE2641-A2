import BlockModel from "../models/block";
import WalletModel from "../models/wallet";
import Database from "./database";
import sha256 from "./sha256";

export default class Validator {
  /**
   * This method validates a block by checking its hash, Merkle root, and recursively validating the previous block.
   * It throws an error if the block hash does not match the calculated hash or if the previous block is not valid.
   */
  public static async validateBlock(block: BlockModel): Promise<boolean> {
    // Validate block hash
    if (block.currentBlockHash !== block.calculateBlockHash())
      throw new Error(
        `Invalid block hash at block ID: ${block.blockID}.
        Expected: ${block.currentBlockHash}, Actual: ${block.calculateBlockHash()}`
      );

    // Validate Merkle root
    if (!block.verifyMerkleRoot())
      throw new Error(
        `Invalid Merkle root at block ID: ${block.blockID}.
        Expected: ${block.merkleRoot}, Actual: ${block.calculateMerkleRoot()}`
      );

    // In case of the genesis block, it has no previous block to validate against
    if (block.previousBlockHash === "0")
      return true; // Genesis block has no previous block to validate against
    else {
      const database = await Database.getInstance();
      const previousBlock = await database.manager.findOne(BlockModel, { where: { currentBlockHash: block.previousBlockHash } });
      if (!previousBlock) throw new Error(`Previous block hash result not found: ${block.previousBlockHash}`);
      return this.validateBlock(previousBlock);
    }
  }

  /**
   * This method validates all wallets in the database by checking their addresses and balances.
   * It throws an error if any wallet's address is invalid or if the balance does not match the expected initial balance.
   * It also checks the transactions in the blockchain to ensure the balances are correct.
   */
  public static async validateWallets() {
    const database = await Database.getInstance();

    // Get all wallets from the database
    const wallets = await database.manager.find(WalletModel);

    // Validate each wallet's balance
    for (const wallet of wallets) {
      // Check if the wallet address is valid
      // The wallet address created by hash SHA-256 the public key and the initial balance
      if (sha256(wallet.publicKey + wallet.initialBalance.toString()) !== wallet.address) throw new Error(`Invalid wallet address: ${wallet.address}`);

      let tempBalance = wallet.balance;

      // Find all the blocks that reference this wallet as sender
      const blocks = await database.manager.find(BlockModel, { where: { senderWallet: { address: wallet.address } } });
      for (const block of blocks) tempBalance += block.amount;

      // Find all the blocks that reference this wallet as receiver
      const receiverBlocks = await database.manager.find(BlockModel, { where: { receiverWallet: { address: wallet.address } } });
      for (const block of receiverBlocks) tempBalance -= block.amount;

      // Check if the tempBalance is match the wallet initial balance
      if (tempBalance !== wallet.initialBalance)
        throw new Error(`Invalid wallet balance: ${wallet.address}. Expected: ${wallet.initialBalance}, Actual: ${tempBalance}`);
    }
  }

  /**
   * This method validates the entire blockchain by starting from the latest block and recursively validating each block.
   * It also validates all wallets in the database to ensure their addresses and balances are correct.
   * It throws an error if any block or wallet is invalid.
   */
  public static async validateBlockchain() {
    const database = await Database.getInstance();

    // Get the latest transaction from the database
    const blocks = await database.manager.find(BlockModel, { order: { timestamp: "DESC" }, relations: {} });
    const latestBlock = blocks[0];
    // Validate the whole blockchain starting from the latest block up to the genesis block
    this.validateBlock(latestBlock!);

    await this.validateWallets();
  }
}
