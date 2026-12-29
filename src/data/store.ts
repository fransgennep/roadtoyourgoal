import type { LocalCache } from './cache';
import type { Cloud } from './cloud';
import { emptyDocument, type UserDocument } from './document';
import { addDeviceOnlyData, importLegacyDocument, type ReadableStorage } from './legacy-import';
import { mergeDocuments, sameContent } from './merge';

export type SyncStatus = 'saved' | 'saving' | 'offline';

interface Options {
  cloud: Cloud;
  cache: LocalCache;
  userId: string;
  /** Browseropslag van de oude app, voor de eenmalige overname. */
  legacy?: ReadableStorage;
  /** Alleen bekijken: er wordt nooit iets opgeslagen. */
  readOnly?: boolean;
  saveDelayMs?: number;
  /** Zo lang wachten we bij het openen op de cloud als er een kopie op het apparaat staat. */
  openTimeoutMs?: number;
  now?: () => string;
}

export const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> =>
  Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Geen verbinding.')), ms))]);

/**
 * De enige plek die gegevens bewaart. Schermen lezen `document`, wijzigen via `update` en
 * luisteren met `subscribe`. Elke wijziging staat direct in de browser en even later in de cloud.
 */
export class Store {
  document: UserDocument = emptyDocument();
  status: SyncStatus = 'saved';
  private base: UserDocument = emptyDocument();
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private queue: Promise<void> = Promise.resolve();
  private closed = false;

  constructor(private readonly options: Options) {}

  /** Haalt gegevens op. Zonder verbinding werkt de app verder met de kopie in de browser. */
  async open(): Promise<void> {
    const { cloud, cache, legacy, userId, readOnly } = this.options;
    const cached = cache.read();
    let remote;
    try {
      remote = await (cached ? withTimeout(cloud.load(), this.options.openTimeoutMs ?? 5000) : cloud.load());
    } catch (error) {
      if (!cached) throw error;
      this.base = cached.base;
      this.document = cached.current;
      this.setStatus('offline');
      return;
    }
    if (remote) {
      this.base = remote.document;
      this.document = cached ? mergeDocuments(cached.base, cached.current, remote.document) : remote.document;
    } else {
      this.base = emptyDocument();
      this.document = cached?.current ?? (legacy && importLegacyDocument(legacy, userId)) ?? emptyDocument();
    }
    if (legacy && !cached) this.document = addDeviceOnlyData(this.document, legacy, userId);
    this.emit();
    if (!readOnly) {
      this.writeCache();
      if (this.hasChanges()) this.scheduleSave();
    }
  }

  /** Haalt wijzigingen van andere apparaten op, bijvoorbeeld als de app weer in beeld komt. */
  refresh(): Promise<void> {
    const run = this.queue.then(async () => {
      const remote = await this.options.cloud.load();
      if (!remote) return;
      this.document = mergeDocuments(this.base, this.document, remote.document);
      this.base = remote.document;
      this.writeCache();
      if (this.hasChanges()) this.scheduleSave();
      else this.status = 'saved';
      this.emit();
    });
    this.queue = run.catch(() => {});
    return run;
  }

  update(change: (doc: UserDocument) => UserDocument): void {
    if (this.options.readOnly) throw new Error('Deze weergave is alleen om te bekijken.');
    const next = change(this.document);
    if (sameContent(next, this.document)) return;
    this.document = { ...next, updatedAt: this.now() };
    this.writeCache();
    this.scheduleSave();
    this.emit();
  }

  /** Tekent opnieuw als er iets buiten het document is gewijzigd, zoals de hartslag. */
  redraw(): void {
    this.emit();
  }

  /** Stopt voorgoed, bijvoorbeeld na het verwijderen van het account: er wordt niets meer bewaard of verstuurd. */
  close(): void {
    this.closed = true;
    clearTimeout(this.timer);
    this.listeners.clear();
    this.options.cache.clear();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  hasChanges = () => !sameContent(this.document, this.base);

  /** Verstuurt openstaande wijzigingen nu, bijvoorbeeld vóór uitloggen. Gooit een fout als dat niet lukt. */
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    const run = this.queue.then(() => this.save());
    this.queue = run.catch(() => {});
    return run;
  }

  private async save(): Promise<void> {
    // Een leeg profiel mag nooit bestaande gegevens overschrijven.
    if (this.closed || this.options.readOnly || !this.hasChanges() || !this.document.profile) return;
    this.setStatus('saving');
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const sent = this.document;
        const remote = await this.options.cloud.load();
        const merged = remote ? mergeDocuments(this.base, sent, remote.document) : sent;
        const outgoing = { ...merged, updatedAt: this.now() };
        const revision = await this.options.cloud.save(outgoing, remote?.revision ?? null);
        if (revision === null) continue; // Een ander apparaat was net eerder: opnieuw samenvoegen.
        // Wijzigingen die tijdens het versturen zijn gemaakt, blijven staan voor de volgende keer.
        this.document = mergeDocuments(sent, this.document, outgoing);
        this.base = outgoing;
        this.writeCache();
        this.setStatus('saved');
        if (this.hasChanges()) this.scheduleSave();
        return;
      }
      throw new Error('Opslaan lukt niet doordat een ander apparaat tegelijk opslaat.');
    } catch (error) {
      this.setStatus('offline');
      throw error;
    }
  }

  private scheduleSave() {
    if (this.closed) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush().catch(() => {}), this.options.saveDelayMs ?? 800);
  }

  private writeCache() {
    if (!this.closed) this.options.cache.write({ base: this.base, current: this.document });
  }

  private setStatus(status: SyncStatus) {
    this.status = status;
    this.emit();
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }

  private now = () => this.options.now?.() ?? new Date().toISOString();
}
