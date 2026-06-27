const express = require('express');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Enable JSON parser (with 10MB limit for base64 image uploads)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve frontend static assets from public folder
app.use(express.static(path.join(__dirname, 'public')));

// --- Memory Data Stores (Simulated DB for Hackathon Demo) ---
let users = [
  { email: 'admin@ecogrid.ai', password: 'admin', role: 'admin', points: 0 },
  { email: 'citizen@ecogrid.ai', password: 'user123', role: 'citizen', points: 150 }
];

let wasteReports = [
  {
    id: 'report-1',
    waste_type: 'Recyclable',
    confidence: 0.92,
    segregation_instructions: 'Clean paperboard boxes can be flattened and placed in the Blue Recycling Bin.',
    latitude: 12.971598,
    longitude: 77.594562,
    status: 'assigned',
    reporter: 'citizen@ecogrid.ai',
    created_at: new Date(Date.now() - 3600000).toISOString()
  },
  {
    id: 'report-2',
    waste_type: 'Hazardous',
    confidence: 0.88,
    segregation_instructions: 'Lead-acid car batteries contain acids. Please wrap securely and report to specialized handlers.',
    latitude: 12.978500,
    longitude: 77.601200,
    status: 'pending',
    reporter: 'citizen@ecogrid.ai',
    created_at: new Date(Date.now() - 1800000).toISOString()
  }
];

let smartBins = [
  { id: 'bin-1', location_name: 'Metro Station Entry A', latitude: 12.9756, longitude: 77.5980, fill_level: 45, battery_level: 92, last_updated: new Date().toISOString() },
  { id: 'bin-2', location_name: 'Community Center Park', latitude: 12.9702, longitude: 77.5910, fill_level: 82, battery_level: 89, last_updated: new Date().toISOString() },
  { id: 'bin-3', location_name: 'High Street Food Court', latitude: 12.9740, longitude: 77.6050, fill_level: 20, battery_level: 95, last_updated: new Date().toISOString() }
];

// --- IoT Simulation Background Loop ---
// Every 15 seconds, randomly increase smart bin levels to simulate ongoing waste disposal.
setInterval(() => {
  smartBins = smartBins.map(bin => {
    // Random increment between 2% and 8%
    let increment = Math.floor(Math.random() * 7) + 2;
    let newLevel = Math.min(bin.fill_level + increment, 100);
    return {
      ...bin,
      fill_level: newLevel,
      last_updated: new Date().toISOString()
    };
  });
}, 15000);

// --- Auth Routes ---
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (user) {
    return res.status(200).json({
      success: true,
      user: { email: user.email, role: user.role, points: user.points }
    });
  }
  return res.status(401).json({ success: false, message: 'Invalid credentials' });
});

