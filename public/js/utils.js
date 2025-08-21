// Utility functions for the blockchain wallet frontend

// API Configuration
const API_BASE = "";

// Toast notification system
function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;

  document.body.appendChild(toast);

  // Show toast
  setTimeout(() => toast.classList.add("show"), 100);

  // Hide and remove toast
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => {
      if (document.body.contains(toast)) {
        document.body.removeChild(toast);
      }
    }, 300);
  }, 3000);
}

// API request helper with proper error handling
async function apiRequest(endpoint, options = {}) {
  try {
    const url = `${API_BASE}${endpoint}`;

    // Handle body serialization
    let body = options.body;
    const headers = {
      ...options.headers
    };

    // If body is an object and not FormData, stringify it and set content-type
    if (body && typeof body === "object" && !(body instanceof FormData)) {
      body = JSON.stringify(body);
      headers["Content-Type"] = "application/json";
    }

    // Don't set Content-Type for FormData (let browser set it with boundary)
    if (!(body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const config = {
      method: options.method || "GET",
      headers,
      ...options,
      body
    };

    console.log("API Request Debug:", {
      url,
      method: config.method,
      headers: config.headers,
      bodyType: typeof config.body,
      bodyContent: config.body
    });

    const response = await fetch(url, config);

    // Log response for debugging
    console.log("API Response Debug:", {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries())
    });

    const data = await response.json();

    if (response.ok) {
      return { success: true, data };
    } else {
      console.error("API Error Response:", data);
      return { success: false, error: data.error || data.message || "Request failed" };
    }
  } catch (error) {
    console.error("API Request Error:", error);
    return { success: false, error: "Network error. Please check your connection." };
  }
}

// File upload helper for multipart/form-data
async function uploadFile(endpoint, formData, authToken = null) {
  try {
    const url = `${API_BASE}${endpoint}`;
    const headers = {};

    if (authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }

    const response = await fetch(url, {
      method: "POST",
      headers,
      body: formData
    });

    const data = await response.json();

    if (response.ok) {
      return { success: true, data };
    } else {
      return { success: false, error: data.error || data.message || "Upload failed" };
    }
  } catch (error) {
    console.error("Upload Error:", error);
    return { success: false, error: "Network error during upload" };
  }
}

// Loading state management
function setLoading(elementId, isLoading) {
  const element = document.getElementById(elementId);
  if (!element) return;

  if (isLoading) {
    element.disabled = true;
    element.setAttribute("data-original-text", element.textContent);
    element.textContent = "Loading...";
    element.classList.add("loading");
  } else {
    element.disabled = false;
    const originalText = element.getAttribute("data-original-text");
    if (originalText) {
      element.textContent = originalText;
      element.removeAttribute("data-original-text");
    }
    element.classList.remove("loading");
  }
}

// Authentication helpers
function getAuthToken() {
  return localStorage.getItem("authToken");
}

function getWalletAddress() {
  return localStorage.getItem("walletAddress");
}

function setAuthData(token, address) {
  localStorage.setItem("authToken", token);
  localStorage.setItem("walletAddress", address);
}

function clearAuthData() {
  localStorage.removeItem("authToken");
  localStorage.removeItem("walletAddress");
}

function isAuthenticated() {
  return !!getAuthToken();
}

// File download helper
function downloadFile(content, filename, mimeType = "text/plain") {
  const blob = new Blob([content], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

// File reading helper
function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

// Date formatting helper
function formatTimestamp(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

// Auto-redirect helpers
function checkAutoRedirect() {
  if (isAuthenticated() && !window.location.pathname.includes("dashboard.html")) {
    window.location.href = "/dashboard.html";
  }
}

function requireAuth() {
  if (!isAuthenticated()) {
    showToast("Please login to access this page", "error");
    setTimeout(() => {
      window.location.href = "/login.html";
    }, 1500);
  }
}

// Currency formatting
function formatCurrency(amount) {
  return parseFloat(amount).toFixed(2);
}

// Address formatting (show first and last few characters)
function formatAddress(address) {
  if (!address || address.length < 10) return address;
  return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
}

// Copy to clipboard
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied to clipboard!", "success");
  } catch (err) {
    // Fallback for older browsers
    const textArea = document.createElement("textarea");
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand("copy");
    document.body.removeChild(textArea);
    showToast("Copied to clipboard!", "success");
  }
}

// Form validation helpers
function validateWalletAddress(address) {
  // Basic validation - you can make this more specific based on your wallet address format
  return address && address.length > 10;
}

function validateAmount(amount) {
  const num = parseFloat(amount);
  return !isNaN(num) && num > 0;
}

// Error handling
function handleError(error, context = "") {
  console.error(`Error in ${context}:`, error);

  if (error.message && error.message.includes("Failed to fetch")) {
    showToast("Network connection error. Please check your internet connection.", "error");
  } else {
    showToast(error.message || "An unexpected error occurred", "error");
  }
}

// Debounce function for search/input
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Initialize app
function initializeApp() {
  // Check for authentication on protected pages
  const protectedPages = ["/dashboard.html"];
  const currentPage = window.location.pathname;

  if (protectedPages.includes(currentPage)) {
    requireAuth();
  }

  // Add click handlers for copy buttons
  document.addEventListener("click", (e) => {
    if (e.target.classList.contains("copy-btn")) {
      const textToCopy = e.target.getAttribute("data-copy");
      if (textToCopy) {
        copyToClipboard(textToCopy);
      }
    }
  });
}

// Initialize when DOM is loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeApp);
} else {
  initializeApp();
}
