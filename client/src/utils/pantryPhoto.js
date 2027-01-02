const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const MAX_JPEG_BYTES = 750 * 1024;
const SOURCE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

export async function preparePantryPhoto(file) {
  if (file.size > MAX_SOURCE_BYTES) throw new Error('PANTRY_PHOTO_SOURCE_SIZE');
  if (file.type && !SOURCE_TYPES.has(file.type)) throw new Error('PANTRY_PHOTO_FORMAT');

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    if (!context || !image.naturalWidth || !image.naturalHeight) throw new Error('PANTRY_PHOTO_FORMAT');
    for (const [maxSide, quality] of [[1600, 0.85], [1600, 0.65], [1200, 0.7], [960, 0.65]]) {
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (jpeg?.type === 'image/jpeg' && jpeg.size > 0 && jpeg.size <= MAX_JPEG_BYTES) return jpeg;
    }
    throw new Error('PANTRY_PHOTO_OUTPUT_SIZE');
  } finally {
    URL.revokeObjectURL(url);
  }
}