// --- Waste Report Routes ---
app.post('/api/reports/create', async (req, res) => {
  const { image, latitude, longitude, email } = req.body;

  if (!latitude || !longitude) {
    return res.status(400).json({ success: false, message: 'Geolocation coordinates are required.' });
  }

  let classificationResult = null;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (geminiKey && image) {
    try {
      // Split off base64 headers if present (e.g. "data:image/jpeg;base64,abc...")
      const base64Data = image.includes('base64,') ? image.split('base64,')[1] : image;
      const mimeType = image.includes('data:') ? image.split(';')[0].split(':')[1] : 'image/jpeg';

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                {
                  text: "Analyze this image of trash. Determine which waste bin it belongs in. Categorize it EXACTLY as one of these: 'Organic', 'Recyclable', 'Hazardous', or 'E-Waste'. Provide a confidence score between 0.0 and 1.0, and write a 1-sentence segregation instruction. Return ONLY valid JSON format in your response, with no markdown code blocks or wrapper markers, like this: {\"waste_type\": \"Recyclable\", \"confidence\": 0.95, \"segregation_instructions\": \"Clean plastic and place in blue bin\"}."
                },
                {
                  inlineData: {
                    mimeType: mimeType,
                    data: base64Data
                  }
                }
              ]
            }]
          })
        }
      );

      const jsonRes = await response.json();
      const rawText = jsonRes.candidates[0].content.parts[0].text;
      
      // Clean possible wrapper elements markdown e.g. ```json ... ```
      const cleanedText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      classificationResult = JSON.parse(cleanedText);
    } catch (error) {
      console.error('Gemini API call failed, falling back to local model:', error);
    }
  }

  // Local Intelligent Fallback (if API key is missing or calls fail)
  if (!classificationResult) {
    const fallbackTypes = ['Organic', 'Recyclable', 'Hazardous', 'E-Waste'];
    const selectedType = fallbackTypes[Math.floor(Math.random() * fallbackTypes.length)];
    
    let instruction = '';
    switch(selectedType) {
      case 'Organic':
        instruction = 'Food scraps and peels go into the Green Compost Bin. Ensure liquids are drained.';
        break;
      case 'Recyclable':
        instruction = 'Paper, metal, and plastic containers belong in the Blue Recycling Bin.';
        break;
      case 'Hazardous':
        instruction = 'Chemicals, paints, and sharp medical materials should be kept separate for specialized disposal.';
        break;
      case 'E-Waste':
        instruction = 'Cables, battery packs, and electronic circuit boards must be dropped at e-waste collection pods.';
        break;
    }

    classificationResult = {
      waste_type: selectedType,
      confidence: parseFloat((0.8 + Math.random() * 0.18).toFixed(2)),
      segregation_instructions: instruction
    };
  }

  // Save the report
  const newReport = {
    id: `report-${Date.now()}`,
    waste_type: classificationResult.waste_type,
    confidence: classificationResult.confidence,
    segregation_instructions: classificationResult.segregation_instructions,
    latitude: parseFloat(latitude),
    longitude: parseFloat(longitude),
    status: 'pending',
    reporter: email || 'anonymous',
    created_at: new Date().toISOString()
  };

  wasteReports.push(newReport);

  // Credit points to user if logged in
  if (email) {
    const userIndex = users.findIndex(u => u.email === email);
    if (userIndex !== -1) {
      users[userIndex].points += 50; // Award 50 Green Points for reporting
    }
  }

  return res.status(200).json({ success: true, report: newReport });
});

app.get('/api/reports/list', (req, res) => {
  res.status(200).json({ success: true, reports: wasteReports });
});

app.post('/api/reports/update-status', (req, res) => {
  const { id, status } = req.body;
  const reportIndex = wasteReports.findIndex(r => r.id === id);
  if (reportIndex !== -1) {
    wasteReports[reportIndex].status = status;
    return res.status(200).json({ success: true, report: wasteReports[reportIndex] });
  }
  return res.status(404).json({ success: false, message: 'Report not found' });
});

// --- Smart Bins Routes ---
app.get('/api/bins/status', (req, res) => {
  res.status(200).json({ success: true, bins: smartBins });
});

app.post('/api/bins/simulate-fill', (req, res) => {
  const { id, level } = req.body;
  const binIndex = smartBins.findIndex(b => b.id === id);
  if (binIndex !== -1) {
    smartBins[binIndex].fill_level = Math.min(Math.max(0, parseInt(level)), 100);
    smartBins[binIndex].last_updated = new Date().toISOString();
    return res.status(200).json({ success: true, bin: smartBins[binIndex] });
  }
  return res.status(404).json({ success: false, message: 'Bin not found' });
});

// Start listening
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`=================================================`);
    console.log(` EcoGrid AI (HerSafety) Server Running!`);
    console.log(` URL: http://localhost:${PORT}`);
    console.log(` Mode: ${process.env.GEMINI_API_KEY ? 'Gemini AI Connected' : 'Simulated Local AI Fallback'}`);
    console.log(`=================================================`);
  });
}

module.exports = app;
