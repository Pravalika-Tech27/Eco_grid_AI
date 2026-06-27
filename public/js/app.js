/* ==========================================================================
   EcoGrid AI (HerSafety) – Client Controller Logic
   ========================================================================== */

// --- Global App State ---
let currentUser = null;
let currentCoords = { lat: 12.971598, lng: 77.594562 }; // Default Bangalore coordinates
let selectedImageBase64 = null;
let leafletMap = null;
let mapMarkers = [];
let routingLine = null;

// --- Initialization on Dom Load ---
document.addEventListener('DOMContentLoaded', () => {
  setupViewControls();
  requestUserLocation();
  setupImageUploader();
  
  // Set default placeholder points
  updatePointsDisplay(150);
});

// --- View Switching and Session Controls ---
function setupViewControls() {
  const loginForm = document.getElementById('login-form');
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      
      if (data.success) {
        currentUser = data.user;
        showViewPanel(currentUser.role === 'admin' ? 'admin-view' : 'citizen-view');
        
        if (currentUser.role === 'admin') {
          // Initialize map after layout transition
          setTimeout(initAdminMap, 300);
          // Set interval to poll smart bin levels
          setInterval(fetchSmartBinStatus, 8000);
        } else {
          updatePointsDisplay(currentUser.points);
        }
      } else {
        alert('Authentication failed: ' + data.message);
      }
    } catch (err) {
      console.error(err);
      alert('Network error connecting to backend API.');
    }
  });
}

function showViewPanel(panelId) {
  document.querySelectorAll('.view-panel').forEach(panel => {
    panel.classList.remove('active');
  });
  const activePanel = document.getElementById(panelId);
  activePanel.style.display = 'flex';
  setTimeout(() => {
    activePanel.classList.add('active');
  }, 50);
}

function setDemoCredentials(email, password) {
  document.getElementById('login-email').value = email;
  document.getElementById('login-password').value = password;
}

function logout() {
  currentUser = null;
  selectedImageBase64 = null;
  clearImagePreview();
  showViewPanel('login-view');
}

function updatePointsDisplay(points) {
  const pointsVal = document.getElementById('citizen-points-val');
  if (pointsVal) {
    pointsVal.textContent = points;
  }
}

// --- Geolocation Auto-Capture ---
function requestUserLocation() {
  const gpsStatus = document.getElementById('gps-status');
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        currentCoords.lat = position.coords.latitude;
        currentCoords.lng = position.coords.longitude;
        gpsStatus.textContent = `${currentCoords.lat.toFixed(6)}, ${currentCoords.lng.toFixed(6)}`;
      },
      (error) => {
        console.warn('Geolocation denied, utilizing default coordinates:', error);
        gpsStatus.textContent = `${currentCoords.lat.toFixed(6)}, ${currentCoords.lng.toFixed(6)} (Default)`;
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  } else {
    gpsStatus.textContent = `${currentCoords.lat.toFixed(6)}, ${currentCoords.lng.toFixed(6)} (Default)`;
  }
}

// --- Citizen Snap & Report Functionality ---
function setupImageUploader() {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('waste-image-input');
  const submitBtn = document.getElementById('submit-report-btn');

  // Drag and drop events
  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    }, false);
  });

  dropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length) handleImageFile(files[0]);
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length) handleImageFile(e.target.files[0]);
  });

  // Handle Form Submission
  const reportForm = document.getElementById('report-waste-form');
  reportForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedImageBase64) return;

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Classifying waste...`;

    try {
      const response = await fetch('/api/reports/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: selectedImageBase64,
          latitude: currentCoords.lat,
          longitude: currentCoords.lng,
          email: currentUser ? currentUser.email : null
        })
      });
      const data = await response.json();

      if (data.success) {
        showAIModal(data.report);
        // Refresh points if logged in
        if (currentUser) {
          currentUser.points += 50;
          updatePointsDisplay(currentUser.points);
        }
      } else {
        alert('Reporting failed: ' + data.message);
      }
    } catch (err) {
      console.error(err);
      alert('AI classification server error. Try again.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> Classify Waste with AI`;
    }
  });
}

function handleImageFile(file) {
  const reader = new FileReader();
  reader.readAsDataURL(file);
  reader.onloadend = () => {
    selectedImageBase64 = reader.result;
    
    // UI Preview updates
    document.querySelector('.uploader-prompt').style.display = 'none';
    const previewContainer = document.querySelector('.image-preview-container');
    previewContainer.style.display = 'block';
    document.getElementById('image-preview').src = reader.result;
    
    // Enable button
    document.getElementById('submit-report-btn').disabled = false;
  };
}

