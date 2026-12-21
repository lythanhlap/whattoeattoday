export const MAX_PANTRY_IMAGE_BYTES = 750 * 1024;
const MAX_IMAGE_SIDE = 1600;
const START_OF_SCAN = 0xda;
const END_OF_IMAGE = 0xd9;

export class PantryImageError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function invalidImage() {
  return new PantryImageError(422, 'PANTRY_IMAGE_INVALID', 'Invalid JPEG image');
}

// Check the JPEG container without decoding pixels. Drop APP/COM segments
// before forwarding, including metadata supplied by direct API callers.
export function validatePantryImage(image) {
  if (!Buffer.isBuffer(image) || image.length < 4 || image.readUInt16BE(0) !== 0xffd8) {
    throw invalidImage();
  }
  if (image.length > MAX_PANTRY_IMAGE_BYTES) {
    throw new PantryImageError(413, 'PANTRY_IMAGE_TOO_LARGE', 'Image exceeds the upload limit');
  }

  const parts = [image.subarray(0, 2)];
  let offset = 2;
  let hasFrame = false;
  let hasScan = false;
  let hasQuantization = false;
  let hasHuffman = false;
  while (offset < image.length) {
    const start = offset;
    if (image[offset++] !== 0xff) throw invalidImage();
    while (image[offset] === 0xff) offset += 1;
    const marker = image[offset++];
    if (marker === END_OF_IMAGE) {
      if (!hasScan || offset !== image.length) throw invalidImage();
      parts.push(image.subarray(start, offset));
      return Buffer.concat(parts);
    }
    if (offset + 2 > image.length) throw invalidImage();
    const length = image.readUInt16BE(offset);
    const end = offset + length;
    if (length < 2 || end > image.length) throw invalidImage();

    if (marker === 0xc0 || marker === 0xc2) {
      if (hasFrame || length < 8 || image[offset + 2] !== 8) throw invalidImage();
      const height = image.readUInt16BE(offset + 3);
      const width = image.readUInt16BE(offset + 5);
      const components = image[offset + 7];
      if (!height || !width || height > MAX_IMAGE_SIDE || width > MAX_IMAGE_SIDE
        || ![1, 3].includes(components) || length !== 8 + components * 3) throw invalidImage();
      hasFrame = true;
    } else if (marker === START_OF_SCAN) {
      if (!hasFrame || !hasQuantization || !hasHuffman || length < 8
        || length !== 6 + image[offset + 2] * 2) throw invalidImage();
      hasScan = true;
    } else if (marker === 0xdb) {
      hasQuantization = true;
    } else if (marker === 0xc4) {
      hasHuffman = true;
    } else if (marker === 0xdd) {
      if (length !== 4) throw invalidImage();
    } else if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
      offset = end;
      continue;
    } else {
      throw invalidImage();
    }

    offset = end;
    if (marker === START_OF_SCAN) {
      while (offset < image.length) {
        if (image[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const next = image[offset + 1];
        if (next !== 0 && !(next >= 0xd0 && next <= 0xd7)) break;
        offset += 2;
      }
      if (offset === end) throw invalidImage();
    }
    parts.push(image.subarray(start, offset));
  }
  throw invalidImage();
}
