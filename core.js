// One deterministic stream per puzzle or subproblem. Never rely on native sort randomness.
export function rng(seed) {
  let x = 2166136261
  for (const c of String(seed)) x = Math.imul(x ^ c.charCodeAt(0), 16777619)
  function rand() {
    x = (x + 0x6d2b79f5) | 0
    let t = Math.imul(x ^ x >>> 15, 1 | x)
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  rand.int = n => Math.floor(rand() * n)
  rand.pick = a => a[rand.int(a.length)]
  rand.shuffle = arr => {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand.int(i + 1)
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  return rand
}
