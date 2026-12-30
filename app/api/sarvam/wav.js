// Walk RIFF chunks, including optional metadata and even-byte padding.
export function validWav(bytes, { warning = false } = {}) {
  if (bytes.length < 46 || bytes.toString('latin1', 0, 4) !== 'RIFF' ||
    bytes.readUInt32LE(4) !== bytes.length - 8 || bytes.toString('latin1', 8, 12) !== 'WAVE') return false
  let frame = 0
  let audio = false
  let bytesPerSecond = 0
  let silence = 0
  let offset = 12
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString('latin1', offset, offset + 4)
    const size = bytes.readUInt32LE(offset + 4)
    offset += 8
    if (offset + size > bytes.length) return false
    if (id === 'fmt ') {
      if (size < 16 || frame || bytes.readUInt16LE(offset) !== 1) return false
      const channels = bytes.readUInt16LE(offset + 2)
      const rate = bytes.readUInt32LE(offset + 4)
      const bits = bytes.readUInt16LE(offset + 14)
      if (![1, 2].includes(channels) || !rate || ![8, 16, 24, 32].includes(bits)) return false
      frame = channels * bits / 8
      bytesPerSecond = rate * frame
      silence = bits === 8 ? 128 : 0
      if (bytes.readUInt16LE(offset + 12) !== frame || bytes.readUInt32LE(offset + 8) !== bytesPerSecond) return false
    }
    if (id === 'data') {
      if (!frame || !size || size % frame) return false
      // Even the shortest approved warning needs more than half a second.
      if (warning && (size < bytesPerSecond / 2 ||
        !bytes.subarray(offset, offset + size).some(byte => byte !== silence))) return false
      audio = true
    }
    offset += size + (size % 2)
  }
  return audio && offset === bytes.length
}
