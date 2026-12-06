import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import multer from 'multer';
import ImageKit, { toFile } from '@imagekit/nodejs';
import { v2 as cloudinary } from 'cloudinary';
import { httpError } from '../middleware/error.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'application/pdf': '.pdf' };
const ALLOWED_IMAGES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const useCloud = () => process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET;
const useImageKit = () => process.env.IMAGEKIT_PUBLIC_KEY && process.env.IMAGEKIT_PRIVATE_KEY && process.env.IMAGEKIT_URL_ENDPOINT;
const MAX_FILE_SIZE = 1024 * 1024;
let imageKit;

const memoryUpload = (allowedTypes, files = 3) => multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files },
  fileFilter: (req, file, cb) => (
    allowedTypes[file.mimetype]
      ? cb(null, true)
      : cb(httpError(400, allowedTypes === ALLOWED_IMAGES ? 'Only JPG, PNG or WebP images are allowed' : 'Only JPG, PNG, WebP or PDF files are allowed'))
  ),
});

export const upload = memoryUpload(ALLOWED);
export const imageUpload = memoryUpload(ALLOWED_IMAGES);

export async function storeFile(file, folder = '/sahulat/uploads') {
  if (useImageKit()) {
    imageKit ||= new ImageKit({ privateKey: process.env.IMAGEKIT_PRIVATE_KEY });
    const fileName = path.basename(file.originalname).replace(/[^\w.-]/g, '_').slice(0, 100) || 'upload';
    const result = await imageKit.files.upload({
      file: await toFile(file.buffer, fileName),
      fileName,
      folder,
      useUniqueFileName: true,
    });
    return result.url;
  }

  if (useCloud()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({ folder: folder.replace(/^\/+/, ''), resource_type: 'auto' }, (err, r) =>
        err ? reject(err) : resolve(r.secure_url)
      );
      stream.end(file.buffer);
    });
  }
  if (process.env.VERCEL) {
    throw httpError(503, 'Configure ImageKit or Cloudinary before uploading files');
  }
  // Local fallback for development
  const dir = path.join(__dirname, '..', '..', 'uploads');
  await fs.mkdir(dir, { recursive: true });
  const name = crypto.randomBytes(12).toString('hex') + (ALLOWED[file.mimetype] || ALLOWED_IMAGES[file.mimetype]);
  await fs.writeFile(path.join(dir, name), file.buffer);
  return `${process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 5000}`}/uploads/${name}`;
}
