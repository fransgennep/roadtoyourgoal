import { isObject, parseDocument, type UserDocument } from './document';
import type { HeartRateSettings } from './heart-rate-settings';
import type { Library } from './library';

export interface CachedState {
  /** Laatste versie die zeker in de cloud stond. */
  base: UserDocument;
  /** Versie op dit apparaat, mogelijk met wijzigingen die nog verstuurd moeten worden. */
  current: UserDocument;
}

/** Gegevens die alleen gelezen worden zonder verbinding. */
export interface CachedExtras {
  library?: Library;
  heartRate?: HeartRateSettings;
}

const key = (userId: string) => `rtyg.v2.${userId}`;
const extrasKey = (userId: string) => `rtyg.v2.extras.${userId}`;

/** Kopie in de browser, zodat de app ook zonder verbinding werkt en niets verloren gaat bij sluiten. */
export class LocalCache {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, private readonly userId: string) {}

  read(): CachedState | null {
    try {
      const raw = JSON.parse(this.storage.getItem(key(this.userId)) ?? 'null');
      return raw && { base: parseDocument(raw.base), current: parseDocument(raw.current) };
    } catch {
      return null;
    }
  }

  write(state: CachedState) {
    this.storage.setItem(key(this.userId), JSON.stringify(state));
  }

  readExtras(): CachedExtras {
    try {
      const raw = JSON.parse(this.storage.getItem(extrasKey(this.userId)) ?? 'null');
      return isObject(raw) ? (raw as CachedExtras) : {};
    } catch {
      return {};
    }
  }

  writeExtras(extras: CachedExtras) {
    try {
      this.storage.setItem(extrasKey(this.userId), JSON.stringify({ ...this.readExtras(), ...extras }));
    } catch { /* Alleen gemak: zonder deze kopie werkt de app met internet gewoon. */ }
  }

  clear() {
    this.storage.removeItem(key(this.userId));
    this.storage.removeItem(extrasKey(this.userId));
  }
}
