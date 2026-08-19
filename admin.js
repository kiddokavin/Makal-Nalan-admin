// Decoupled Admin Portal Logic
let adminToken = '';
let allComplaints = [];
let filteredComplaints = [];
let activeGrievanceId = null;
let portalApiUrl = window.location.hostname.includes('github.io') ? 'https://makal-nalan-portal.onrender.com' : 'http://localhost:3000'; // Dynamic base URL

// DOM Elements
const loginOverlay = document.getElementById('loginOverlay');
const adminDashboard = document.getElementById('adminDashboard');
const complaintsTableBody = document.getElementById('complaintsTableBody');
const detailModal = document.getElementById('detailModal');
const modalContent = document.getElementById('modalContent');
const modalUpdateStatus = document.getElementById('modalUpdateStatus');
const modalDownloadDocx = document.getElementById('modalDownloadDocx');
const toast = document.getElementById('toast');
const filterDistrict = document.getElementById('filterDistrict');

// Districts of Tamil Nadu (for filter dropdown)
const tamilNaduDistricts = [
    "அரியலூர் / Ariyalur", "செங்கல்பட்டு / Chengalpattu", "சென்னை / Chennai", 
    "கோயம்புத்தூர் / Coimbatore", "கடலூர் / Cuddalore", "தருமபுரி / Dharmapuri", 
    "திண்டுக்கல் / Dindigul", "ஈரோடு / Erode", "கள்ளக்குறிச்சி / Kallakurichi", 
    "காஞ்சிபுரம் / Kanchipuram", "கன்னியாகுமரி / Kanyakumari", "கரூர் / Karur", 
    "கிருஷ்ணகிரி / Krishnagiri", "மதுரை / Madurai", "மயிலாடுதுறை / Mayiladuthurai", 
    "நாகப்பட்டினம் / Nagapattinam", "நாமக்கல் / Namakkal", "நீலகிரி / Nilgiris", 
    "பெரம்பலூர் / Perambalur", "புதுக்கோட்டை / Pudukkottai", "இராமநாதபுரம் / Ramanathapuram", 
    "இராணிப்பேட்டை / Ranipet", "சேலம் / Salem", "சிவகங்கை / Sivaganga", 
    "தென்காசி / Tenkasi", "தஞ்சாவூர் / Thanjavur", "தேனி / Theni", 
    "தூத்துக்குடி / Thoothukudi", "திருச்சிராப்பள்ளி / Tiruchirappalli", "திருநெல்வேலி / Tirunelveli", 
    "திருப்பத்தூர் / Tirupathur", "திருப்பூர் / Tiruppur", "திருவள்ளூர் / Tiruvallur", 
    "திருவண்ணாமலை / Tiruvannamalai", "திருவாரூர் / Tiruvarur", "வேலூர் / Vellore", 
    "விழுப்புரம் / Viluppuram", "விருதுநகர் / Virudhunagar"
];

// Initialize on DOM load
window.addEventListener('DOMContentLoaded', async () => {
    // 1. Fetch API configuration from Admin Local Server (only if not on GitHub Pages)
    if (!window.location.hostname.includes('github.io')) {
        try {
            const configRes = await fetch('/config');
            const configData = await configRes.json();
            if (configData.portalApiUrl) {
                portalApiUrl = configData.portalApiUrl;
                console.log("Configured Portal API backend:", portalApiUrl);
            }
        } catch (err) {
            console.error("Could not fetch API configuration, using default:", portalApiUrl);
        }
    } else {
        console.log("GitHub Pages detected, using production backend:", portalApiUrl);
    }

    // 2. Populate districts filter dropdown
    tamilNaduDistricts.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d;
        opt.textContent = d;
        filterDistrict.appendChild(opt);
    });

    // 3. Bind download DOCX button click handler
    modalDownloadDocx.addEventListener('click', () => {
        if (activeGrievanceId && adminToken) {
            if (adminToken === 'TVKitwing2026-DEMO-TOKEN') {
                showToast("Demo Mode: Word file generation requires Render backend deployment.", "info");
                return;
            }
            window.open(`${portalApiUrl}/api/admin/download/docx/${activeGrievanceId}?token=${adminToken}`, '_blank');
        }
    });

    // 4. Check active session token in localStorage
    const savedToken = localStorage.getItem('tvk_admin_token');
    if (savedToken) {
        adminToken = savedToken;
        showDashboard();
    } else {
        showLogin();
    }
});

