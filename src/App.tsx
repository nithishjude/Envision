import React, { useState, useEffect } from 'react';
import { useSocket } from './hooks/useSocket';
import apiService from './services/api';
import { 
  Heart, 
  MapPin, 
  Phone, 
  Shield, 
  Clock, 
  Users, 
  Droplet,
  Search,
  Plus,
  Star,
  Gift,
  Bell,
  Menu,
  X
} from 'lucide-react';

interface BloodBank {
  id: number;
  name: string;
  address: string;
  phone: string;
  distance: number;
  stock: {
    'A+': number;
    'A-': number;
    'B+': number;
    'B-': number;
    'AB+': number;
    'AB-': number;
    'O+': number;
    'O-': number;
  };
}

interface Donor {
  id: number;
  name: string;
  bloodType: string;
  location: string;
  distance: number;
  credits: number;
  lastDonation: string;
  phone: string;
}

interface StockAlert {
  id: number;
  bloodType: string;
  urgency: 'critical' | 'urgent' | 'moderate';
  location: string;
  timestamp: string;
}

const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const mockBloodBanks: BloodBank[] = [
  {
    id: 1,
    name: 'City General Hospital',
    address: '123 Medical Center Dr',
    phone: '+1 (555) 123-4567',
    distance: 0.3,
    stock: { 'A+': 15, 'A-': 8, 'B+': 12, 'B-': 4, 'AB+': 6, 'AB-': 2, 'O+': 20, 'O-': 3 }
  },
  {
    id: 2,
    name: 'Metropolitan Blood Bank',
    address: '456 Health Plaza',
    phone: '+1 (555) 234-5678',
    distance: 0.7,
    stock: { 'A+': 8, 'A-': 12, 'B+': 5, 'B-': 9, 'AB+': 3, 'AB-': 7, 'O+': 18, 'O-': 1 }
  },
  {
    id: 3,
    name: 'Community Blood Center',
    address: '789 Care Ave',
    phone: '+1 (555) 345-6789',
    distance: 1.2,
    stock: { 'A+': 22, 'A-': 6, 'B+': 14, 'B-': 2, 'AB+': 8, 'AB-': 4, 'O+': 25, 'O-': 0 }
  }
];

const mockDonors: Donor[] = [
  {
    id: 1,
    name: 'Sarah Johnson',
    bloodType: 'O-',
    location: 'Downtown Area',
    distance: 0.2,
    credits: 150,
    lastDonation: '2024-01-15',
    phone: '+1 (555) 111-2222'
  },
  {
    id: 2,
    name: 'Michael Chen',
    bloodType: 'A+',
    location: 'Medical District',
    distance: 0.4,
    credits: 89,
    lastDonation: '2023-12-20',
    phone: '+1 (555) 333-4444'
  },
  {
    id: 3,
    name: 'Emma Rodriguez',
    bloodType: 'B-',
    location: 'City Center',
    distance: 0.1,
    credits: 203,
    lastDonation: '2024-01-08',
    phone: '+1 (555) 555-6666'
  }
];

