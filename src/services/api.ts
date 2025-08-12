const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

class ApiService {
  private baseURL: string;
  private token: string | null = null;

  constructor() {
    this.baseURL = API_BASE_URL;
    this.token = localStorage.getItem('bloodlink_token');
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Authentication
  async login(email: string, password: string) {
    const response = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    
    if (response.token) {
      this.token = response.token;
      localStorage.setItem('bloodlink_token', response.token);
    }
    
    return response;
  }

  async register(userData: any) {
    const response = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
    
    if (response.token) {
      this.token = response.token;
      localStorage.setItem('bloodlink_token', response.token);
    }
    
    return response;
  }

  async getProfile() {
    return this.request('/auth/profile');
  }

  // Blood Banks
  async getBloodBanks() {
    return this.request('/blood-banks');
  }

  async searchBloodBanks(bloodType: string) {
    return this.request(`/blood-banks/search/${bloodType}`);
  }

  async updateBloodStock(bloodBankId: number, bloodType: string, quantity: number) {
    return this.request(`/blood-banks/${bloodBankId}/stock`, {
      method: 'PUT',
      body: JSON.stringify({ bloodType, quantity }),
    });
  }

  async getBloodBankStats() {
    return this.request('/blood-banks/stats');
  }

  // Donors
  async getDonors() {
    return this.request('/donors');
  }

  async getNearbyDonors(lat: number, lng: number, bloodType: string, radius = 0.5) {
    return this.request(`/donors/nearby?lat=${lat}&lng=${lng}&bloodType=${bloodType}&radius=${radius}`);
  }

  async registerDonor(donorData: any) {
    return this.request('/donors/register', {
      method: 'POST',
      body: JSON.stringify(donorData),
    });
  }

  async recordDonation(donorId: number, donationData: any) {
    return this.request(`/donors/${donorId}/donate`, {
      method: 'POST',
      body: JSON.stringify(donationData),
    });
  }

  // Alerts
  async sendEmergencyAlert(alertData: any) {
    return this.request('/alerts/emergency', {
      method: 'POST',
      body: JSON.stringify(alertData),
    });
  }

  async getRecentAlerts() {
    return this.request('/alerts/recent');
  }

  async respondToAlert(alertId: number, response: string) {
    return this.request('/alerts/respond', {
      method: 'POST',
      body: JSON.stringify({ alertId, response }),
    });
  }

  // Stock
  async getStockLevels() {
    return this.request('/stock/levels');
  }

  async getStockHistory(bloodBankId: number, days = 7) {
    return this.request(`/stock/history/${bloodBankId}?days=${days}`);
  }

  async bulkUpdateStock(bloodBankId: number, stockUpdates: any[]) {
    return this.request('/stock/bulk-update', {
      method: 'PUT',
      body: JSON.stringify({ bloodBankId, stockUpdates }),
    });
  }

  async getCriticalStock() {
    return this.request('/stock/critical');
  }

  // Utility
  logout() {
    this.token = null;
    localStorage.removeItem('bloodlink_token');
  }

  isAuthenticated() {
    return !!this.token;
  }
}

export const apiService = new ApiService();
export default apiService;