function clearImagePreview() {
  selectedImageBase64 = null;
  document.getElementById('waste-image-input').value = '';
  document.querySelector('.uploader-prompt').style.display = 'flex';
  document.querySelector('.image-preview-container').style.display = 'none';
  document.getElementById('submit-report-btn').disabled = true;
}

// --- AI Segregation Advice Dialogs ---
function showAIModal(report) {
  const modal = document.getElementById('ai-modal');
  document.getElementById('ai-tag').textContent = report.waste_type;
  
  // Set styling color of tag
  const tagEl = document.getElementById('ai-tag');
  tagEl.className = 'classification-tag'; // reset
  if (report.waste_type === 'Recyclable') tagEl.style.backgroundColor = 'hsl(150, 84%, 43%)';
  else if (report.waste_type === 'Hazardous') tagEl.style.backgroundColor = 'hsl(354, 85%, 53%)';
  else if (report.waste_type === 'Organic') tagEl.style.backgroundColor = 'hsl(45, 93%, 47%)';
  else tagEl.style.backgroundColor = 'hsl(24, 95%, 50%)';

  const confidencePct = Math.round(report.confidence * 100);
  document.getElementById('ai-confidence-bar').style.width = `${confidencePct}%`;
  document.getElementById('ai-confidence-text').textContent = `${confidencePct}%`;
  document.getElementById('ai-instructions-text').textContent = report.segregation_instructions;

  modal.classList.add('active');
}

function closeAIModal() {
  document.getElementById('ai-modal').classList.remove('active');
  clearImagePreview();
}

function redeemReward(cost, rewardTitle) {
  if (currentUser && currentUser.points >= cost) {
    currentUser.points -= cost;
    updatePointsDisplay(currentUser.points);
    alert(`🎉 Successfully redeemed! Your ticket for "${rewardTitle}" has been saved to your wallet.`);
  } else {
    alert(`❌ Insufficient EcoCoins. Earn more by reporting trash or sorting bins!`);
  }
}

// --- Municipal Admin Map (LeafletJS) ---
function initAdminMap() {
  if (leafletMap) return;

  // Initialize Map centered around Bangalore (default) or user location
  leafletMap = L.map('map-container').setView([currentCoords.lat, currentCoords.lng], 14);

  // CartoDB Dark Matter tile layer for premium dark-mode aesthetic
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 20
  }).addTo(leafletMap);

  // Fetch initial telemetry markers
  fetchReportsAndSmartBins();
}

async function fetchReportsAndSmartBins() {
  // Clear any existing markers
  mapMarkers.forEach(m => leafletMap.removeLayer(m));
  mapMarkers = [];
  if (routingLine) leafletMap.removeLayer(routingLine);

  try {
    // 1. Fetch smart bins
    const binsRes = await fetch('/api/bins/status');
    const binsData = await binsRes.json();
    if (binsData.success) {
      binsData.bins.forEach(bin => {
        let binColor = 'green';
        if (bin.fill_level > 80) binColor = 'red';
        else if (bin.fill_level > 50) binColor = 'orange';

        // Custom circle marker to fit glassmorphic aesthetic
        const marker = L.circleMarker([bin.latitude, bin.longitude], {
          radius: 12,
          fillColor: getFillColor(binColor),
          color: '#ffffff',
          weight: 2,
          fillOpacity: 0.8
        }).addTo(leafletMap);

        marker.bindPopup(`
          <div class="map-popup-card">
            <h4><i class="fa-solid fa-trash-can"></i> Smart Bin: ${bin.location_name}</h4>
            <p><strong>Fill Level:</strong> ${bin.fill_level}%<br>
            <strong>Battery Status:</strong> ${bin.battery_level}%<br>
            <strong>Telemetry Pin:</strong> ${bin.id}</p>
            <div class="map-popup-actions">
              <button class="btn btn-xs btn-primary" onclick="simulateEmptyBin('${bin.id}')">Empty Bin</button>
            </div>
          </div>
        `);
        mapMarkers.push(marker);
      });
      renderBinsList(binsData.bins);
    }

    // 2. Fetch reported waste piles
    const reportsRes = await fetch('/api/reports/list');
    const reportsData = await reportsRes.json();
    if (reportsData.success) {
      reportsData.reports.forEach(rep => {
        if (rep.status === 'resolved') return; // Skip completed items

        // Triangle-like polygon or square markers for reports
        const marker = L.circleMarker([rep.latitude, rep.longitude], {
          radius: 8,
          fillColor: '#F59E0B', // Amber color for trash piles
          color: '#ffffff',
          weight: 1,
          fillOpacity: 0.9
        }).addTo(leafletMap);

        marker.bindPopup(`
          <div class="map-popup-card">
            <h4>⚠️ Reported Hotspot (${rep.waste_type})</h4>
            <p><strong>Segregation Tip:</strong> ${rep.segregation_instructions}<br>
            <strong>Report Status:</strong> ${rep.status}</p>
            <div class="map-popup-actions">
              <button class="btn btn-xs btn-primary" onclick="resolveReport('${rep.id}')">Resolve Alert</button>
            </div>
          </div>
        `);
        mapMarkers.push(marker);
      });
      
      // Update counters
      const activeAlerts = reportsData.reports.filter(r => r.status === 'pending').length;
      document.getElementById('report-counter-val').textContent = reportsData.reports.filter(r => r.status !== 'resolved').length;
      document.getElementById('alert-counter-val').textContent = activeAlerts;
    }

  } catch (err) {
    console.error('Error fetching map telemetry data:', err);
  }
}

