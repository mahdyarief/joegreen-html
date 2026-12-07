// Source: app-source/backend-feat-166/src/constants/AppConstants.ts, QR_BUNDLE thickness targets.
const bundleRanges = {
  75: [5, 8],
  90: [4, 6],
  100: [4, 6],
  125: [2, 5],
  150: [2, 4],
  200: [2, 3],
};

export function bundleRange(thicknessMm) {
  const [minPcsPerBundle, maxPcsPerBundle] = bundleRanges[thicknessMm] ?? [null, null];
  return { minPcsPerBundle, maxPcsPerBundle };
}
