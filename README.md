# BloodLink - Emergency Blood Donation Platform

A comprehensive real-time blood donation platform that connects blood banks, patients, and donors to save lives through instant alerts and location-based matching.

## 🚀 Features

### Core Functionality
- **Real-time Blood Stock Monitoring**: Live updates of blood inventory across all blood banks
- **Location-based Donor Alerts**: SMS notifications to donors within 500m radius during emergencies
- **Credit Reward System**: Points-based system for donors with health insurance benefits
- **Emergency Request System**: Instant blood requests with urgency levels
- **Blood Bank Dashboard**: Comprehensive inventory management for blood banks
- **Donor Portal**: Profile management, donation history, and credit tracking

### Technical Features
- **Real-time Updates**: WebSocket connections for live data synchronization
- **SMS Integration**: Twilio-powered emergency alerts to nearby donors
- **Geolocation Services**: Distance-based donor matching and blood bank search
- **RESTful API**: Complete backend API for all platform operations
- **Responsive Design**: Mobile-first design for emergency accessibility

## 🛠 Tech Stack

### Frontend
- **React 18** with TypeScript
- **Tailwind CSS** for styling
- **Lucide React** for icons
- **Socket.io Client** for real-time updates
- **Vite** for development and building

### Backend
- **Node.js** with Express
- **SQLite** database (production-ready for PostgreSQL/MySQL)
- **Socket.io** for real-time communication
- **Twilio** for SMS alerts
- **JWT** for authentication
- **bcryptjs** for password hashing

## 📦 Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd bloodlink-platform
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   # Server Configuration
   PORT=3001
   NODE_ENV=development
   JWT_SECRET=your-super-secret-jwt-key
   
   # Twilio SMS (for production)
   TWILIO_ACCOUNT_SID=your_twilio_account_sid
   TWILIO_AUTH_TOKEN=your_twilio_auth_token
   TWILIO_PHONE_NUMBER=your_twilio_phone_number
   ```

4. **Start the development servers**
   ```bash
   # Start both frontend and backend
   npm run dev:full
   
   # Or start them separately
   npm run server  # Backend on port 3001
   npm run dev     # Frontend on port 5173
   ```

## 🏗 Project Structure

```
bloodlink-platform/
├── src/                    # Frontend React application
│   ├── components/         # Reusable UI components
│   ├── hooks/             # Custom React hooks
│   ├── services/          # API service layer
│   └── App.tsx            # Main application component
├── server/                # Backend Node.js application
│   ├── routes/            # API route handlers
│   ├── services/          # Business logic services
│   ├── database/          # Database initialization
│   └── index.js           # Server entry point
└── README.md
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile

### Blood Banks
- `GET /api/blood-banks` - Get all blood banks with stock
- `GET /api/blood-banks/search/:bloodType` - Search by blood type
- `PUT /api/blood-banks/:id/stock` - Update blood stock
- `GET /api/blood-banks/stats` - Get platform statistics

### Donors
- `GET /api/donors` - Get all donors
- `GET /api/donors/nearby` - Find nearby donors
- `POST /api/donors/register` - Register new donor
- `POST /api/donors/:id/donate` - Record donation

### Alerts
- `POST /api/alerts/emergency` - Send emergency alert
- `GET /api/alerts/recent` - Get recent alerts
- `POST /api/alerts/respond` - Respond to alert

### Stock Management
- `GET /api/stock/levels` - Get current stock levels
- `GET /api/stock/critical` - Get critical stock alerts
- `PUT /api/stock/bulk-update` - Bulk update stock levels

## 🔄 Real-time Events

The platform uses WebSocket connections for real-time updates:

- `stock-updated` - Blood stock level changes
- `emergency-alert` - New emergency blood requests
- `critical-stock-alert` - Low stock warnings
- `donation-recorded` - New donations recorded

## 📱 SMS Alert System

The platform integrates with Twilio for SMS notifications:

- **Emergency Alerts**: Sent to compatible donors within 500m
- **Stock Alerts**: Sent to regular donors when stock is critically low
- **Response Tracking**: Donors can respond to alerts via SMS

## 🏥 Blood Compatibility

The system implements proper blood compatibility rules:

- **Universal Donors**: O- can donate to all types
- **Universal Recipients**: AB+ can receive from all types
- **Type-specific**: A+/A- can donate to A+/AB+, etc.
- **Rh Factor**: Negative types can donate to both positive and negative

## 🎯 Credit System

Donors earn credits for each donation:
- **10 credits** per blood unit donated
- **Health insurance discounts** (5% per 50 credits)
- **Free medical check-ups** (100 credits)
- **Priority emergency care** for active donors

## 🚀 Deployment

### Frontend (Netlify/Vercel)
```bash
npm run build
# Deploy dist/ folder
```

### Backend (Railway/Render/Heroku)
```bash
# Set environment variables
# Deploy server/ directory
```

### Database Migration
For production, migrate from SQLite to PostgreSQL:
1. Update DATABASE_URL in environment
2. Install pg package: `npm install pg`
3. Update database connection in `server/database/init.js`

## 🔒 Security Features

- **JWT Authentication** with secure token handling
- **Password Hashing** using bcryptjs
- **Input Validation** on all API endpoints
- **CORS Configuration** for cross-origin requests
- **Rate Limiting** (recommended for production)

## 📊 Monitoring & Analytics

The platform includes:
- **Real-time Statistics** dashboard
- **Stock Level Monitoring** with alerts
- **Donation Tracking** and history
- **Response Time Metrics** for emergency alerts
- **Geographic Distribution** of donors and blood banks

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-feature`
3. Commit changes: `git commit -am 'Add new feature'`
4. Push to branch: `git push origin feature/new-feature`
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation in `/docs`

---

**BloodLink** - Connecting lives through technology, one donation at a time. 🩸❤️