function getFillColor(colorName) {
  if (colorName === 'green') return '#10B981'; // emerald
  if (colorName === 'orange') return '#F59E0B'; // amber
  return '#EF4444'; // red
}

// --- Smart Bin Listing Side Panel ---
function renderBinsList(bins) {
  const container = document.getElementById('smart-bins-container');
  container.innerHTML = '';

  bins.forEach(bin => {
    let levelClass = 'low';
    if (bin.fill_level > 80) levelClass = 'high';
    else if (bin.fill_level > 50) levelClass = 'medium';

    const card = document.createElement('div');
    card.className = 'smart-bin-card';
    card.innerHTML = `
      <div class="bin-info">
        <h4>${bin.location_name}</h4>
        <p><i class="fa-solid fa-battery-three-quarters text-emerald"></i> Battery: ${bin.battery_level}% | Updated: Just now</p>
      </div>
      <div class="bin-telemetry">
        <span class="fill-badge ${levelClass}">${bin.fill_level}% Full</span>
      </div>
    `;
    container.appendChild(card);
  });
}

async function fetchSmartBinStatus() {
  if (currentUser && currentUser.role === 'admin') {
    await fetchReportsAndSmartBins();
  }
}

// --- Driver Route Optimization Simulation ---
function triggerRouteOptimization() {
  if (!leafletMap) return;
  
  // Gather coords of all markers that are red (overflowing bins) or amber (trash reports)
  let locations = [];
  
  // Seed with starting center (Municipal Yard Office coordinates)
  locations.push([currentCoords.lat, currentCoords.lng]);

  // Push coordinates from mapMarkers
  mapMarkers.forEach(marker => {
    locations.push([marker.getLatLng().lat, marker.getLatLng().lng]);
  });

  if (locations.length < 2) {
    alert("Zero active trash reports or overflowing bins. No optimization needed!");
    return;
  }

  // Draw polyline connecting hotspots
  if (routingLine) {
    leafletMap.removeLayer(routingLine);
  }

  routingLine = L.polyline(locations, {
    color: 'hsl(150, 84%, 43%)',
    weight: 4,
    opacity: 0.8,
    dashArray: '10, 10',
    lineJoin: 'round'
  }).addTo(leafletMap);

  // Zoom map to path boundary
  leafletMap.fitBounds(routingLine.getBounds());
  alert("🚚 Collection Route Optimized! Route has been pushed to driver smart terminals.");
}

// --- Action Web API handlers called from Map Popups ---
async function simulateEmptyBin(binId) {
  try {
    const response = await fetch('/api/bins/simulate-fill', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: binId, level: 0 })
    });
    const data = await response.json();
    if (data.success) {
      fetchReportsAndSmartBins();
      leafletMap.closePopup();
    }
  } catch (err) {
    console.error(err);
  }
}

async function resolveReport(reportId) {
  try {
    const response = await fetch('/api/reports/update-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: reportId, status: 'resolved' })
    });
    const data = await response.json();
    if (data.success) {
      fetchReportsAndSmartBins();
      leafletMap.closePopup();
    }
  } catch (err) {
    console.error(err);
  }
}
