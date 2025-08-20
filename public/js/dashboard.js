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
  await Promise.all([loadWalletData(), loadBlocks()]);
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
      headers: { Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({
        receiveAddress: recipient,
        amount: amount
      })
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
      updateBlocksUI(result.data.data);
    } else {
      showToast(result.error || "Failed to load blocks", "error");
    }
  } catch (error) {
    console.error("Blocks loading error:", error);
    showToast("Network error loading blocks", "error");
  }
}

function updateBlocksUI(blocks) {
  const container = document.getElementById("blocks-container");
  if (!container) return;

  if (blocks && blocks.length > 0) {
    // Sort blocks by timestamp or index (newest first)
    const sortedBlocks = blocks.sort((a, b) => {
      const timeA = new Date(a.timestamp || 0).getTime();
      const timeB = new Date(b.timestamp || 0).getTime();
      return timeB - timeA;
    });

    container.innerHTML = sortedBlocks
      .map(
        (block) => `
            <div class="block-card">
                <div class="flex justify-between items-start mb-4">
                    <div>
                        <h3 class="text-xl font-bold text-white mb-2">
                            Block ${block.index !== undefined ? `#${block.index}` : ""}
                        </h3>
                        <p class="text-sm text-gray-400 font-mono">ID: ${block.blockID || "N/A"}</p>
                        <p class="text-sm text-gray-400 font-mono">Hash: ${formatAddress(block.currentBlockHash || "N/A")}</p>
                        <p class="text-sm text-gray-400 font-mono">Previous: ${formatAddress(block.previousBlockHash || "N/A")}</p>
                    </div>
                    <span class="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm">
                        Valid
                    </span>
                </div>
                
                <div class="grid grid-cols-2 gap-4 mb-4">
                    <div>
                        <p class="text-gray-400 text-sm">Timestamp</p>
                        <p class="text-white">${formatTimestamp(block.timestamp || new Date())}</p>
                    </div>
                    <div>
                        <p class="text-gray-400 text-sm">Nonce</p>
                        <p class="text-white">${block.nonce || 0}</p>
                    </div>
                </div>
            </div>
        `
      )
      .join("");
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
