// Kiểm nhanh bản đã triển khai. Chạy: npm run smoke -- <url>
const base = process.argv[2];
if (!base) {
  console.error('Thiếu URL: npm run smoke -- <url>');
  process.exit(1);
}

const checks = [
  ['/', 200, () => true],
  ['/sw.js', 200, (cache) => cache.includes('must-revalidate')],
  ['/assets/khong-ton-tai.js', 404, (cache) => !cache.includes('immutable')],
];
for (const [path, status, cacheOk] of checks) {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(30_000) });
  const cache = response.headers.get('cache-control') ?? '';
  const ok = response.status === status && cacheOk(cache);
  console.log(`${ok ? 'ĐẠT' : 'HỎNG'} ${path}: ${response.status}, Cache-Control: ${cache}`);
  if (!ok) process.exitCode = 1;
}
