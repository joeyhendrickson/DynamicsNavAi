const MAX_EDGE_PX = 1600;
const JPEG_QUALITY = 0.82;
const MAX_BYTES = 900_000;

export interface PreparedChatImage {
  name: string;
  mediaType: string;
  dataBase64: string;
  previewUrl: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid image file"));
    img.src = dataUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Failed to encode image"))),
      type,
      quality
    );
  });
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

export async function prepareChatImage(file: File): Promise<PreparedChatImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files are supported (PNG, JPG, WEBP, GIF).");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("Image is too large. Use a file under 12 MB.");
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  let { width, height } = img;
  const scale = Math.min(1, MAX_EDGE_PX / Math.max(width, height));
  width = Math.round(width * scale);
  height = Math.round(height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process image");
  ctx.drawImage(img, 0, 0, width, height);

  let quality = JPEG_QUALITY;
  let blob = await canvasToBlob(canvas, "image/jpeg", quality);
  while (blob.size > MAX_BYTES && quality > 0.45) {
    quality -= 0.08;
    blob = await canvasToBlob(canvas, "image/jpeg", quality);
  }

  const dataBase64 = await blobToBase64(blob);
  const previewUrl = URL.createObjectURL(blob);

  return {
    name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
    mediaType: "image/jpeg",
    dataBase64,
    previewUrl,
  };
}

export function revokePreparedImagePreview(prepared: PreparedChatImage) {
  URL.revokeObjectURL(prepared.previewUrl);
}