function App() {
  const [activeSection, setActiveSection] = useState('home');
  const [selectedBloodType, setSelectedBloodType] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [donorsAlerted, setDonorsAlerted] = useState<Donor[]>([]);
  const [realTimeStats, setRealTimeStats] = useState({
    totalBanks: 12,
    totalUnits: 1834,
    criticalStock: 5,
    todayRequests: 47
  });

  const { on, off, emit } = useSocket();

  useEffect(() => {
    // Load initial stats
    loadStats();
    loadRecentAlerts();

    // Set up real-time event listeners
    on('stock-updated', handleStockUpdate);
    on('emergency-alert', handleEmergencyAlert);
    on('critical-stock-alert', handleCriticalStockAlert);
    on('donation-recorded', handleDonationRecorded);

    return () => {
      off('stock-updated', handleStockUpdate);
      off('emergency-alert', handleEmergencyAlert);
      off('critical-stock-alert', handleCriticalStockAlert);
      off('donation-recorded', handleDonationRecorded);
    };
  }, []);

  const loadStats = async () => {
    try {
      const stats = await apiService.getBloodBankStats();
      setRealTimeStats(stats);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const loadRecentAlerts = async () => {
    try {
      const recentAlerts = await apiService.getRecentAlerts();
      setAlerts(recentAlerts.map((alert: any) => ({
        id: alert.id,
        bloodType: alert.blood_type,
        urgency: alert.urgency,
        location: alert.location,
        timestamp: new Date(alert.timestamp).toLocaleTimeString()
      })));
    } catch (error) {
      console.error('Failed to load recent alerts:', error);
    }
  };

  const handleStockUpdate = (data: any) => {
    console.log('Stock updated:', data);
    // Update local state if needed
    loadStats(); // Refresh stats
  };

  const handleEmergencyAlert = (data: any) => {
    const newAlert: StockAlert = {
      id: data.requestId,
      bloodType: data.bloodType,
      urgency: data.urgency,
      location: data.location,
      timestamp: new Date(data.timestamp).toLocaleTimeString()
    };
    setAlerts(prev => [...prev.slice(-4), newAlert]);
  };

  const handleCriticalStockAlert = (data: any) => {
    const newAlert: StockAlert = {
      id: Date.now(),
      bloodType: data.bloodType,
      urgency: 'critical',
      location: `Blood Bank ${data.bloodBankId}`,
      timestamp: new Date(data.timestamp).toLocaleTimeString()
    };
    setAlerts(prev => [...prev.slice(-4), newAlert]);
  };

  const handleDonationRecorded = (data: any) => {
    console.log('Donation recorded:', data);
    loadStats(); // Refresh stats
  };

  const handleBloodSearch = async (bloodType: string) => {
    setSelectedBloodType(bloodType);
    
    try {
      const results = await apiService.searchBloodBanks(bloodType);
      setSearchResults(results);
    } catch (error) {
      console.error('Failed to search blood banks:', error);
      setSearchResults([]);
    }
  };

  const triggerEmergencyAlert = async (bloodType: string) => {
    try {
      // Mock emergency request data
      const emergencyData = {
        patientName: `Emergency Patient ${Date.now()}`,
        patientPhone: '+1555000000',
        bloodType,
        quantityNeeded: 2,
        urgency: 'critical',
        hospitalName: 'City General Hospital',
        latitude: 40.7128,
        longitude: -74.0060
      };

      const response = await apiService.sendEmergencyAlert(emergencyData);
      
      // Show alerted donors
      setDonorsAlerted(response.donors.map((donor: any) => ({
        id: donor.id,
        name: donor.name,
        phone: donor.phone,
        bloodType: donor.bloodType,
        location: `${donor.distance}m away`,
        distance: donor.distance / 1000, // Convert to km
        credits: 0,
        lastDonation: ''
      })));
      
      // Hide after 5 seconds
      setTimeout(() => {
        setDonorsAlerted([]);
      }, 5000);
      
    } catch (error) {
      console.error('Failed to send emergency alert:', error);
    }
  };

  const getStockStatus = (count: number) => {
    if (count === 0) return { status: 'critical', color: 'text-red-600 bg-red-50' };
    if (count <= 5) return { status: 'low', color: 'text-orange-600 bg-orange-50' };
    return { status: 'available', color: 'text-green-600 bg-green-50' };
  };

  const Navigation = () => (
    <nav className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <div className="flex items-center space-x-2">
              <div className="bg-red-600 p-2 rounded-full">
                <Heart className="h-6 w-6 text-white" />
              </div>
              <span className="text-xl font-bold text-gray-900">BloodLink</span>
            </div>
          </div>
          
          <div className="hidden md:flex items-center space-x-8">
            <button
              onClick={() => setActiveSection('home')}
              className={`px-3 py-2 text-sm font-medium ${activeSection === 'home' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Home
            </button>
            <button
              onClick={() => setActiveSection('search')}
              className={`px-3 py-2 text-sm font-medium ${activeSection === 'search' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Find Blood
            </button>
            <button
              onClick={() => setActiveSection('donor')}
              className={`px-3 py-2 text-sm font-medium ${activeSection === 'donor' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Donor Portal
            </button>
            <button
              onClick={() => setActiveSection('banks')}
              className={`px-3 py-2 text-sm font-medium ${activeSection === 'banks' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Blood Banks
            </button>
          </div>
          
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="text-gray-500 hover:text-gray-700"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>
      
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t">
          <div className="px-2 pt-2 pb-3 space-y-1">
            {[
              { key: 'home', label: 'Home' },
              { key: 'search', label: 'Find Blood' },
              { key: 'donor', label: 'Donor Portal' },
              { key: 'banks', label: 'Blood Banks' }
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => {
                  setActiveSection(item.key);
                  setMobileMenuOpen(false);
                }}
                className={`block w-full text-left px-3 py-2 text-base font-medium ${
                  activeSection === item.key 
                    ? 'text-blue-600 bg-blue-50' 
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </nav>
  );

  const HomePage = () => (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-red-50">
      {/* Hero Section */}
      <div className="relative bg-gradient-to-r from-blue-600 to-red-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <div className="text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              Save Lives in Real-Time
            </h1>
            <p className="text-xl md:text-2xl mb-8 opacity-90">
              Connect blood banks, patients, and donors instantly with location-based alerts
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button 
                onClick={() => setActiveSection('search')}
                className="bg-white text-blue-600 px-8 py-3 rounded-lg font-semibold text-lg hover:bg-gray-100 transition-colors"
              >
                Find Blood Now
              </button>
              <button 
                onClick={() => setActiveSection('donor')}
                className="border-2 border-white text-white px-8 py-3 rounded-lg font-semibold text-lg hover:bg-white hover:text-blue-600 transition-colors"
              >
                Become a Donor
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">How BloodLink Works</h2>
          <p className="text-xl text-gray-600">Three simple steps to save lives</p>
        </div>
        
        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center p-6">
            <div className="bg-blue-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
              <Clock className="h-8 w-8 text-blue-600" />
            </div>
            <h3 className="text-xl font-semibold mb-4">Real-Time Monitoring</h3>
            <p className="text-gray-600">Blood banks update their stock levels instantly. Patients see live availability across all locations.</p>
          </div>
          
          <div className="text-center p-6">
            <div className="bg-red-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
              <MapPin className="h-8 w-8 text-red-600" />
            </div>
            <h3 className="text-xl font-semibold mb-4">Location-Based Alerts</h3>
            <p className="text-gray-600">When blood is needed urgently, we alert registered donors within 500m via SMS instantly.</p>
          </div>
          
          <div className="text-center p-6">
            <div className="bg-green-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
              <Gift className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold mb-4">Reward System</h3>
            <p className="text-gray-600">Earn credits for every donation. Redeem for health insurance discounts and medical benefits.</p>
          </div>
        </div>
      </div>

      {/* Live Stats */}
      <div className="bg-gray-50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Live Platform Stats</h2>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600 mb-2">{realTimeStats.totalBanks}</div>
              <div className="text-gray-600">Blood Banks</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600 mb-2">{realTimeStats.totalUnits}</div>
              <div className="text-gray-600">Units Available</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-red-600 mb-2">{realTimeStats.criticalStock}</div>
              <div className="text-gray-600">Critical Stock</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-orange-600 mb-2">{realTimeStats.todayRequests}</div>
              <div className="text-gray-600">Today's Requests</div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Alerts */}
      {alerts.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-2xl font-bold text-gray-900 mb-8">Recent Alerts</h2>
          <div className="space-y-4">
            {alerts.slice(-3).map((alert) => (
              <div key={alert.id} className="bg-white border-l-4 border-red-500 p-4 shadow-sm rounded-r-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {alert.urgency.toUpperCase()}: {alert.bloodType} needed at {alert.location}
                    </p>
                    <p className="text-sm text-gray-600">{alert.timestamp}</p>
                  </div>
                  <Bell className="h-5 w-5 text-red-500" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const BloodSearchPage = () => (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Find Blood</h1>
        <p className="text-lg text-gray-600">Search for available blood types at nearby blood banks</p>
      </div>

      <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">Select Blood Type</h2>
        <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
          {bloodTypes.map((type) => (
            <button
              key={type}
              onClick={() => handleBloodSearch(type)}
              className={`p-3 rounded-lg border-2 font-semibold transition-colors ${
                selectedBloodType === type
                  ? 'border-blue-500 bg-blue-50 text-blue-600'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {selectedBloodType && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold">
              Available {selectedBloodType} Blood Banks
            </h2>
            <button
              onClick={() => triggerEmergencyAlert(selectedBloodType)}
              className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center space-x-2"
            >
              <Bell className="h-4 w-4" />
              <span>Emergency Alert</span>
            </button>
          </div>

          <div className="grid gap-6">
            {searchResults.map((bank) => {
              const stock = bank.quantity || 0;
              const stockInfo = getStockStatus(stock);
              
              return (
                <div key={bank.id} className="bg-white rounded-xl shadow-lg p-6">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                    <div className="mb-4 md:mb-0">
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">{bank.name}</h3>
                      <p className="text-gray-600 flex items-center mb-1">
                        <MapPin className="h-4 w-4 mr-2" />
                        {bank.address}
                      </p>
                      <p className="text-gray-600 flex items-center">
                        <Phone className="h-4 w-4 mr-2" />
                        {bank.phone}
                      </p>
                    </div>
                    
                    <div className="flex items-center space-x-4">
                      <div className={`px-3 py-2 rounded-lg ${stockInfo.color}`}>
                        <div className="flex items-center space-x-2">
                          <Droplet className="h-4 w-4" />
                          <span className="font-semibold">{stock} units</span>
                        </div>
                      </div>
                      <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">
                        Contact
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {searchResults.length === 0 && (
            <div className="text-center py-12">
              <div className="bg-orange-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="h-8 w-8 text-orange-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No Stock Available</h3>
              <p className="text-gray-600 mb-4">
                {selectedBloodType} is currently not available at nearby blood banks
              </p>
              <button
                onClick={() => triggerEmergencyAlert(selectedBloodType)}
                className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700 transition-colors"
              >
                Send Emergency Alert to Donors
              </button>
            </div>
          )}
        </div>
      )}

      {donorsAlerted.length > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold mb-4">SMS Alerts Sent!</h3>
            <p className="text-gray-600 mb-4">
              Emergency alerts sent to {donorsAlerted.length} compatible donors within 500m:
            </p>
            <div className="space-y-2 mb-4">
              {donorsAlerted.map((donor) => (
                <div key={donor.id} className="flex items-center justify-between text-sm">
                  <span>{donor.name} ({donor.bloodType}) — {donor.phone}</span>
                  <span className="text-green-600">✓ SMS Sent</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setDonorsAlerted([])}
              className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const DonorPortal = () => (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Donor Portal</h1>
        <p className="text-lg text-gray-600">Manage your donation profile and track rewards</p>
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="text-center">
            <div className="bg-blue-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="h-10 w-10 text-blue-600" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Sarah Johnson</h3>
            <div className="inline-block bg-red-100 text-red-600 px-3 py-1 rounded-full text-sm font-semibold mb-4">
              O- Universal Donor
            </div>
            <div className="space-y-2 text-sm text-gray-600">
              <p>Last Donation: Jan 15, 2024</p>
              <p>Total Donations: 15</p>
              <p>Next Eligible: Feb 15, 2024</p>
            </div>
          </div>
        </div>

        {/* Credits Card */}
        <div className="bg-gradient-to-br from-green-500 to-green-600 text-white rounded-xl shadow-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold">Credit Score</h3>
            <Star className="h-6 w-6" />
          </div>
          <div className="text-3xl font-bold mb-2">150 Credits</div>
          <p className="text-green-100 mb-4">Earn 10 credits per donation</p>
          <button className="bg-white text-green-600 px-4 py-2 rounded-lg font-semibold hover:bg-gray-100 transition-colors">
            Redeem Credits
          </button>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-xl font-semibold mb-4">Quick Actions</h3>
          <div className="space-y-3">
            <button className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors">
              Schedule Donation
            </button>
            <button className="w-full border border-gray-300 py-2 rounded-lg hover:bg-gray-50 transition-colors">
              Update Location
            </button>
            <button className="w-full border border-gray-300 py-2 rounded-lg hover:bg-gray-50 transition-colors">
              Notification Settings
            </button>
          </div>
        </div>
      </div>

      {/* Nearby Donors */}
      <div className="mt-12">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Nearby Active Donors</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {mockDonors.map((donor) => (
            <div key={donor.id} className="bg-white rounded-xl shadow-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">{donor.name}</h3>
                <span className="bg-red-100 text-red-600 px-2 py-1 rounded-full text-sm font-semibold">
                  {donor.bloodType}
                </span>
              </div>
              <div className="space-y-2 text-sm text-gray-600">
                <p className="flex items-center">
                  <MapPin className="h-4 w-4 mr-2" />
                  {donor.location} ({donor.distance}km)
                </p>
                <p className="flex items-center">
                  <Star className="h-4 w-4 mr-2" />
                  {donor.credits} credits
                </p>
                <p>Last donation: {donor.lastDonation}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Rewards Info */}
      <div className="mt-12 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl p-8">
        <h2 className="text-2xl font-bold mb-4">Reward Benefits</h2>
        <div className="grid md:grid-cols-3 gap-6">
          <div>
            <div className="bg-white bg-opacity-20 p-4 rounded-lg">
              <Shield className="h-8 w-8 mb-3" />
              <h3 className="font-semibold mb-2">Health Insurance</h3>
              <p className="text-sm opacity-90">5% discount per 50 credits</p>
            </div>
          </div>
          <div>
            <div className="bg-white bg-opacity-20 p-4 rounded-lg">
              <Heart className="h-8 w-8 mb-3" />
              <h3 className="font-semibold mb-2">Free Check-ups</h3>
              <p className="text-sm opacity-90">Annual health screening for 100 credits</p>
            </div>
          </div>
          <div>
            <div className="bg-white bg-opacity-20 p-4 rounded-lg">
              <Gift className="h-8 w-8 mb-3" />
              <h3 className="font-semibold mb-2">Priority Care</h3>
              <p className="text-sm opacity-90">Fast-track emergency services</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const BloodBanksPage = () => (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Blood Bank Dashboard</h1>
        <p className="text-lg text-gray-600">Monitor and manage blood inventory across all locations</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Units</p>
              <p className="text-2xl font-bold text-gray-900">{realTimeStats.totalUnits}</p>
            </div>
            <Droplet className="h-8 w-8 text-blue-600" />
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Critical Stock</p>
              <p className="text-2xl font-bold text-red-600">{realTimeStats.criticalStock}</p>
            </div>
            <Bell className="h-8 w-8 text-red-600" />
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Active Banks</p>
              <p className="text-2xl font-bold text-green-600">{realTimeStats.totalBanks}</p>
            </div>
            <MapPin className="h-8 w-8 text-green-600" />
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Today's Requests</p>
              <p className="text-2xl font-bold text-orange-600">{realTimeStats.todayRequests}</p>
            </div>
            <Clock className="h-8 w-8 text-orange-600" />
          </div>
        </div>
      </div>

      {/* Blood Banks List */}
      <div className="space-y-6">
        {mockBloodBanks.map((bank) => (
          <div key={bank.id} className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{bank.name}</h3>
                <p className="text-gray-600 flex items-center mb-1">
                  <MapPin className="h-4 w-4 mr-2" />
                  {bank.address}
                </p>
                <p className="text-gray-600 flex items-center">
                  <Phone className="h-4 w-4 mr-2" />
                  {bank.phone}
                </p>
              </div>
              <div className="mt-4 lg:mt-0">
                <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors mr-3">
                  Update Stock
                </button>
                <button className="border border-gray-300 px-6 py-2 rounded-lg hover:bg-gray-50 transition-colors">
                  View Details
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
              {bloodTypes.map((type) => {
                const count = bank.stock[type as keyof typeof bank.stock];
                const stockInfo = getStockStatus(count);
                
                return (
                  <div key={type} className={`p-3 rounded-lg text-center ${stockInfo.color}`}>
                    <div className="font-semibold text-sm">{type}</div>
                    <div className="text-lg font-bold">{count}</div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Add New Bank */}
      <div className="mt-8">
        <button className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2">
          <Plus className="h-5 w-5" />
          <span>Add New Blood Bank</span>
        </button>
      </div>
    </div>
  );

  const renderActiveSection = () => {
    switch (activeSection) {
      case 'home':
        return <HomePage />;
      case 'search':
        return <BloodSearchPage />;
      case 'donor':
        return <DonorPortal />;
      case 'banks':
        return <BloodBanksPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      {renderActiveSection()}
    </div>
  );
}

export default App;