/**
 * Switch visibility to Login Panel
 */
function showLogin() {
    loginOverlay.classList.remove('hidden');
    adminDashboard.classList.add('hidden');
}

/**
 * Switch visibility to Dashboard Grid
 */
function showDashboard() {
    loginOverlay.classList.add('hidden');
    adminDashboard.classList.remove('hidden');
    fetchComplaints();
}

// Auth State Toggle
let authMode = 'password';
let otpRequested = false;

/**
 * Toggle Authentication Mode between Direct Password and Email OTP
 */
function toggleAuthMode(event) {
    if (event) event.preventDefault();
    
    const passwordGroup = document.getElementById('passwordGroup');
    const otpGroup = document.getElementById('otpGroup');
    const authModeToggle = document.getElementById('authModeToggle');
    const authSubmitBtn = document.getElementById('authSubmitBtn');
    const loginInstructions = document.getElementById('loginInstructions');
    const adminUsername = document.getElementById('adminUsername');
    
    document.getElementById('adminPassword').value = '';
    document.getElementById('adminOtp').value = '';
    
    if (authMode === 'password') {
        authMode = 'otp';
        otpRequested = false;
        passwordGroup.classList.add('hidden');
        otpGroup.classList.add('hidden');
        adminUsername.removeAttribute('disabled');
        
        loginInstructions.textContent = 'Request a 6-digit OTP passcode sent to your administrator email to log in.';
        authSubmitBtn.innerHTML = 'OTP பெற / Request OTP <i class="fas fa-paper-plane"></i>';
        authModeToggle.textContent = 'கடவுச்சொல் மூலம் உள்நுழைய / Login with Password';
    } else {
        authMode = 'password';
        otpRequested = false;
        passwordGroup.classList.remove('hidden');
        otpGroup.classList.add('hidden');
        adminUsername.removeAttribute('disabled');
        
        loginInstructions.textContent = 'Enter your username and password to access the grievance database.';
        authSubmitBtn.innerHTML = 'உள்நுழைய / Login <i class="fas fa-sign-in-alt"></i>';
        authModeToggle.textContent = 'OTP மூலம் உள்நுழைய / Login with OTP';
    }
}

/**
 * Handle Admin Authentication submissions
 */
