import { decode, isObject, type UserDocument } from './document';

const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isObject(a) || !isObject(b)) return false;
  const names = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...names].every((k) => same(a[k], b[k]));
};

/** Vergelijkt inhoud; "true" en true gelden als gelijk, net als objecten en hun JSON-tekst. */
const equal = (a: unknown, b: unknown) => same(decode(a), decode(b));

function mergeValue(base: unknown, local: unknown, remote: unknown): unknown {
  if (equal(local, base)) return remote;
  if (equal(remote, base)) return local;
  const l = decode(local), r = decode(remote);
  if (isObject(l) && isObject(r)) {
    const b = decode(base);
    const merged = mergeRecords(isObject(b) ? b : {}, l, r);
    return typeof local === 'string' ? JSON.stringify(merged) : merged;
  }
  // Echt tegenstrijdig: de wijziging op dit apparaat is het meest recent bedoeld.
  return local;
}

function mergeRecords(base: Record<string, unknown>, local: Record<string, unknown>, remote: Record<string, unknown>) {
  const result: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    const value = mergeValue(base[key], local[key], remote[key]);
    if (value !== undefined) result[key] = value;
  }
  return result;
}

/**
 * Voegt wijzigingen van twee apparaten samen. `base` is de laatste versie die beide kenden.
 * Zo raakt een training die je op je telefoon afvinkt niet kwijt door een wijziging op je laptop.
 */
export function mergeDocuments(base: UserDocument, local: UserDocument, remote: UserDocument): UserDocument {
  const whole = <T>(b: T, l: T, r: T) => (equal(l, b) ? r : l);
  return {
    ...remote,
    // Profiel en schema horen als geheel bij elkaar en worden niet per veld gemengd.
    profile: whole(base.profile, local.profile, remote.profile),
    trainingPlan: whole(base.trainingPlan, local.trainingPlan, remote.trainingPlan),
    results: mergeRecords(base.results, local.results, remote.results),
    preferences: mergeRecords(base.preferences, local.preferences, remote.preferences),
    updatedAt: [local.updatedAt, remote.updatedAt].filter((x) => x !== null).sort().at(-1) ?? null,
  };
}

export const sameContent = (a: UserDocument, b: UserDocument) => same({ ...a, updatedAt: null }, { ...b, updatedAt: null });
