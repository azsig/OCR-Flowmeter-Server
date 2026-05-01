require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY;
const UPLOAD_DIR = path.join(__dirname, 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// API Key Validation Middleware
app.use((req, res, next) => {
  if (!API_KEY) {
    console.warn(`[${new Date().toISOString()}] Warning: API_KEY is not set. Server is unprotected.`);
    return next();
  }

  const clientApiKey = req.headers['x-api-key'];
  if (clientApiKey === API_KEY) {
    return next();
  }

  console.warn(`[${new Date().toISOString()}] Unauthorized access attempt from ${req.ip}`);
  res.status(401).json({ success: false, message: 'Unauthorized: Invalid or missing API Key' });
});

// Middleware to handle raw binary uploads from ESP32-CAM
app.use('/upload', (req, res, next) => {
  if (req.headers['content-type'] === 'image/jpeg') {
    let data = [];
    req.on('data', chunk => data.push(chunk));
    req.on('end', () => {
      req.rawBody = Buffer.concat(data);
      next();
    });
  } else {
    next();
  }
});

// Configure multer disk storage
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const timestamp = Date.now();
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `espcam_${timestamp}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  fileFilter: (_req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|bmp/;
    const mimeOk = allowedTypes.test(file.mimetype);
    const extOk = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    if (mimeOk && extOk) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (jpeg, jpg, png, bmp) are allowed'));
    }
  },
});

// POST /upload — receive an image from ESPCam
app.post('/upload', upload.single('image'), (req, res) => {
  // Handle raw body (from HTTPClient raw POST)
  if (req.rawBody) {
    const filename = `espcam_${Date.now()}.jpg`;
    const filePath = path.join(UPLOAD_DIR, filename);
    fs.writeFileSync(filePath, req.rawBody);
    console.log(`[${new Date().toISOString()}] Image saved (raw): ${filename}`);
    return res.status(200).json({ success: true, filename });
  }

  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image file received' });
  }

  console.log(`[${new Date().toISOString()}] Image saved: ${req.file.filename}`);
  return res.status(200).json({
    success: true,
    message: 'Image saved successfully',
    filename: req.file.filename,
    size: req.file.size,
  });
});

// GET /latest — download the most recently uploaded image
app.get('/latest', (req, res) => {
  fs.readdir(UPLOAD_DIR, (err, files) => {
    if (err) {
      return res.status(500).json({ success: false, message: 'Could not list files' });
    }

    // Filter for image files and sort by modification time (descending)
    const images = files
      .filter(file => /\.(jpg|jpeg|png|bmp)$/i.test(file))
      .map(file => ({
        name: file,
        time: fs.statSync(path.join(UPLOAD_DIR, file)).mtime.getTime(),
      }))
      .sort((a, b) => b.time - a.time);

    if (images.length === 0) {
      return res.status(404).json({ success: false, message: 'No images found' });
    }

    const latestImage = images[0].name;
    const filePath = path.join(UPLOAD_DIR, latestImage);
    res.download(filePath, latestImage);
  });
});

// GET / — simple health check
app.get('/', (_req, res) => {
  const files = fs.readdirSync(UPLOAD_DIR);
  const imageCount = files.filter(file => /\.(jpg|jpeg|png|bmp)$/i.test(file)).length;
  res.json({ 
    status: 'ok', 
    message: 'OCR Flowmeter Server is running',
    stats: {
      total_images: imageCount
    }
  });
});

// Error handler for multer and other errors
app.use((err, _req, res, _next) => {
  console.error(`[${new Date().toISOString()}] Error:`, err.message);
  res.status(400).json({ success: false, message: err.message });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`OCR Flowmeter Server running on port ${PORT}`);
  console.log(`Images will be saved to: ${UPLOAD_DIR}`);
});

module.exports = app;
