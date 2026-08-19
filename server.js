const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const PORTAL_API_URL = process.env.PORTAL_API_URL || 'http://localhost:3000';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Configuration endpoint to pass the backend API URL dynamically to the front-end JS
app.get('/config', (req, res) => {
    res.json({ portalApiUrl: PORTAL_API_URL });
});

// Fallback to index.html for single page routing compatibility
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Makkal Nalan Admin Server is running on port ${PORT}`);
    console.log(`Target Portal API Server: ${PORTAL_API_URL}`);
});
