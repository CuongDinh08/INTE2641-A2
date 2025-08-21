// Dashboard page JavaScript - Strictly follows your API endpoints
/* global document, window, requireAuth, showToast, setLoading, apiRequest, formatTimestamp, formatCurrency, formatAddress, copyToClipboard, validateWalletAddress, validateAmount, getAuthToken, getWalletAddress, clearAuthData */

let currentWallet = null;
let currentBlocks = [];

document.addEventListener("DOMContentLoaded", () => {
  // Require authentication
  requireAuth();

  setupEventListeners();
  loadDashboardData();
});

function setupEventListeners() {
  // Navigation
  const logoutBtn = document.getElementById("logout-btn");
  logoutBtn?.addEventListener("click", handleLogout);

  // Transaction form
  const sendBtn = document.getElementById("send-btn");
  sendBtn?.addEventListener("click", handleSendCoins);

  // Refresh buttons
  const refreshWalletBtn = document.getElementById("refresh-wallet-btn");
  const refreshBlocksBtn = document.getElementById("refresh-blocks-btn");
  const syncBtn = document.getElementById("sync-btn");

  refreshWalletBtn?.addEventListener("click", () => loadWalletData());
  refreshBlocksBtn?.addEventListener("click", () => loadBlocks());
  syncBtn?.addEventListener("click", handleSynchronize);

  // Tab switching for sections
  const tabs = document.querySelectorAll(".section-tab");
  tabs.forEach((tab) => {
    tab.addEventListener("click", (e) => {
      const targetSection = e.target.dataset.section;
      if (targetSection) {
        switchSection(targetSection);
      }
    });
  });
}

async function loadDashboardData() {
  await loadWalletData();
  // Load blocks separately to avoid blocking wallet data
  loadBlocks();
}
async function loadWalletData() {
  const walletAddress = getWalletAddress();

  if (!walletAddress) {
    showToast("No wallet address found. Please login again.", "error");
    handleLogout();
    return;
  }

  try {
    // Call your /api/wallets/:address endpoint
    const result = await apiRequest(`/api/wallets/${walletAddress}`);

    if (result.success && result.data) {
      currentWallet = result.data;
      updateWalletUI(result.data.data);
    } else {
      showToast(result.error || "Failed to load wallet data", "error");
      if (result.error?.includes("not found")) {
        handleLogout();
      }
    }
  } catch (error) {
    console.error("Wallet data error:", error);
    showToast("Network error loading wallet data", "error");
  }
}

function updateWalletUI(wallet) {
  const addressElement = document.getElementById("wallet-address");
  const balanceElement = document.getElementById("wallet-balance");

  if (addressElement) {
    addressElement.textContent = wallet.address;
    // Add click to copy functionality
    addressElement.classList.add("cursor-pointer");
    addressElement.onclick = () => copyToClipboard(wallet.address);
  }

  if (balanceElement) {
    balanceElement.textContent = `${formatCurrency(wallet.balance)} coins`;
  }
}

async function handleSendCoins() {
  const recipientInput = document.getElementById("recipient-address");
  const amountInput = document.getElementById("amount");

  const recipient = recipientInput.value.trim();
  const amount = parseFloat(amountInput.value);

  // Validation
  if (!recipient) {
    showToast("Please enter recipient address", "error");
    return;
  }

  if (!validateWalletAddress(recipient)) {
    showToast("Please enter a valid wallet address", "error");
    return;
  }

  if (!validateAmount(amount)) {
    showToast("Please enter a valid amount", "error");
    return;
  }

  if (currentWallet && amount > currentWallet.balance) {
    showToast("Insufficient balance", "error");
    return;
  }

  setLoading("send-btn", true);

  try {
    const authToken = getAuthToken();

    // Call your /api/blocks POST endpoint for creating transactions
    const result = await apiRequest("/api/blocks", {
      method: "POST",
      headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
      body: {
        receiveAddress: recipient,
        amount: amount
      }
    });

    if (result.success) {
      showToast("Transaction created successfully!", "success");
      recipientInput.value = "";
      amountInput.value = "";

      // Refresh wallet data to show updated balance
      await loadWalletData();

      // Switch to block explorer to see the transaction
      switchSection("explorer");
      await loadBlocks();
    } else {
      showToast(result.error || "Transaction failed", "error");
    }
  } catch (error) {
    console.error("Transaction error:", error);
    showToast("Network error. Please try again.", "error");
  } finally {
    setLoading("send-btn", false);
  }
}

async function loadBlocks() {
  try {
    // Call your /api/blocks GET endpoint
    const result = await apiRequest("/api/blocks");

    if (result.success && result.data) {
      currentBlocks = result.data;
      await updateBlocksUI(result.data.data);
    } else {
      showToast(result.error || "Failed to load blocks", "error");
    }
  } catch (error) {
    console.error("Blocks loading error:", error);
    showToast("Network error loading blocks", "error");
  }
}

async function validateBlock(blockID) {
  try {
    // Call your /api/blocks/:blockID/validate endpoint
    const response = await fetch(`/api/blocks/${blockID}/validate`);

    // If status 200, block is valid; otherwise invalid
    return {
      isValid: response.status === 200,
      status: response.status
    };
  } catch (error) {
    console.error(`Validation error for block ${blockID}:`, error);
    return {
      isValid: false,
      status: "error"
    };
  }
}

