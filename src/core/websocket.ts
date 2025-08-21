import { WebSocketServer, WebSocket } from "ws";
import { Server } from "http";

export interface WebSocketMessage {
  type:
  | "BLOCK_CREATED"
  | "BLOCK_MINED"
  | "MINING_STARTED"
  | "MINING_PROGRESS"
  | "MINING_COMPLETED"
  | "WALLET_CREATED"
  | "NODE_SYNC"
  | "NONCE_FOUND"
  | "NODE_INFO"
  | "ERROR"
  | "CONNECTION_ESTABLISHED";
  data: any;
  timestamp: number;
  nodeId?: string;
}

export default class WebSocketManager {
  private static instance: WebSocketManager;
  private wss: WebSocketServer | null = null;
  private clients: Set<WebSocket> = new Set();
  private nodeId: string;
  private nodeMode: "MASTER" | "SLAVE";
  private masterHost?: string;

  private constructor() {
    // Generate unique node ID
    this.nodeId = `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    this.nodeMode = (process.env.NODE_MODE as "MASTER" | "SLAVE") || "MASTER";
    this.masterHost = process.env.MASTER_HOST;
  }

  public static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  /**
   * Initialize WebSocket server
   */
  public initialize(server: Server): void {
    this.wss = new WebSocketServer({ server });

    this.wss.on("connection", (ws: WebSocket) => {
      console.log("🔌 New WebSocket client connected");
      this.clients.add(ws);

      // Send welcome message
      this.sendToClient(ws, {
        type: "CONNECTION_ESTABLISHED",
        data: { message: "Connected to blockchain WebSocket server" },
        timestamp: Date.now()
      });

      // Handle client messages
      ws.on("message", (message: string) => {
        try {
          const data = JSON.parse(message);
          console.log("📨 Received WebSocket message:", data);
          this.handleClientMessage(ws, data);
        } catch (error) {
          console.error("❌ Error parsing WebSocket message:", error);
          this.sendToClient(ws, {
            type: "ERROR",
            data: { message: "Invalid message format" },
            timestamp: Date.now()
          });
        }
      });

      // Handle client disconnect
      ws.on("close", () => {
        console.log("🔌 WebSocket client disconnected");
        this.clients.delete(ws);
      });

      // Handle errors
      ws.on("error", (error) => {
        console.error("❌ WebSocket client error:", error);
        this.clients.delete(ws);
      });
    });

    console.log("✅ WebSocket server initialized");
  }

  /**
   * Handle incoming client messages
   */
  private handleClientMessage(ws: WebSocket, message: any): void {
    switch (message.type) {
      case "PING":
        this.sendToClient(ws, {
          type: "CONNECTION_ESTABLISHED",
          data: { message: "PONG" },
          timestamp: Date.now(),
          nodeId: this.nodeId
        });
        break;
      case "SUBSCRIBE_ALL":
        // Client wants to subscribe to all notifications
        this.sendToClient(ws, {
          type: "CONNECTION_ESTABLISHED",
          data: { message: "Subscribed to all notifications" },
          timestamp: Date.now(),
          nodeId: this.nodeId
        });
        break;
      case "GET_NODE_INFO":
        // Send node information
        this.sendToClient(ws, {
          type: "NODE_INFO",
          data: {
            nodeId: this.nodeId,
            mode: this.nodeMode,
            masterHost: this.masterHost
          },
          timestamp: Date.now(),
          nodeId: this.nodeId
        });
        break;
      default:
        console.log("🤷 Unknown message type:", message.type);
    }
  }

  /**
   * Send message to a specific client
   */
  private sendToClient(ws: WebSocket, message: WebSocketMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(message));
      } catch (error) {
        console.error("❌ Error sending message to client:", error);
      }
    }
  }

  /**
   * Broadcast message to all connected clients
   */
  public broadcast(message: WebSocketMessage): void {
    console.log(`📢 Broadcasting to ${this.clients.size} clients:`, message.type);

    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(JSON.stringify(message));
        } catch (error) {
          console.error("❌ Error broadcasting to client:", error);
          this.clients.delete(client);
        }
      } else {
        // Remove inactive clients
        this.clients.delete(client);
      }
    });
  }

  /**
   * Notify when a new block is created (before mining)
   */
  public notifyBlockCreated(blockData: any): void {
    this.broadcast({
      type: "BLOCK_CREATED",
      data: {
        blockID: blockData.blockID,
        senderWallet: blockData.senderWallet?.address,
        receiverWallet: blockData.receiverWallet?.address,
        amount: blockData.amount,
        status: "created",
        message: "New block created and added to pending list"
      },
      timestamp: Date.now()
    });
  }

  /**
   * Notify when mining starts
   */
  public notifyMiningStarted(blockData: any): void {
    this.broadcast({
      type: "MINING_STARTED",
      data: {
        blockID: blockData.blockID,
        difficulty: blockData.difficulty,
        status: "mining",
        message: "Mining started for new block"
      },
      timestamp: Date.now()
    });
  }

  /**
   * Notify mining progress (optional - can be called periodically during mining)
   */
  public notifyMiningProgress(blockData: any, nonce: number, currentHash: string): void {
    this.broadcast({
      type: "MINING_PROGRESS",
      data: {
        blockID: blockData.blockID,
        nonce: nonce,
        currentHash: currentHash,
        difficulty: blockData.difficulty,
        status: "mining"
      },
      timestamp: Date.now()
    });
  }

  /**
   * Notify when a block is successfully mined
   */
  public notifyBlockMined(blockData: any): void {
    this.broadcast({
      type: "BLOCK_MINED",
      data: {
        blockID: blockData.blockID,
        index: blockData.index,
        senderWallet: blockData.senderWallet?.address,
        receiverWallet: blockData.receiverWallet?.address,
        amount: blockData.amount,
        currentBlockHash: blockData.currentBlockHash,
        merkleRoot: blockData.merkleRoot,
        nonce: blockData.nonce,
        timestamp: blockData.timestamp,
        difficulty: blockData.difficulty,
        status: "mined",
        message: "Block successfully mined and added to blockchain"
      },
      timestamp: Date.now(),
      nodeId: this.nodeId
    });
  }

  /**
   * Notify when mining is completed
   */
  public notifyMiningCompleted(blockData: any): void {
    this.broadcast({
      type: "MINING_COMPLETED",
      data: {
        blockID: blockData.blockID,
        index: blockData.index,
        nonce: blockData.nonce,
        hash: blockData.currentBlockHash,
        status: "completed",
        message: "Mining process completed successfully"
      },
      timestamp: Date.now(),
      nodeId: this.nodeId
    });
  }

  /**
   * Notify when a nonce is found by any node
   */
  public notifyNonceFound(blockData: any, foundByNode?: string): void {
    this.broadcast({
      type: "NONCE_FOUND",
      data: {
        blockID: blockData.blockID,
        nonce: blockData.nonce,
        hash: blockData.currentBlockHash,
        foundBy: foundByNode || this.nodeId,
        status: "found",
        message: `Nonce found: ${blockData.nonce}`
      },
      timestamp: Date.now(),
      nodeId: foundByNode || this.nodeId
    });
  }

  /**
   * Notify when a new wallet is created
   */
  public notifyWalletCreated(walletData: any): void {
    this.broadcast({
      type: "WALLET_CREATED",
      data: {
        address: walletData.address,
        publicKey: walletData.publicKey,
        createdAt: walletData.createdAt || new Date().toISOString(),
        status: "created",
        message: "New wallet created successfully"
      },
      timestamp: Date.now(),
      nodeId: this.nodeId
    });
  }

  /**
   * Notify about node synchronization status
   */
  public notifyNodeSync(message: string, progress?: number): void {
    this.broadcast({
      type: "NODE_SYNC",
      data: {
        message,
        progress,
        nodeMode: this.nodeMode,
        masterHost: this.masterHost,
        status: "syncing"
      },
      timestamp: Date.now(),
      nodeId: this.nodeId
    });
  }

  /**
   * Notify about errors
   */
  public notifyError(error: string, details?: any): void {
    this.broadcast({
      type: "ERROR",
      data: {
        message: error,
        details: details,
        status: "error"
      },
      timestamp: Date.now(),
      nodeId: this.nodeId
    });
  }

  /**
   * Get node information
   */
  public getNodeInfo(): { nodeId: string; mode: string; masterHost?: string } {
    return {
      nodeId: this.nodeId,
      mode: this.nodeMode,
      masterHost: this.masterHost
    };
  }

  /**
   * Get number of connected clients
   */
  public getClientCount(): number {
    return this.clients.size;
  }

  /**
   * Close WebSocket server
   */
  public close(): void {
    if (this.wss) {
      this.wss.close();
      console.log("🔌 WebSocket server closed");
    }
  }
}
