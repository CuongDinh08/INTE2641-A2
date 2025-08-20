/**
 * This Merkle tree implementation is finished with the help of Claude Sonet 4
 */

import sha256 from "./sha256";

export interface Transaction {
  senderAddress: string;
  receiverAddress: string;
  amount: number;
  timestamp: number;
}

export default class MerkleTree {
  private leaves: string[];
  private tree: string[][];

  constructor(transactions: Transaction[]) {
    // Convert transactions to hashes (leaves)
    this.leaves = transactions.map((transaction) => sha256(JSON.stringify(transaction)));
    this.tree = this.buildTree();
  }

  /**
   * Builds the Merkle tree from the bottom up
   */
  private buildTree(): string[][] {
    if (this.leaves.length === 0) {
      // Empty tree case - return a tree with a single zero hash
      return [["0".repeat(64)]];
    }

    const tree: string[][] = [];
    let currentLevel = [...this.leaves];

    // If odd number of leaves, duplicate the last one
    if (currentLevel.length % 2 !== 0) {
      currentLevel.push(currentLevel[currentLevel.length - 1]);
    }

    tree.push([...currentLevel]);

    // Build tree level by level until we reach the root
    while (currentLevel.length > 1) {
      const nextLevel: string[] = [];

      for (let i = 0; i < currentLevel.length; i += 2) {
        const left = currentLevel[i];
        const right = currentLevel[i + 1];
        const parentHash = sha256(left + right);
        nextLevel.push(parentHash);
      }

      currentLevel = nextLevel;
      tree.push([...currentLevel]);
    }

    return tree;
  }

  /**
   * Gets the Merkle root (top of the tree)
   */
  public getRoot(): string {
    if (this.tree.length === 0) {
      return "0".repeat(64);
    }
    return this.tree[this.tree.length - 1][0];
  }

  /**
   * Gets the Merkle proof for a specific transaction
   */
  public getProof(transactionIndex: number): string[] {
    if (transactionIndex >= this.leaves.length || transactionIndex < 0) {
      throw new Error("Transaction index out of bounds");
    }

    const proof: string[] = [];
    let index = transactionIndex;

    // Traverse up the tree, collecting sibling hashes
    for (let level = 0; level < this.tree.length - 1; level++) {
      const isRightNode = index % 2 === 1;
      const siblingIndex = isRightNode ? index - 1 : index + 1;

      if (siblingIndex < this.tree[level].length) {
        proof.push(this.tree[level][siblingIndex]);
      }

      index = Math.floor(index / 2);
    }

    return proof;
  }

  /**
   * Verifies a Merkle proof for a specific transaction
   */
  public static verifyProof(transactionHash: string, proof: string[], root: string, index: number): boolean {
    let currentHash = transactionHash;
    let currentIndex = index;

    for (const sibling of proof) {
      if (currentIndex % 2 === 0) {
        // Current node is left, sibling is right
        currentHash = sha256(currentHash + sibling);
      } else {
        // Current node is right, sibling is left
        currentHash = sha256(sibling + currentHash);
      }
      currentIndex = Math.floor(currentIndex / 2);
    }

    return currentHash === root;
  }

  /**
   * Creates a Merkle tree from a single transaction (for single transaction blocks)
   */
  public static createSingleTransactionTree(transaction: Transaction): MerkleTree {
    return new MerkleTree([transaction]);
  }

  /**
   * Creates an empty Merkle tree (for genesis block or blocks with no transactions)
   */
  public static createEmptyTree(): MerkleTree {
    return new MerkleTree([]);
  }

  /**
   * Gets all leaves (transaction hashes)
   */
  public getLeaves(): string[] {
    return [...this.leaves];
  }

  /**
   * Gets the entire tree structure
   */
  public getTree(): string[][] {
    return this.tree.map((level) => [...level]);
  }
}
