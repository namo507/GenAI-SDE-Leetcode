/** Small exact formulas the storyboards compute their pictures from. */
import { range } from "./kit";

export const choose = (n: number, k: number) => range(1, k).reduce((p, i) => (p * (n - k + i)) / i, 1);
export const binom = (n: number, p: number, k: number) => choose(n, k) * p ** k * (1 - p) ** (n - k);
export const poisson = (rate: number, k: number) => (Math.exp(-rate) * rate ** k) / range(1, k).reduce((f, i) => f * i, 1);
/** Standard normal CDF (Abramowitz and Stegun 7.1.26, error below 1.5e-7). */
export function phi(z: number): number {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp((-z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}
export const logistic = (x: number) => 1 / (1 + Math.exp(-x));
export const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Park-Miller uniform generator, the one the lesson fixtures seed with 42. */
export function lehmer(seed: number): () => number {
  let state = seed;
  return () => {
    state = (16807 * state) % 2147483647;
    return state / 2147483647;
  };
}
/** One standard normal draw from two uniforms (Box-Muller, cosine branch). */
export function boxMuller(uniform: () => number): number {
  const u1 = uniform();
  const u2 = uniform();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}
/** Gaussian elimination with partial pivoting, row for row like the fixtures. */
export function solveLinear(a: readonly (readonly number[])[], b: readonly number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[piv]![col]!)) piv = r;
    [m[col], m[piv]] = [m[piv]!, m[col]!];
    for (let r = col + 1; r < n; r++) {
      const f = m[r]![col]! / m[col]![col]!;
      for (let c = col; c <= n; c++) m[r]![c]! -= f * m[col]![c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r]![n]!;
    for (let c = r + 1; c < n; c++) s -= m[r]![c]! * x[c]!;
    x[r] = s / m[r]![r]!;
  }
  return x;
}
/** Least-squares polynomial with an optional ridge penalty on every coefficient but the intercept. */
export function polyFit(xs: readonly number[], ys: readonly number[], degree: number, lam = 0): number[] {
  const p = degree + 1;
  const a = range(0, p - 1).map(() => new Array<number>(p).fill(0));
  const b = new Array<number>(p).fill(0);
  xs.forEach((x, k) => {
    const pw = range(0, p - 1).map((j) => x ** j);
    for (let i = 0; i < p; i++) {
      b[i]! += pw[i]! * ys[k]!;
      for (let j = 0; j < p; j++) a[i]![j]! += pw[i]! * pw[j]!;
    }
  });
  for (let i = 1; i < p; i++) a[i]![i]! += lam;
  return solveLinear(a, b);
}
export const polyEval = (coef: readonly number[], x: number) => coef.reduce((s, c, j) => s + c * x ** j, 0);
export const polyMse = (coef: readonly number[], xs: readonly number[], ys: readonly number[]) => mean(xs.map((x, i) => (polyEval(coef, x) - ys[i]!) ** 2));
