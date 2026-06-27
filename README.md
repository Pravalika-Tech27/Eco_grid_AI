# 🚀 EcoGrid AI (HerSafety) – Smart Urban Waste Management & Recycling Platform

> **Winner - Smart Cities & Sustainability Category**  
> An AI-powered, IoT-simulated waste management system that connects citizens, collection workers, and municipal bodies to build zero-waste communities.

---

## 📌 Project Overview
EcoGrid AI addresses the urban waste crisis by combining edge computer vision (AI), IoT telemetry simulation, and interactive mapping. Citizens snap images of waste to get instant, AI-guided segregation instructions while earning Green Points. Municipalities monitor real-time bin levels, assign drivers, and dynamically optimize trash collection routes.

### 🌟 Key Features
- **Instant AI Waste Classifier**: Integrated with the Gemini API to analyze waste and classify it into Organic, Recyclable, Hazardous, or E-Waste.
- **IoT Smart Bin Network**: A background telemetry simulator that reports real-time bin levels ($0\% - 100\%$) and alerts operators when bins exceed $80\%$.
- **Dynamic Route Optimization**: An interactive Leaflet map displaying active trash reports and bins, recalculating optimized driver routes.
- **Green Gamification**: Citizen loyalty system where users earn Green Coins for verified reports, redeemable at local eco-partners.

---

## 🛠️ Technology Stack
- **Frontend**: Single Page Application (SPA) built with HTML5, Vanilla CSS (Premium Glassmorphism Dark Mode), and JavaScript (ES6+).
- **Interactive Maps**: LeafletJS with OpenStreetMap layers.
- **Backend Server**: Node.js & Express API Gateway.
- **AI Engine**: Google Gemini API (via Vision models).
- **Environment Management**: Dotenv.

---

## 📂 Project Structure
```
hersafety/
├── README.md
├── package.json
├── server.js               # Backend API and server
├── .env.example            # Environment variables template
└── public/                 # Static asset folder
    ├── index.html          # Main SPA interface
    ├── css/
    │   └── style.css       # Premium CSS design tokens & layouts
    └── js/
        └── app.js          # Client-side map & dashboard logic
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
Ensure you have [Node.js](https://nodejs.org/) installed (v18.0.0 or higher recommended).

### 2. Installation
Clone this repository to your local machine, open your terminal, and run:
```bash
npm install
```

### 3. Environment Setup
Create a `.env` file in the root directory:
```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key_here
```
> *Note: If no API key is provided, the application will fallback to a smart, simulated local AI engine so you can still fully demo the project!*

### 4. Running the Project
Launch the developer server:
```bash
npm run dev
```
Open your browser and navigate to: **`http://localhost:3000`**

---

## 📊 API Gateway Documentation
| Method | Endpoint | Description | Payload / Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Simple session authentication | `{ email, password }` |
| `POST` | `/api/reports/create` | Submit coordinates & base64 image | `{ image, lat, lng }` $\rightarrow$ Returns AI Segregation JSON |
| `GET` | `/api/bins/status` | Fetch telemetry levels for smart bins | Returns array of bin metrics |
| `POST` | `/api/bins/simulate` | Triggers background IoT telemetry updates | Simulates real-time bin fills |

---

## 💡 Pitch Deck Slides & Speaker Notes
A professional 10-slide outline with detailed speaker notes is available in [implementation_plan.md](file:///C:/Users/LENOVO/.gemini/antigravity-ide/brain/4bea8939-f5e7-47f2-9514-1ab55721b7dd/implementation_plan.md) inside your IDE workspace environment. Use this to prepare your 5-minute presentation.

# Eco_grid_AI
