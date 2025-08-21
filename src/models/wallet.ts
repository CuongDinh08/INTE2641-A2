import { Column, Entity, PrimaryColumn, CreateDateColumn } from "typeorm";
import { generateKeyPairSync } from "crypto";
import Database from "../core/database";
import sha256 from "../core/sha256";
import WebSocketManager from "../core/websocket";

@Entity({ name: "wallets" })
export default class WalletModel {
  // ------- Wallet properties ----------
  @PrimaryColumn({ type: "text", unique: true })
  address: string; // Unique identifier for the wallet

  @Column({ type: "text", unique: true })
  publicKey: string; // Public key of the wallet

  @Column({ type: "text", nullable: true })
  privateKey: string; // Private key for authentication (encrypted or stored securely)

  @Column({ type: "real" })
  balance: number; // Balance of the wallet

  @Column({ type: "real" })
  initialBalance: number; // Initial balance of the wallet

  @Column({ type: "text", nullable: true, default: null })
  walletName: string; // Name of the wallet for easier identification

  @Column({ type: "datetime", default: () => "CURRENT_TIMESTAMP" })
  createdAt: Date; // When the wallet was created

  // ---------- Methods ----------
  private static createKeyPair() {
    return generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: {
        type: "spki",
        format: "pem"
      },
      privateKeyEncoding: {
        type: "pkcs8",
        format: "pem"
      }
    });
  }

  public toJSON() {
    return {
      address: this.address,
      publicKey: this.publicKey,
      balance: this.balance,
      initialBalance: this.initialBalance
    };
  }

  public toString() {
    return JSON.stringify(this.toJSON());
  }

  /**
   * This method creates a new wallet with a unique address and an initial balance.
   * It generates a public/private key pair and saves the wallet to the database.
   * Notifies other nodes about the wallet creation via WebSocket.
   */
  public static async createWallet(initialBalance: number = 0) {
    const database = await Database.getInstance();
    const wsManager = WebSocketManager.getInstance();

    // Create key pair and derive address from public key
    const { publicKey, privateKey } = WalletModel.createKeyPair();

    const wallet = new WalletModel();
    // By creating the wallet address from the public key and initial balance, we ensure that the initial balance can not be change.
    wallet.address = sha256(publicKey + initialBalance.toString());
    wallet.publicKey = publicKey;
    wallet.privateKey = privateKey; // Store for master-slave sync
    wallet.balance = initialBalance;
    wallet.initialBalance = initialBalance;
    wallet.createdAt = new Date();

    await database.getRepository(WalletModel).save(wallet);

    // Notify other nodes about the new wallet creation
    wsManager.notifyWalletCreated({
      address: wallet.address,
      publicKey: wallet.publicKey,
      privateKey: privateKey,
      balance: wallet.balance,
      initialBalance: wallet.initialBalance,
      createdAt: wallet.createdAt.toISOString()
    });

    console.log(`👛 New wallet created: ${wallet.address.substring(0, 20)}...`);

    return { privateKey, wallet };
  }
}
