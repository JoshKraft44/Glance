const { randomUUID } = require('crypto');

const S3_BUCKET = process.env.S3_BUCKET;
const S3_REGION = process.env.S3_REGION;

// Builds the permanent public URL for a given S3 key
function buildFileUrl(key) {
  return `https://${S3_BUCKET}.s3.${S3_REGION}.amazonaws.com/${key}`;
}

// Generates a unique S3 object key for a resume upload
function buildS3Key(filename) {
  const ext = filename.split('.').pop();
  return `resumes/${randomUUID()}.${ext}`;
}

// TODO: replace this stub with the real AWS presigned URL generator.
// Install: @aws-sdk/client-s3 and @aws-sdk/s3-request-presigner
// Then replace the function body with:
//
//   const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
//   const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
//
//   const s3 = new S3Client({ region: S3_REGION });
//   const command = new PutObjectCommand({
//     Bucket: S3_BUCKET,
//     Key: key,
//     ContentType: contentType,
//   });
//   const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
//   return { uploadUrl, fileUrl: buildFileUrl(key) };
async function getPresignedUploadUrl(filename, contentType) {
  if (!S3_BUCKET || !S3_REGION) {
    throw new Error('S3_BUCKET and S3_REGION must be set in environment');
  }

  const key = buildS3Key(filename);

  // STUB — replace with real AWS call (see comment above)
  const uploadUrl = `https://${S3_BUCKET}.s3.${S3_REGION}.amazonaws.com/${key}?stub=true`;
  const fileUrl = buildFileUrl(key);

  return { uploadUrl, fileUrl };
}

// TODO: replace this stub with the real AWS S3 delete call.
// Install: @aws-sdk/client-s3
// Then replace the function body with:
//
//   const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');
//
//   const s3 = new S3Client({ region: S3_REGION });
//   const key = new URL(fileUrl).pathname.slice(1); // strip leading slash
//   await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }));
async function deleteS3Object(fileUrl) {
  if (!S3_BUCKET || !S3_REGION) {
    throw new Error('S3_BUCKET and S3_REGION must be set in environment');
  }

  // STUB — replace with real AWS call (see comment above)
  console.log(`[S3 stub] Would delete object at: ${fileUrl}`);
}

module.exports = {
  getPresignedUploadUrl,
  deleteS3Object
};