async function updateBlocksUI(blocks) {
  const container = document.getElementById("blocks-container");
  if (!container) return;

  if (blocks && blocks.length > 0) {
    // Sort blocks by timestamp or index (newest first)
    const sortedBlocks = blocks.sort((a, b) => {
      const timeA = new Date(a.timestamp || 0).getTime();
      const timeB = new Date(b.timestamp || 0).getTime();
      return timeB - timeA;
    });

    // Show loading state while validating
    container.innerHTML = `
      <div class="text-center py-12 text-gray-400">
        <i class="fas fa-spinner fa-spin text-4xl mb-4"></i>
        <p class="text-xl mb-2">Validating blocks...</p>
        <p>Please wait while we validate each block</p>
      </div>
    `;

    // Validate all blocks and build the UI
    const blockElements = await Promise.all(
      sortedBlocks.map(async (block) => {
        const validation = await validateBlock(block.blockID);

        const validationBadge = validation.isValid
          ? `<span class="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm">
             <i class="fas fa-check-circle mr-1"></i>Valid
           </span>`
          : `<span class="px-3 py-1 bg-red-500/20 text-red-400 rounded-full text-sm">
             <i class="fas fa-times-circle mr-1"></i>Invalid
           </span>`;

        return `
        <div class="block-card">
            <div class="flex justify-between items-start mb-4">
                <div class="flex-1">
                    <h3 class="text-xl font-bold text-white mb-3">
                        Block ${block.index !== undefined ? `#${block.index}` : ""}
                    </h3>
                    
                    <div class="space-y-2 mb-3">
                        <p class="text-sm font-mono">
                            <span class="font-bold text-blue-300">ID:</span> 
                            <span class="text-gray-300">${block.blockID || "N/A"}</span>
                        </p>
                        <p class="text-sm font-mono">
                            <span class="font-bold text-purple-300">Hash:</span> 
                            <span class="text-gray-300">${block.currentBlockHash || "N/A"}</span>
                        </p>
                        <p class="text-sm font-mono">
                            <span class="font-bold text-indigo-300">Previous:</span> 
                            <span class="text-gray-300">${block.previousBlockHash || "N/A"}</span>
                        </p>
                        <p class="text-sm font-mono">
                            <span class="font-bold text-cyan-300">Merkle:</span> 
                            <span class="text-gray-300">${block.merkleRoot || "N/A"}</span>
                        </p>
                    </div>
                    
                    <div class="space-y-2">
                        <p class="text-sm font-mono">
                            <span class="font-bold text-green-300">Sender:</span> 
                            <span class="text-gray-300">${block.senderWalletAddress || "N/A"}</span>
                        </p>
                        <p class="text-sm font-mono">
                            <span class="font-bold text-yellow-300">Recipient:</span> 
                            <span class="text-gray-300">${block.receiverWalletAddress || "N/A"}</span>
                        </p>
                        <p class="text-sm font-mono">
                            <span class="font-bold text-orange-300">Amount:</span> 
                            <span class="text-white font-semibold">${formatCurrency(block.amount || 0)} coins</span>
                        </p>
                    </div>
                </div>
                <div class="ml-4">
                    ${validationBadge}
                </div>
            </div>
            
            <div class="grid grid-cols-3 gap-4 mb-4">
                <div>
                    <p class="font-bold text-gray-300 text-sm">Timestamp</p>
                    <p class="text-white">${formatTimestamp(block.timestamp || new Date())}</p>
                </div>
                <div>
                    <p class="font-bold text-gray-300 text-sm">Nonce</p>
                    <p class="text-white">${block.nonce || 0}</p>
                </div>
                <div>
                    <p class="font-bold text-gray-300 text-sm">Difficult</p>
                    <p class="text-white">${block.difficulty || "N/A"}</p>
                </div>
            </div>
        </div>
      `;
      })
    );

    container.innerHTML = blockElements.join("");
  } else {
    container.innerHTML = `
            <div class="text-center py-12 text-gray-400">
                <i class="fas fa-cubes text-6xl mb-4 opacity-50"></i>
                <p class="text-xl mb-2">No blocks found</p>
                <p>Synchronize to load blockchain data</p>
            </div>
        `;
  }
}

async function handleSynchronize() {
  setLoading("sync-btn", true);

  try {
    // Call your /api/synchronize GET endpoint
    const result = await apiRequest("/api/synchronize");

    if (result.success && result.data) {
      showToast("Blockchain synchronized successfully!", "success");

      // Update blocks from sync data
      if (result.data.blocks) {
        currentBlocks = result.data.data.blocks;
        updateBlocksUI(result.data.data.blocks);
      }

      // Update wallet data as well
      await loadWalletData();
    } else {
      showToast(result.error || "Synchronization failed", "error");
    }
  } catch (error) {
    console.error("Sync error:", error);
    showToast("Network error during synchronization", "error");
  } finally {
    setLoading("sync-btn", false);
  }
}

function switchSection(section) {
  // Update tab appearance
  document.querySelectorAll(".section-tab").forEach((tab) => {
    tab.classList.remove("active");
  });
  const targetTab = document.querySelector(`[data-section="${section}"]`);
  targetTab?.classList.add("active");

  // Show/hide sections
  document.querySelectorAll(".dashboard-section").forEach((sec) => {
    sec.classList.add("hidden");
  });
  const targetSection = document.getElementById(`${section}-section`);
  targetSection?.classList.remove("hidden");
}

function handleLogout() {
  clearAuthData();
  showToast("Logged out successfully", "success");

  setTimeout(() => {
    window.location.href = "/login.html";
  }, 1000);
}
