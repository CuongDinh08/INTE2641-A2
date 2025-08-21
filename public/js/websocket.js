class BlockchainWebSocket {
  constructor() {
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 3000; // 3 seconds
    this.isConnected = false;
    this.nodeMode = 'UNKNOWN';
    this.eventHandlers = {
      BLOCK_CREATED: [],
      BLOCK_MINED: [],
      MINING_STARTED: [],
      MINING_PROGRESS: [],
      MINING_COMPLETED: [],
      WALLET_CREATED: [],
      NODE_SYNC: [],
      NONCE_FOUND: [],
      ERROR: [],
      CONNECTION_ESTABLISHED: []
    };
  }

  /**
   * Connect to WebSocket server
   */
  connect() {
    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}`;

      console.log("🔌 Connecting to WebSocket:", wsUrl);
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log("✅ WebSocket connected");
        this.isConnected = true;
        this.reconnectAttempts = 0;

        // Subscribe to all notifications
        this.send({
          type: "SUBSCRIBE_ALL",
          timestamp: Date.now()
        });

        // Request node info
        this.send({
          type: "GET_NODE_INFO",
          timestamp: Date.now()
        });

        this.updateConnectionStatus("Connected");
        this.addActivity("Connected to blockchain network", "success");
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          console.log("📨 WebSocket message received:", message);
          this.handleMessage(message);
        } catch (error) {
          console.error("❌ Error parsing WebSocket message:", error);
          this.addActivity("Error parsing message", "error");
        }
      };

      this.ws.onclose = () => {
        console.log("🔌 WebSocket disconnected");
        this.isConnected = false;
        this.updateConnectionStatus("Disconnected");
        this.addActivity("Disconnected from network", "warning");
        this.attemptReconnect();
      };

      this.ws.onerror = (error) => {
        console.error("❌ WebSocket error:", error);
        this.updateConnectionStatus("Error");
        this.addActivity("Connection error", "error");
      };
    } catch (error) {
      console.error("❌ Failed to connect to WebSocket:", error);
      this.updateConnectionStatus("Failed to connect");
      this.addActivity("Failed to connect", "error");
    }
  }

  /**
   * Send message to WebSocket server
   */
  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn("⚠️ WebSocket not connected, cannot send message");
    }
  }

  /**
   * Handle incoming WebSocket messages
   */
  handleMessage(message) {
    const { type, data, timestamp, nodeId } = message;

    // Trigger registered event handlers
    if (this.eventHandlers[type]) {
      this.eventHandlers[type].forEach((handler) => {
        try {
          handler(data, timestamp, nodeId);
        } catch (error) {
          console.error(`❌ Error in ${type} handler:`, error);
        }
      });
    }

    // Built-in handlers for UI updates
    switch (type) {
      case "CONNECTION_ESTABLISHED":
        this.handleConnectionEstablished(data);
        break;
      case "NODE_INFO":
        this.handleNodeInfo(data);
        break;
      case "BLOCK_CREATED":
        this.handleBlockCreated(data);
        break;
      case "MINING_STARTED":
        this.handleMiningStarted(data);
        break;
      case "MINING_PROGRESS":
        this.handleMiningProgress(data);
        break;
      case "MINING_COMPLETED":
        this.handleMiningCompleted(data);
        break;
      case "BLOCK_MINED":
        this.handleBlockMined(data);
        break;
      case "NONCE_FOUND":
        this.handleNonceFound(data, nodeId);
        break;
      case "WALLET_CREATED":
        this.handleWalletCreated(data, nodeId);
        break;
      case "NODE_SYNC":
        this.handleNodeSync(data);
        break;
      case "ERROR":
        this.handleError(data);
        break;
      default:
        console.log(`📨 Unhandled message type: ${type}`, data);
    }
  }

  // Event Handlers
  handleConnectionEstablished(data) {
    console.log("🔗 Connection established:", data);
    this.addActivity("Connection established", "success");
  }

  handleNodeInfo(data) {
    this.nodeMode = data.mode || 'UNKNOWN';
    this.updateNodeMode(this.nodeMode);
    
    if (data.masterHost) {
      this.addActivity(`Running as ${this.nodeMode} node, master: ${data.masterHost}`, "info");
    } else {
      this.addActivity(`Running as ${this.nodeMode} node`, "info");
    }
  }

  handleBlockCreated(data) {
    this.addActivity(`📦 Block #${data.blockID} created`, "info");
    this.showToast(`New block created: #${data.blockID}`, "info");
    
    // Refresh wallet balance if it's our transaction
    if (typeof refreshWalletInfo === "function") {
      refreshWalletInfo();
    }
  }

  handleMiningStarted(data) {
    console.log("⛏️ Mining started for block:", data);
    this.showMiningStatus(true, data.blockID);
    this.addActivity(`⛏️ Mining started for block #${data.blockID}`, "mining");
  }

  handleMiningProgress(data) {
    if (data.nonce % 10000 === 0) { // Update UI every 10k nonces
      this.updateMiningProgress(data.nonce);
    }
  }

  handleMiningCompleted(data) {
    console.log("✅ Mining completed:", data);
    this.showMiningStatus(false);
    console.log(`Block #${data.blockID} mined with nonce: ${data.nonce}: ${data}`);
    this.addActivity(`✅ Mining completed! Block #${data.blockID} mined with nonce: ${data.nonce}`, "success");
  }

  handleBlockMined(data) {
    this.showToast(`Block #${data.index} successfully mined!`, "success");
    this.addActivity(`🎯 Block #${data.blockID} mined successfully`, "success");
    
    // Refresh block list
    if (typeof refreshBlockList === "function") {
      refreshBlockList();
    }
  }

  handleNonceFound(data, nodeId) {
    const nodeInfo = nodeId ? ` by node ${nodeId}` : '';
    this.addActivity(`🎯 Nonce found${nodeInfo}: ${data.nonce} for block #${data.blockId}`, "success");
    this.showToast(`Nonce found${nodeInfo}!`, "success");
    
    // Stop local mining if we weren't the one who found it
    if (nodeId && nodeId !== this.getNodeId()) {
      this.showMiningStatus(false);
    }
  }

  handleWalletCreated(data, nodeId) {
    const nodeInfo = nodeId ? ` on node ${nodeId}` : '';
    this.addActivity(`👛 New wallet created${nodeInfo}: ${data.address.substring(0, 20)}...`, "info");
    this.showToast(`New wallet created${nodeInfo}`, "info");
  }

  handleNodeSync(data) {
    this.addActivity(`🔄 Node sync: ${data.message}`, "info");
    if (data.progress) {
      this.addActivity(`Sync progress: ${data.progress}%`, "info");
    }
  }

  handleError(data) {
    console.error("❌ WebSocket error:", data);
    this.addActivity(`❌ Error: ${data.message}`, "error");
    this.showToast(`Error: ${data.message}`, "error");
  }

  // UI Update Methods
  updateConnectionStatus(status) {
    const statusElement = document.getElementById("ws-status");
    if (statusElement) {
      statusElement.textContent = status;
      statusElement.className = "px-2 py-1 rounded text-xs font-bold " + 
        (status === "Connected" ? "bg-green-500 text-white" :
         status === "Disconnected" ? "bg-red-500 text-white" :
         status === "Error" ? "bg-red-500 text-white" :
         "bg-yellow-500 text-black");
    }
  }

  updateNodeMode(mode) {
    const modeElement = document.getElementById("node-mode");
    if (modeElement) {
      modeElement.textContent = mode;
      modeElement.className = "px-2 py-1 rounded text-xs font-bold " +
        (mode === "MASTER" ? "bg-blue-500 text-white" :
         mode === "SLAVE" ? "bg-purple-500 text-white" :
         "bg-gray-500 text-white");
    }
  }

  showMiningStatus(isVisible, blockId = null) {
    const statusElement = document.getElementById("mining-status");
    const blockIdElement = document.getElementById("mining-block-id");
    
    if (statusElement) {
      if (isVisible) {
        statusElement.classList.remove("hidden");
        if (blockId && blockIdElement) {
          blockIdElement.textContent = blockId;
        }
      } else {
        statusElement.classList.add("hidden");
      }
    }
  }

  updateMiningProgress(nonce) {
    const progressElement = document.getElementById("mining-progress");
    if (progressElement) {
      progressElement.textContent = `Checking nonce: ${nonce.toLocaleString()}`;
    }
  }

  addActivity(message, type = "info") {
    const activityList = document.getElementById("activity-list");
    if (!activityList) return;

    // Remove "waiting" message if present
    const waitingMsg = activityList.querySelector('.text-gray-400');
    if (waitingMsg) waitingMsg.remove();

    const timestamp = new Date().toLocaleTimeString();
    const activity = document.createElement("div");
    activity.className = `text-sm p-2 rounded flex items-center justify-between ${this.getActivityTypeClass(type)}`;
    
    activity.innerHTML = `
      <div class="flex items-center space-x-2">
        <span class="w-2 h-2 rounded-full ${this.getActivityDotClass(type)}"></span>
        <span>${message}</span>
      </div>
      <span class="text-xs opacity-70">${timestamp}</span>
    `;

    activityList.insertBefore(activity, activityList.firstChild);

    // Limit to 50 activities
    while (activityList.children.length > 50) {
      activityList.removeChild(activityList.lastChild);
    }
  }

  getActivityTypeClass(type) {
    switch (type) {
      case "success": return "bg-green-500/20 text-green-300 border border-green-500/30";
      case "error": return "bg-red-500/20 text-red-300 border border-red-500/30";
      case "warning": return "bg-yellow-500/20 text-yellow-300 border border-yellow-500/30";
      case "mining": return "bg-blue-500/20 text-blue-300 border border-blue-500/30";
      default: return "bg-gray-500/20 text-gray-300 border border-gray-500/30";
    }
  }

  getActivityDotClass(type) {
    switch (type) {
      case "success": return "bg-green-400 animate-pulse";
      case "error": return "bg-red-400";
      case "warning": return "bg-yellow-400";
      case "mining": return "bg-blue-400 animate-pulse";
      default: return "bg-gray-400";
    }
  }

  showToast(message, type = "info", duration = 5000) {
    const toastContainer = document.getElementById("toast-container");
    if (!toastContainer) return;

    const toast = document.createElement("div");
    toast.className = `toast px-4 py-3 rounded-lg shadow-lg text-white ${this.getToastTypeClass(type)} transform translate-x-full transition-transform duration-300`;
    
    toast.innerHTML = `
      <div class="flex items-center space-x-3">
        <i class="fas ${this.getToastIcon(type)}"></i>
        <span>${message}</span>
        <button class="ml-auto text-white hover:text-gray-300" onclick="this.parentElement.parentElement.remove()">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;

    toastContainer.appendChild(toast);

    // Animate in
    setTimeout(() => {
      toast.classList.remove("translate-x-full");
    }, 100);

    // Auto remove
    setTimeout(() => {
      if (toast.parentElement) {
        toast.classList.add("translate-x-full");
        setTimeout(() => toast.remove(), 300);
      }
    }, duration);
  }

  getToastTypeClass(type) {
    switch (type) {
      case "success": return "bg-green-500";
      case "error": return "bg-red-500";
      case "warning": return "bg-yellow-500";
      default: return "bg-blue-500";
    }
  }

  getToastIcon(type) {
    switch (type) {
      case "success": return "fa-check-circle";
      case "error": return "fa-exclamation-circle";
      case "warning": return "fa-exclamation-triangle";
      default: return "fa-info-circle";
    }
  }

  /**
   * Attempt to reconnect to WebSocket
   */
  attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log("❌ Max reconnection attempts reached");
      this.updateConnectionStatus("Failed");
      return;
    }

    this.reconnectAttempts++;
    this.updateConnectionStatus(`Reconnecting... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

    setTimeout(() => {
      console.log(`🔄 Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
      this.connect();
    }, this.reconnectDelay);
  }

  /**
   * Register event handler
   */
  on(eventType, handler) {
    if (this.eventHandlers[eventType]) {
      this.eventHandlers[eventType].push(handler);
    } else {
      console.warn(`❌ Unknown event type: ${eventType}`);
    }
  }

  /**
   * Remove event handler
   */
  off(eventType, handler) {
    if (this.eventHandlers[eventType]) {
      const index = this.eventHandlers[eventType].indexOf(handler);
      if (index > -1) {
        this.eventHandlers[eventType].splice(index, 1);
      }
    }
  }

  /**
   * Disconnect WebSocket
   */
  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }

  /**
   * Get connection status
   */
  getStatus() {
    return {
      connected: this.isConnected,
      readyState: this.ws ? this.ws.readyState : WebSocket.CLOSED,
      nodeMode: this.nodeMode
    };
  }

  /**
   * Get current node ID (placeholder - would be implemented on backend)
   */
  getNodeId() {
    return localStorage.getItem('nodeId') || 'unknown';
  }
}

// Global WebSocket instance
let blockchainWS = null;

// Initialize WebSocket when page loads
document.addEventListener("DOMContentLoaded", () => {
  blockchainWS = new BlockchainWebSocket();
  blockchainWS.connect();

  // Set up clear activity button
  const clearButton = document.getElementById("clear-activity");
  if (clearButton) {
    clearButton.addEventListener("click", () => {
      const activityList = document.getElementById("activity-list");
      if (activityList) {
        activityList.innerHTML = '<div class="text-gray-400 text-sm">Waiting for network activity...</div>';
      }
    });
  }

  // Register event handlers for business logic
  blockchainWS.on("BLOCK_MINED", (data) => {
    console.log("📱 Block mined event:", data);
    // Refresh block list if function exists
    if (typeof refreshBlockList === "function") {
      refreshBlockList();
    }
  });

  blockchainWS.on("WALLET_CREATED", (data) => {
    console.log("👛 Wallet created event:", data);
    // Refresh wallet list if needed
  });

  blockchainWS.on("NONCE_FOUND", (data) => {
    console.log("🎯 Nonce found event:", data);
    // Stop local mining operations if needed
  });
});

// Export for global use
window.BlockchainWebSocket = BlockchainWebSocket;
window.blockchainWS = blockchainWS;
