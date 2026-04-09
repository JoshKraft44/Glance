// Local disk storage implementation.
// To swap to AWS S3 later:
//   1. Remove multer and fs/path imports
//   2. Replace `storage` and `upload` with @aws-sdk/client-s3 + @aws-sdk/s3-request-presigner
//   3. Replace `deleteFile` body with DeleteObjectCommand call
//   4. In the route, switch from upload.single() to a presign endpoint

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { randomUUID } = require('crypto');

const UPLOADS_DIR = path.join(__dirname, '../../runtime-uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (_req, _file, cb) => cb(null, `${randomUUID()}.pdf`)
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files are allowed'));
  }
});

async function deleteFile(fileUrl) {
  const filename = path.basename(fileUrl);
  const filepath = path.join(UPLOADS_DIR, filename);
  try {
    await fs.promises.unlink(filepath);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
}

module.exports = { upload, deleteFile };
