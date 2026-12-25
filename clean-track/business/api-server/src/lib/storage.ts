import crypto from "crypto";
import { v2 as cloudinary } from "cloudinary";

export interface UploadResult {
  url: string;
  thumbnailUrl: string;
}

export interface StorageDriver {
  upload(buffer: Buffer, keyPrefix: string, mimetype: string): Promise<UploadResult>;
  delete(url: string): Promise<void>;
}

const MAX_DIMENSION = 1200;
const THUMB_DIMENSION = 200;
const JPEG_QUALITY = 82;

const PUBLIC_PREFIX = "/uploads/service-images";
const CLOUDINARY_FOLDER = "cleantrack";
const CLOUDINARY_HOST = "res.cloudinary.com";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

class CloudinaryStorageDriver implements StorageDriver {
  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    console.log(
      "[storage] CloudinaryStorageDriver active — cloud:",
      process.env.CLOUDINARY_CLOUD_NAME
    );
  }

  async upload(
    buffer: Buffer,
    keyPrefix: string,
    mimetype: string
  ): Promise<UploadResult> {
    const id = crypto.randomBytes(12).toString("hex");
    const publicId = `${CLOUDINARY_FOLDER}/${keyPrefix}-${id}`;
    const safeMime = ALLOWED_MIME_TYPES.includes(mimetype)
      ? mimetype
      : "image/jpeg";
    const dataUri = `data:${safeMime};base64,${buffer.toString("base64")}`;

    const result = await cloudinary.uploader.upload(dataUri, {
      public_id: publicId,
      resource_type: "image",
      overwrite: false,
      transformation: [
        { angle: "auto" },
        { width: MAX_DIMENSION, height: MAX_DIMENSION, crop: "limit" },
        { quality: JPEG_QUALITY, fetch_format: "jpg" },
      ],
    });

    const thumbnailUrl = cloudinary.url(publicId, {
      width: THUMB_DIMENSION,
      height: THUMB_DIMENSION,
      crop: "fill",
      quality: JPEG_QUALITY,
      format: "jpg",
      secure: true,
      version: result.version,
    });

    return { url: result.secure_url, thumbnailUrl };
  }

  async delete(url: string): Promise<void> {
    const publicId = extractCloudinaryPublicId(url);
    if (!publicId) return;

    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
    } catch (err) {
      console.warn("[storage] Cloudinary delete failed for", publicId, err);
    }
  }
}

function extractCloudinaryPublicId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== CLOUDINARY_HOST) return null;

    const parts = parsed.pathname.split("/");
    const uploadIdx = parts.indexOf("upload");
    if (uploadIdx === -1) return null;

    const meaningful = parts.slice(uploadIdx + 1).filter((segment) => {
      if (!segment) return false;
      if (/^v\d+$/.test(segment)) return false;
      if (/[=,]/.test(segment)) return false;
      return true;
    });

    if (!meaningful.length) return null;

    const last = meaningful[meaningful.length - 1];
    const dotIdx = last.lastIndexOf(".");
    if (dotIdx !== -1) {
      meaningful[meaningful.length - 1] = last.slice(0, dotIdx);
    }

    return meaningful.join("/");
  } catch {
    return null;
  }
}

let driver: StorageDriver | null = null;

export function getStorageDriver(): StorageDriver {
  if (!driver) {
    const missing = [
      "CLOUDINARY_CLOUD_NAME",
      "CLOUDINARY_API_KEY",
      "CLOUDINARY_API_SECRET",
    ].filter((key) => !process.env[key]?.trim());

    if (missing.length > 0) {
      throw new Error(
        `Missing Cloudinary environment variables: ${missing.join(", ")}`
      );
    }

    driver = new CloudinaryStorageDriver();
  }

  return driver;
}

export function getStorageRoot(): string {
  return "/tmp/storage/service-images";
}

export const STORAGE_PUBLIC_PREFIX = PUBLIC_PREFIX;
