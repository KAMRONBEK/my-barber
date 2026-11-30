const startsWith = (buffer: Buffer, bytes: number[], offset = 0): boolean =>
  bytes.every((byte, i) => buffer[offset + i] === byte);

const ascii = (text: string): number[] => [...Buffer.from(text, 'ascii')];

/**
 * Whether the bytes begin like a JPEG, PNG, GIF or WebP file. The declared MIME
 * type comes from the caller and proves nothing about the content.
 */
export function isImageContent(buffer: Buffer): boolean {
  return (
    startsWith(buffer, [0xff, 0xd8, 0xff]) ||
    startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ||
    startsWith(buffer, ascii('GIF87a')) ||
    startsWith(buffer, ascii('GIF89a')) ||
    (startsWith(buffer, ascii('RIFF')) && startsWith(buffer, ascii('WEBP'), 8))
  );
}
