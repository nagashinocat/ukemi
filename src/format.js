export function formatMeters(m) {
  if (m >= 10000) return `${Math.round(m / 1000).toLocaleString('ja-JP')}km`;
  return `${Math.max(0, Math.round(m)).toLocaleString('ja-JP')}m`;
}
