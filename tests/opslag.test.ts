import { describe, expect, it } from 'vitest';
import { finishTraining, generatePlan, saveProfile, skipTraining } from '../src/data/actions';
import { LocalCache } from '../src/data/cache';
import type { Cloud } from '../src/data/cloud';
import { emptyDocument, parseDocument, type UserDocument } from '../src/data/document';
import { mergeDocuments } from '../src/data/merge';
import { getTally, isCompleted, isSkipped } from '../src/data/read';
import { Store } from '../src/data/store';
import { readProfile } from '../src/domain/profile';
import { storedUser } from '../src/app/session-start';
import legacy from './fixtures/legacy-results.json';

const USER = 'gebruiker-1', NOW = '2026-12-07T10:00:00.000Z';
const start = parseDocument(legacy.progress.doc);
const A = { week: 5, day: 0 }, B = { week: 5, day: 4 };
const finish = (slot: typeof A) => (doc: UserDocument) => finishTraining(doc, slot, 'kracht', {}, NOW);

class MemoryStorage {
  private data = new Map<string, string>();
  constructor(initial: Record<string, string> = {}) { for (const [k, v] of Object.entries(initial)) this.data.set(k, v); }
  get length() { return this.data.size; }
  key(i: number) { return [...this.data.keys()][i] ?? null; }
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

class FakeCloud implements Cloud {
  saves = 0;
  offline = false;
  /** Wordt eenmalig uitgevoerd vlak voor het opslaan, om een ander apparaat na te doen. */
  interrupt: (() => void) | null = null;
  private revision = 1;
  constructor(public document: UserDocument | null = null) {}
  async load() {
    if (this.offline) throw new Error('geen verbinding');
    return this.document && { document: structuredClone(this.document), revision: String(this.revision) };
  }
  async save(document: UserDocument, expected: string | null) {
    if (this.offline) throw new Error('geen verbinding');
    const interrupt = this.interrupt;
    this.interrupt = null;
    interrupt?.();
    if (expected !== (this.document ? String(this.revision) : null)) return null;
    this.put(document);
    this.saves++;
    return String(this.revision);
  }
  put(document: UserDocument) { this.document = structuredClone(document); this.revision++; }
}

const device = (cloud: Cloud, storage = new MemoryStorage(), extra = {}) =>
  new Store({ cloud, cache: new LocalCache(storage, USER), userId: USER, saveDelayMs: 1e6, ...extra });

describe('synchroniseren', () => {
  it('bewaart wijzigingen in de cloud en laat onbekende velden staan', async () => {
    const cloud = new FakeCloud({ ...start, preferences: { ...start.preferences, iets_nieuws: '"x"' } });
    const store = device(cloud);
    await store.open();
    store.update(finish(A));
    await store.flush();
    expect(isCompleted(cloud.document!, A)).toBe(true);
    expect(cloud.document!.preferences.iets_nieuws).toBe('"x"');
    expect(store.hasChanges()).toBe(false);
  });

  it('voegt wijzigingen van twee apparaten samen', async () => {
    const cloud = new FakeCloud(start);
    const phone = device(cloud), laptop = device(cloud);
    await Promise.all([phone.open(), laptop.open()]);
    phone.update(finish(A));
    laptop.update((d) => skipTraining(d, B, true));
    await phone.flush();
    await laptop.flush();
    const doc = cloud.document!;
    expect([isCompleted(doc, A), isSkipped(doc, B)]).toEqual([true, true]);
  });

  it('probeert opnieuw als een ander apparaat er net tussendoor komt', async () => {
    const cloud = new FakeCloud(start);
    const store = device(cloud);
    await store.open();
    store.update(finish(A));
    cloud.interrupt = () => cloud.put(finish(B)(cloud.document!));
    await store.flush();
    expect([isCompleted(cloud.document!, A), isCompleted(cloud.document!, B)]).toEqual([true, true]);
  });

  it('behoudt een wijziging die tijdens het opslaan wordt gemaakt', async () => {
    const cloud = new FakeCloud(start);
    const store = device(cloud);
    await store.open();
    store.update(finish(A));
    cloud.interrupt = () => store.update(finish(B));
    await store.flush();
    expect(isCompleted(store.document, B)).toBe(true);
    expect(store.hasChanges()).toBe(true);
    await store.flush();
    expect(isCompleted(cloud.document!, B)).toBe(true);
  });

  it('bewaart wijzigingen zonder verbinding en verstuurt ze na herstart', async () => {
    const cloud = new FakeCloud(start), storage = new MemoryStorage();
    const store = device(cloud, storage);
    await store.open();
    cloud.offline = true;
    store.update(finish(A));
    await expect(store.flush()).rejects.toThrow('verbinding');
    const offline = device(cloud, storage);
    await offline.open();
    expect(offline.status).toBe('offline');
    expect(isCompleted(offline.document, A)).toBe(true);
    cloud.offline = false;
    const online = device(cloud, storage);
    await online.open();
    await online.flush();
    expect(isCompleted(cloud.document!, A)).toBe(true);
  });

  it('haalt wijzigingen van een ander apparaat op zonder eigen wijzigingen te verliezen', async () => {
    const cloud = new FakeCloud(start);
    const store = device(cloud);
    await store.open();
    store.update(finish(A));
    cloud.put(finish(B)(cloud.document!));
    await store.refresh();
    expect([isCompleted(store.document, A), isCompleted(store.document, B)]).toEqual([true, true]);
  });

  it('een ongedaan gemaakte voltooiing komt niet terug', () => {
    const base = finish(A)(start);
    const local = { ...base, results: Object.fromEntries(Object.entries(base.results).filter(([k]) => k !== 'act-5-0-0')) };
    expect(isCompleted(mergeDocuments(base, local, finish(B)(base)), A)).toBe(false);
  });

  it('een leeg account overschrijft nooit iets in de cloud', async () => {
    const cloud = new FakeCloud();
    const store = device(cloud);
    await store.open();
    store.update((d) => ({ ...d, preferences: { x: 1 } }));
    await store.flush();
    expect(cloud.saves).toBe(0);
  });

  it('nieuwe gebruiker: profiel en schema worden aangemaakt', async () => {
    const cloud = new FakeCloud();
    const store = device(cloud);
    await store.open();
    store.update((d) => generatePlan(saveProfile(d, readProfile(legacy.plans.time10.profile)!), 'all', '2026-12-07', NOW));
    await store.flush();
    expect(getTally(cloud.document!).total).toBe(58);
  });

  it('alleen-lezen schrijft niets, ook niet in de browser', async () => {
    const cloud = new FakeCloud(start), storage = new MemoryStorage();
    const store = device(cloud, storage, { readOnly: true });
    await store.open();
    expect(getTally(store.document).done).toBe(legacy.progress.tally.done);
    expect(() => store.update(finish(A))).toThrow();
    expect([cloud.saves, storage.length]).toEqual([0, 0]);
  });
});

describe('overnemen uit de oude app', () => {
  const old = (user: string) => new MemoryStorage({
    'rts40.activeUser': user,
    'rts40.appState.v1': JSON.stringify({ ...start, results: {} }),
    'act-5-0-0': 'true',
    'str-2-0': '[{"exercise":"Squat"}]',
    'food-1': '"oud"',
  });

  it('leest losse sleutels als er in de cloud niets staat', async () => {
    const legacyStorage = old(USER), store = device(new FakeCloud(), new MemoryStorage(), { legacy: legacyStorage });
    await store.open();
    expect(isCompleted(store.document, A)).toBe(true);
    expect(store.document.preferences['str-2-0']).toBe('[{"exercise":"Squat"}]');
    expect(store.document.preferences['food-1']).toBeUndefined();
    expect(legacyStorage.length).toBe(5);
  });

  it('neemt krachtregistraties mee die nooit gesynchroniseerd zijn', async () => {
    const cloud = new FakeCloud(start), store = device(cloud, new MemoryStorage(), { legacy: old(USER) });
    await store.open();
    await store.flush();
    expect(cloud.document!.preferences['str-2-0']).toBeDefined();
    expect(isCompleted(cloud.document!, A)).toBe(false);
  });

  it('gebruikt nooit gegevens van een andere gebruiker', async () => {
    const store = device(new FakeCloud(), new MemoryStorage(), { legacy: old('iemand-anders') });
    await store.open();
    expect(store.document).toEqual(emptyDocument());
  });
});

it('weigert gegevens uit een onbekende versie', () => {
  expect(() => parseDocument({ schemaVersion: 9 })).toThrow('onbekende versie');
});

describe('zonder internet', () => {
  it('opent na korte tijd met de kopie van het apparaat als de cloud niet antwoordt', async () => {
    const cloud = new FakeCloud(), storage = new MemoryStorage();
    const first = device(cloud, storage);
    await first.open();
    first.update((doc) => saveProfile(doc, { ...readProfile(legacy.plans.time10.profile)!, raceTitle: 'Bewaard' }));
    const slow = { load: () => new Promise<never>(() => {}), save: async () => null };
    const second = new Store({ cloud: slow, cache: new LocalCache(storage, USER), userId: USER, openTimeoutMs: 10 });
    await second.open();
    expect(second.status).toBe('offline');
    expect(JSON.stringify(second.document.profile)).toContain('Bewaard');
  });
  it('wist bij uitloggen ook de kopie van oefeningen en hartslag', () => {
    const cache = new LocalCache(new MemoryStorage(), USER);
    cache.writeExtras({ heartRate: { max: 173, resting: null } });
    expect(cache.readExtras().heartRate?.max).toBe(173);
    cache.clear();
    expect(cache.readExtras()).toEqual({});
  });
  it('herkent de ingelogde gebruiker, maar niet zonder geldige gegevens', () => {
    const url = 'https://abc.supabase.co', at = (value: string | null) => storedUser({ getItem: (k: string) => (k === 'sb-abc-auth-token' ? value : null) }, url);
    expect(at(JSON.stringify({ refresh_token: 'r', user: { id: 'u1' } }))?.id).toBe('u1');
    for (const value of [null, 'kapot', '{}', JSON.stringify({ user: { id: 'u1' } })]) expect(at(value)).toBeNull();
  });
});
