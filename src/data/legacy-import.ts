import { emptyDocument, parseDocument, type UserDocument } from './document';
import { isDeviceOnlyKey, isProgressKey, isResultKey } from './keys';

/** Alleen lezen: v2 verandert nooit iets aan de browseropslag van de oude app. */
export type ReadableStorage = Pick<Storage, 'length' | 'key' | 'getItem'>;

function* entries(storage: ReadableStorage): Generator<[string, string]> {
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    const value = key === null ? null : storage.getItem(key);
    if (key !== null && value !== null) yield [key, value];
  }
}

/** Gegevens in deze browser zijn alleen bruikbaar als ze van de ingelogde gebruiker zijn. */
const belongsTo = (storage: ReadableStorage, userId: string) => storage.getItem('rts40.activeUser') === userId;

/** Alles wat de oude app in deze browser heeft bewaard. Gebruikt als er in de cloud nog niets staat. */
export function importLegacyDocument(storage: ReadableStorage, userId: string): UserDocument | null {
  if (!belongsTo(storage, userId)) return null;
  let doc = emptyDocument();
  try {
    doc = parseDocument(JSON.parse(storage.getItem('rts40.appState.v1') ?? 'null'));
  } catch { /* Geen of onleesbare oude gegevens. */ }
  const results = { ...doc.results }, preferences = { ...doc.preferences };
  for (const [key, value] of entries(storage)) {
    // Losse sleutels zijn in de oude app nieuwer dan de kopie in appState.
    if (isResultKey(key)) results[key] = value;
    else if (isProgressKey(key) || (key.startsWith('rtyg.') && key in preferences)) preferences[key] = value;
  }
  const imported = { ...doc, results, preferences };
  return imported.profile ? imported : null;
}

/** Vult het document aan met gegevens die de oude app nooit naar de cloud stuurde, zoals krachtregistraties. */
export function addDeviceOnlyData(doc: UserDocument, storage: ReadableStorage, userId: string): UserDocument {
  if (!belongsTo(storage, userId)) return doc;
  const missing = [...entries(storage)].filter(([key]) => isDeviceOnlyKey(key) && !(key in doc.preferences));
  return missing.length ? { ...doc, preferences: { ...doc.preferences, ...Object.fromEntries(missing) } } : doc;
}
