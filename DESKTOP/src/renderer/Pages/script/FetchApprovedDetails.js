if (typeof window.API_BASE === "undefined") {
  window.API_BASE = "http://localhost:3000/api";

  window.fetchApprovedEvents = async function(endpoint) {
    const token = localStorage.getItem("token");
    const response = await fetch(`${API_BASE}/event-plans/approved/${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error(`Failed to load ${endpoint}`);
    return await response.json();
  };

  window.checkAuth = function() {
    const token = localStorage.getItem("token");
    if (!token) {
      window.location.href = "Auth/LoginPage.html";
      return false;
    }
    return true;
  };

    // In FetchApprovedDetails.js - ADD THIS FUNCTION
    window.formatCurrency = function(amount) {
        if (amount === null || amount === undefined || amount === '') {
            return '₱0.00';
        }
        
        // Convert to number if it's a string
        const numAmount = typeof amount === 'string' ? 
            parseFloat(amount.replace(/[^\d.-]/g, '')) : 
            Number(amount);
        
        if (isNaN(numAmount)) {
            return '₱0.00';
        }
        
        return `₱${numAmount.toLocaleString('en-PH', { 
            minimumFractionDigits: 2, 
            maximumFractionDigits: 2 
        })}`;
    };

    // Also make sure formatDate exists
    window.formatDate = function(dateString) {
        if (!dateString) return 'Date not set';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

  console.log("✅ FetchApprovedDetails.js initialized once");
}


