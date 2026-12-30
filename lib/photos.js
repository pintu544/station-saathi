// Only a successful browser decode can produce photo evidence. Keep the File in memory.
class Photo {
  constructor(file) {
    this.file = file
    Object.freeze(this)
  }
}

export function isPhoto(value) {
  return value instanceof Photo
}

export async function decodePhoto(file, other) {
  if (!(file instanceof File) || !file.size || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP image.')
  }
  if (other && file.size === other.file.size) {
    const a = new Uint8Array(await file.arrayBuffer())
    const b = new Uint8Array(await other.file.arrayBuffer())
    if (a.every((byte, i) => byte === b[i])) throw new Error('Choose different before and after photos.')
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return new Photo(file)
  } catch {
    throw new Error('Cannot read this image. Choose another photo.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const visionLimit = 4_000_000
