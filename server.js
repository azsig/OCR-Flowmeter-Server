const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.join(__dirname, 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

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

// GET / — simple health check
app.get('/', (_req, res) => {
  res.json({ status: 'ok', message: 'OCR Flowmeter Server is running' });
});

// Error handler for multer and other errors
app.use((err, _req, res, _next) => {
  console.error(`[${new Date().toISOString()}] Error:`, err.message);
  res.status(400).json({ success: false, message: err.message });
});

app.listen(PORT, () => {
  console.log(`OCR Flowmeter Server running on port ${PORT}`);
  console.log(`Images will be saved to: ${UPLOAD_DIR}`);
});

module.exports = app;
