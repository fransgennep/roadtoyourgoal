/**
 * Het document is alles wat we per gebruiker bewaren: één rij in de tabel `app_state`.
 *
 * De vorm is bewust gelijk aan die van de oude app (schemaVersion 1). Daardoor kunnen v1 en v2
 * tijdens de overgang dezelfde gegevens lezen. Velden die v2 niet kent, blijven onaangeroerd.
 */
export interface UserDocument {
  schemaVersion: 1;
  profile: Record<string, unknown> | null;
  trainingPlan: Record<string, unknown> | null;
  /** Wat de gebruiker heeft gedaan, bijvoorbeeld `act-3-1-0`. */
  results: Record<string, unknown>;
  /** Instellingen en keuzes. */
  preferences: Record<string, unknown>;
  updatedAt: string | null;
}

export const emptyDocument = (): UserDocument => ({
  schemaVersion: 1, profile: null, trainingPlan: null, results: {}, preferences: {}, updatedAt: null,
});

export const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function parseDocument(raw: unknown): UserDocument {
  if (!isObject(raw) || raw.schemaVersion !== 1) throw new Error('Deze gegevens komen uit een onbekende versie van de app.');
  return {
    ...raw,
    schemaVersion: 1,
    profile: isObject(raw.profile) ? raw.profile : null,
    trainingPlan: isObject(raw.trainingPlan) ? raw.trainingPlan : null,
    results: isObject(raw.results) ? raw.results : {},
    preferences: isObject(raw.preferences) ? raw.preferences : {},
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

/** De oude app bewaart waarden soms als JSON-tekst en soms als object. */
export function decode(value: unknown): unknown {
  if (typeof value !== 'string') return value ?? null;
  try { return JSON.parse(value); } catch { return value; }
}

export const readKey = (doc: UserDocument, key: string): unknown =>
  decode(Object.hasOwn(doc.results, key) ? doc.results[key] : doc.preferences[key]);