async function handleAuthSubmit(event) {
    event.preventDefault();
    const email = document.getElementById('adminUsername').value;
    
    if (authMode === 'password') {
        const password = document.getElementById('adminPassword').value;
        if (!password) {
            showToast("கடவுச்சொல்லை உள்ளிடவும் / Please enter password.", "error");
            return;
        }
        
        try {
            const response = await fetch(`${portalApiUrl}/api/admin/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: email, password })
            });
            const data = await response.json();
            
            if (response.ok && data.success) {
                adminToken = data.token;
                localStorage.setItem('tvk_admin_token', adminToken);
                showDashboard();
                showToast("நிர்வாக மையம் திறக்கப்பட்டது! / Access Granted!", "success");
                document.getElementById('loginForm').reset();
            } else {
                throw new Error(data.error || "உள்நுழைய முடியவில்லை / Authentication failed.");
            }
        } catch (error) {
            // Fallback for offline demo mode
            if (password === 'TVKitwing2026' && email === '26tvkitwing@gmail.com') {
                adminToken = 'TVKitwing2026-DEMO-TOKEN';
                localStorage.setItem('tvk_admin_token', adminToken);
                showDashboard();
                showToast("Demo Mode: Access Granted with offline password!", "warning");
                document.getElementById('loginForm').reset();
            } else {
                console.error("Auth Error:", error);
                showToast("Demo Mode: Incorrect credentials. Use '26tvkitwing@gmail.com' and 'TVKitwing2026'.", "error");
            }
        }
    } else if (authMode === 'otp') {
        if (!otpRequested) {
            // Request OTP Code
            try {
                showToast("OTP அனுப்பப்படுகிறது... / Sending OTP...", "info");
                const response = await fetch(`${portalApiUrl}/api/admin/request-otp`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });
                const data = await response.json();
                
                if (response.ok && data.success) {
                    otpRequested = true;
                    document.getElementById('otpGroup').classList.remove('hidden');
                    document.getElementById('adminUsername').setAttribute('disabled', 'true');
                    document.getElementById('authSubmitBtn').innerHTML = 'சரிபார்க்க / Verify & Login <i class="fas fa-check-circle"></i>';
                    
                    if (data.bypass) {
                        showToast("உள்ளூர் சோதனை: OTP கன்சோலில் அச்சிடப்பட்டது! / Testing: Check terminal log!", "warning");
                    } else {
                        showToast("உங்களது மின்னஞ்சலுக்கு OTP அனுப்பப்பட்டது / OTP sent to your email.", "success");
                    }
                } else {
                    throw new Error(data.error || "OTP அனுப்ப முடியவில்லை / Failed to send OTP.");
                }
            } catch (error) {
                // Mock send OTP in Demo Mode
                otpRequested = true;
                document.getElementById('otpGroup').classList.remove('hidden');
                document.getElementById('adminUsername').setAttribute('disabled', 'true');
                document.getElementById('authSubmitBtn').innerHTML = 'சரிபார்க்க / Verify & Login <i class="fas fa-check-circle"></i>';
                showToast("Demo Mode: OTP sent! Use passcode '123456' to login.", "warning");
            }
        } else {
            // Verify OTP Code
            const otp = document.getElementById('adminOtp').value;
            if (!otp || otp.length !== 6) {
                showToast("6-இலக்க OTP ஐ உள்ளிடவும் / Please enter 6-digit OTP.", "error");
                return;
            }
            
            try {
                const response = await fetch(`${portalApiUrl}/api/admin/login-otp`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, otp })
                });
                const data = await response.json();
                
                if (response.ok && data.success) {
                    adminToken = data.token;
                    localStorage.setItem('tvk_admin_token', adminToken);
                    
                    otpRequested = false;
                    document.getElementById('otpGroup').classList.add('hidden');
                    document.getElementById('adminUsername').removeAttribute('disabled');
                    document.getElementById('loginForm').reset();
                    toggleAuthMode(); // restore defaults
                    
                    showDashboard();
                    showToast("OTP சரிபார்க்கப்பட்டது! / Authentication Successful!", "success");
                } else {
                    throw new Error(data.error || "தவறான OTP / Invalid OTP passcode.");
                }
            } catch (error) {
                // Fallback OTP verify for Demo Mode
                if (otp === '123456') {
                    adminToken = 'TVKitwing2026-DEMO-TOKEN';
                    localStorage.setItem('tvk_admin_token', adminToken);
                    
                    otpRequested = false;
                    document.getElementById('otpGroup').classList.add('hidden');
                    document.getElementById('adminUsername').removeAttribute('disabled');
                    document.getElementById('loginForm').reset();
                    toggleAuthMode();
                    
                    showDashboard();
                    showToast("Demo Mode: OTP Verified successfully offline!", "success");
                } else {
                    console.error("OTP Verify Error:", error);
                    showToast("Demo Mode: Invalid passcode. Use '123456' for local test.", "error");
                }
            }
        }
    }
}

/**
 * Sign Out handler
 */
function handleLogout() {
    adminToken = '';
    localStorage.removeItem('tvk_admin_token');
    showLogin();
    showToast("வெளியேற்றப்பட்டது / Logged out successfully.", "info");
}

/**
 * Fetch complaints database from main API server
 */
async function fetchComplaints() {
    try {
        const response = await fetch(`${portalApiUrl}/api/admin/complaints`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (response.status === 401 || response.status === 403) {
            handleLogout();
            return;
        }

        const data = await response.json();
        if (response.ok && data.success) {
            allComplaints = data.complaints;
            applyFilters();
        } else {
            throw new Error(data.error || "Failed to load database.");
        }
    } catch (error) {
        console.warn("Backend offline, loading demo complaints from localStorage.");
        allComplaints = JSON.parse(localStorage.getItem('tvk_demo_complaints') || '[]');
        // Map date/id properties if needed
        allComplaints = allComplaints.map(c => ({
            id: c.id || c.trackingId,
            date: c.date || new Date(c.createdAt).toLocaleDateString(),
            ...c
        }));
        applyFilters();
        showToast("Demo Mode: Showing complaints stored locally in this browser.", "info");
    }
}

/**
 * Apply filters & search keywords locally
 */
function applyFilters() {
    const searchVal = document.getElementById('filterSearch').value.toLowerCase().trim();
    const districtVal = filterDistrict.value;
    const statusVal = document.getElementById('filterStatus').value;

    filteredComplaints = allComplaints.filter(c => {
        const matchSearch = c.id.toLowerCase().includes(searchVal) || c.name.toLowerCase().includes(searchVal);
        const matchDistrict = districtVal === "" || c.district === districtVal;
        const matchStatus = statusVal === "" || c.status === statusVal;
        return matchSearch && matchDistrict && matchStatus;
    });

    renderTable();
    updateMetrics();
}

/**
 * Refresh analytical metrics display
 */
function updateMetrics() {
    const total = allComplaints.length;
    const pending = allComplaints.filter(c => c.status === 'Pending').length;
    const progress = allComplaints.filter(c => c.status === 'In Progress').length;
    const resolved = allComplaints.filter(c => c.status === 'Resolved').length;

    document.getElementById('countTotal').textContent = total;
    document.getElementById('countPending').textContent = pending;
    document.getElementById('countProgress').textContent = progress;
    document.getElementById('countResolved').textContent = resolved;
}

/**
 * Render complaints rows in DOM table grid
 */
function renderTable() {
    complaintsTableBody.innerHTML = '';

    if (filteredComplaints.length === 0) {
        complaintsTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color: var(--text-muted);">மனுக்கள் ஏதும் காணப்படவில்லை / No records found.</td></tr>`;
        return;
    }

    filteredComplaints.forEach(c => {
        const tr = document.createElement('tr');
        
        let badgeClass = 'pending';
        let badgeText = 'Pending';
        if (c.status === 'In Progress') { badgeClass = 'in-progress'; badgeText = 'In Progress'; }
        if (c.status === 'Resolved') { badgeClass = 'resolved'; badgeText = 'Resolved'; }

        // Compile details excerpt
        const detailsExcerpt = c.subject ? `<strong>${c.subject}</strong>` : c.complaintText.substring(0, 40) + '...';

        tr.innerHTML = `
            <td>${c.date}</td>
            <td style="font-family: monospace; font-weight:700; color: var(--accent);">${c.id}</td>
            <td><strong>${c.name}</strong><br><small style="color:var(--text-muted)">${c.contact}</small></td>
            <td>${c.district.split('/')[0].trim()}</td>
            <td style="max-width:200px; font-size:12px; line-height:1.3;">${c.department.split('/')[0].trim()}</td>
            <td><span class="status-badge ${badgeClass}">${badgeText}</span></td>
            <td>
                <button class="btn-secondary" style="padding: 5px 10px; font-size:12px;" onclick="openDetails('${c.id}')">
                    <i class="fas fa-eye"></i> View
                </button>
            </td>
        `;
        complaintsTableBody.appendChild(tr);
    });
}

/**
 * Download entire Excel workbook sheets from backend API
 */
function downloadExcel() {
    if (!adminToken) return;
    if (adminToken === 'TVKitwing2026-DEMO-TOKEN') {
        showToast("Demo Mode: Excel export requires Render backend deployment.", "info");
        return;
    }
    window.open(`${portalApiUrl}/api/admin/download/excel?token=${adminToken}`, '_blank');
}

/**
 * Open grievance details card modal
 */
function openDetails(id) {
    const complaint = allComplaints.find(c => c.id === id);
    if (!complaint) return;

    activeGrievanceId = id;
    
    // Fill status selector
    modalUpdateStatus.value = complaint.status;

    modalContent.innerHTML = `
        <div class="modal-grid">
            <div class="info-block">
                <label>மனு எண் / Tracking ID</label>
                <p style="font-family: monospace; font-weight:700; color:var(--accent); font-size:16px;">${complaint.id}</p>
            </div>
            <div class="info-block">
                <label>தேதி / Submission Date</label>
                <p>${complaint.date}</p>
            </div>
            <div class="info-block">
                <label>மனுதாரர் பெயர் / Complainant Name</label>
                <p><strong>${complaint.name}</strong></p>
            </div>
            <div class="info-block">
                <label>தொடர்பு எண் / Mobile Number</label>
                <p>${complaint.contact}</p>
            </div>
            <div class="info-block">
                <label>மின்னஞ்சல் / Email</label>
                <p>${complaint.email || 'N/A'}</p>
            </div>
            <div class="info-block">
                <label>மாவட்டம் / District</label>
                <p>${complaint.district}</p>
            </div>
            <div class="info-block full-width">
                <label>முகவரி / Address</label>
                <p>${complaint.address}</p>
            </div>
            <div class="info-block full-width">
                <label>தொடர்புடைய துறை / Target Department</label>
                <p><strong>${complaint.department}</strong></p>
            </div>
            <div class="info-block full-width">
                <label>புகார் தலைப்பு / Subject</label>
                <p><strong>${complaint.subject || 'N/A'}</strong></p>
            </div>
            <div class="info-block full-width">
                <label>புகார் விவரம் / Grievance Text</label>
                <p style="background-color: var(--bg-app); padding: 15px; border-radius: 8px; border: 1px solid var(--border); line-height: 1.6; white-space: pre-wrap;">${complaint.complaintText}</p>
            </div>
        </div>
    `;

    detailModal.classList.remove('hidden');
}

/**
 * Close modal
 */
function closeModal() {
    detailModal.classList.add('hidden');
    activeGrievanceId = null;
}

/**
 * Trigger update status request to API server (updates Excel and sends SMS alerts)
 */
async function updateStatus(newStatus) {
    if (!activeGrievanceId || !adminToken) return;

    try {
        const response = await fetch(`${portalApiUrl}/api/admin/complaints/${activeGrievanceId}/status`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({ status: newStatus })
        });

        const data = await response.json();
        if (response.ok && data.success) {
            showToast(`நிலை மாற்றப்பட்டது! / Status updated to ${newStatus}.`, "success");
            
            // Local sync
            const index = allComplaints.findIndex(c => c.id === activeGrievanceId);
            if (index !== -1) {
                allComplaints[index].status = newStatus;
                applyFilters();
            }
        } else {
            throw new Error(data.error || "Failed to update status.");
        }
    } catch (error) {
        // Fallback for offline demo mode
        const index = allComplaints.findIndex(c => c.id === activeGrievanceId);
        if (index !== -1) {
            allComplaints[index].status = newStatus;
            
            // Sync back to localstorage tvk_demo_complaints
            const localComplaints = JSON.parse(localStorage.getItem('tvk_demo_complaints') || '[]');
            const localIndex = localComplaints.findIndex(c => (c.id === activeGrievanceId || c.trackingId === activeGrievanceId));
            if (localIndex !== -1) {
                localComplaints[localIndex].status = newStatus;
                localStorage.setItem('tvk_demo_complaints', JSON.stringify(localComplaints));
            }
            
            applyFilters();
            showToast(`Demo Mode: Status updated locally to ${newStatus}.`, "warning");
        } else {
            showToast("Demo Mode: Failed to update status.", "error");
        }
    }
}

/**
 * Utility toast notification helper
 */
function showToast(message, type = 'success') {
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}
