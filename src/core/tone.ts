const RATE = 22050;

/** Sóng sin tắt dần đều về 0, trả data URI WAV một kênh 8 bit. */
export function tone(freq: number, ms: number): string {
  const n = Math.round((RATE * ms) / 1000);
  const bytes = new Uint8Array(44 + n + (n % 2)); // chunk WAV phải dài chẵn
  const v = new DataView(bytes.buffer);
  const tag = (at: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  tag(0, 'RIFF');
  v.setUint32(4, bytes.length - 8, true);
  tag(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  tag(36, 'data');
  v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) {
    bytes[44 + i] = Math.round(128 + 127 * Math.sin((2 * Math.PI * freq * i) / RATE) * ((n - 1 - i) / n));
  }
  return `data:audio/wav;base64,${btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))}`;
}
