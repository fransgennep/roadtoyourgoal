import { parseDocument, type UserDocument } from './document';

export interface CachedState {
  /** Laatste versie die zeker in de cloud stond. */
  base: UserDocument;
  /** Versie op dit apparaat, mogelijk met wijzigingen die nog verstuurd moeten worden. */
  current: UserDocument;
}

const key = (userId: string) => `rtyg.v2.${userId}`;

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

  clear() {
    this.storage.removeItem(key(this.userId));
  }
}
