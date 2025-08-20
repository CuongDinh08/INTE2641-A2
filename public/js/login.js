// Login page JavaScript - Strictly follows your API endpoints

let newWalletData = null;

document.addEventListener("DOMContentLoaded", () => {
  // Check if user is already authenticated and redirect to dashboard
  checkAutoRedirect();

  setupEventListeners();
});

function setupEventListeners() {
  // Auth tabs
  const loginTab = document.getElementById("login-tab");
  const createTab = document.getElementById("create-tab");

  loginTab?.addEventListener("click", () => switchTab("login"));
  createTab?.addEventListener("click", () => switchTab("create"));

  // Auth actions
  const loginBtn = document.getElementById("login-btn");
  const createBtn = document.getElementById("create-btn");
  const downloadBtn = document.getElementById("download-key-btn");

  loginBtn?.addEventListener("click", handleLogin);
  createBtn?.addEventListener("click", handleCreateWallet);
  downloadBtn?.addEventListener("click", downloadPrivateKey);

  // File input
  const fileInput = document.getElementById("private-key-file");
  fileInput?.addEventListener("change", handleFileSelect);
}

function switchTab(tab) {
  // Update tab appearance
  document.querySelectorAll(".auth-tab").forEach((t) => t.classList.remove("active"));
  const targetTab = document.getElementById(`${tab}-tab`);
  targetTab?.classList.add("active");

  // Show/hide forms
  document.querySelectorAll(".auth-form").forEach((f) => f.classList.add("hidden"));
  const targetForm = document.getElementById(`${tab}-form`);
  targetForm?.classList.remove("hidden");

  // Hide download section
  const downloadSection = document.getElementById("download-section");
  downloadSection?.classList.add("hidden");
}

function handleFileSelect(event) {
  const file = event.target.files?.[0];
  const label = document.querySelector(".file-upload-area span");

  if (file && label) {
    if (file.name.endsWith(".pem")) {
      label.textContent = file.name;
      label.parentElement.classList.add("border-green-500", "text-green-400");
      label.parentElement.classList.remove("border-red-500", "text-red-400");
    } else {
      label.textContent = "Please select a .pem file";
      label.parentElement.classList.add("border-red-500", "text-red-400");
      label.parentElement.classList.remove("border-green-500", "text-green-400");
    }
  } else if (label) {
    label.textContent = "Choose file or drag & drop";
    label.parentElement.classList.remove("border-green-500", "text-green-400", "border-red-500", "text-red-400");
  }
}

async function handleLogin() {
  const fileInput = document.getElementById("private-key-file");
  const file = fileInput.files?.[0];

  if (!file) {
    showToast("Please select a private key file", "error");
    return;
  }

  if (!file.name.endsWith(".pem")) {
    showToast("Please select a valid .pem file", "error");
    return;
  }

  setLoading("login-btn", true);

  try {
    // Create FormData for file upload - following your API
    const formData = new FormData();
    formData.append("privateKey", file);

    // Call your /api/wallets/authenticate endpoint
    const result = await uploadFile("/api/wallets/authenticate", formData);

    if (result.success && result.data) {
      // Store auth data from response
      setAuthData(result.data.data.token, result.data.data.wallet.address);
      showToast("Authentication successful! Welcome back.", "success");

      setTimeout(() => {
        window.location.href = "/dashboard.html";
      }, 1500);
    } else {
      showToast(result.error || "Authentication failed", "error");
    }
  } catch (error) {
    console.error("Authentication error:", error);
    showToast("Network error. Please try again.", "error");
  } finally {
    setLoading("login-btn", false);
  }
}

async function handleCreateWallet() {
  const initialBalanceInput = document.getElementById("initial-balance");
  const initialBalance = parseFloat(initialBalanceInput.value) || 0;

  if (initialBalance < 0) {
    showToast("Initial balance must be non-negative", "error");
    return;
  }

  setLoading("create-btn", true);

  try {
    // Call your /api/wallets POST endpoint
    const result = await apiRequest("/api/wallets", {
      method: "POST",
      body: JSON.stringify({ initialBalance })
    });

    if (result.success && result.data) {
      newWalletData = result.data.data;
      showDownloadSection(result.data.data);
      showToast("Wallet created successfully!", "success");
    } else {
      showToast(result.error || "Failed to create wallet", "error");
    }
  } catch (error) {
    console.error("Wallet creation error:", error);
    showToast("Network error. Please try again.", "error");
  } finally {
    setLoading("create-btn", false);
  }
}

function showDownloadSection(walletData) {
  const addressElement = document.getElementById("new-wallet-address");
  const balanceElement = document.getElementById("new-wallet-balance");
  const downloadSection = document.getElementById("download-section");

  if (addressElement) addressElement.textContent = walletData.address;
  if (balanceElement) balanceElement.textContent = `${walletData.initialBalance || walletData.balance} coins`;
  downloadSection?.classList.remove("hidden");
}

function downloadPrivateKey() {
  if (!newWalletData || !newWalletData.privateKey) return;

  try {
    // Decode base64 content from your API response
    const privateKeyContent = atob(newWalletData.privateKey.content);
    const filename = newWalletData.privateKey.fileName;
    const mimeType = newWalletData.privateKey.mimeType;

    downloadFile(privateKeyContent, filename, mimeType);

    showToast("Private key downloaded successfully!", "success");
    showToast("Please keep your private key safe and use it to login.", "info");
  } catch (error) {
    console.error("Download error:", error);
    showToast("Error downloading private key", "error");
  }
}
