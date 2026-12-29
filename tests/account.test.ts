import { describe, expect, it, vi } from 'vitest';
import { clearLegacyCopies, deleteAccount } from '../src/data/account';

const client = (result: unknown) => ({ rpc: vi.fn().mockResolvedValue(result) }) as never;

describe('account verwijderen', () => {
  it('is pas gelukt als de server dat bevestigt', async () => {
    await expect(deleteAccount(client({ data: true, error: null }))).resolves.toBeUndefined();
    await expect(deleteAccount(client({ data: null, error: null }))).rejects.toThrow('niet bevestigd');
    await expect(deleteAccount(client({ data: null, error: { code: 'PGRST202', message: '' } }))).rejects.toThrow('nog niet aan');
    await expect(deleteAccount(client({ data: null, error: { code: '', message: 'Failed to fetch' } }))).rejects.toThrow('mogelijk nog');
  });
  it('stuurt geen gebruiker mee', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await deleteAccount({ rpc } as never);
    expect(rpc.mock.calls).toEqual([['rtyg_delete_my_account']]);
  });
  it('wist alleen oude kopieën van deze gebruiker', () => {
    const storage = (owner: string) => {
      const map = new Map(Object.entries({ 'rts40.activeUser': owner, 'rts40.appState.v1': '{}', 'rtyg.adminChangedAt': 'x', 'result-1-2': 'x', 'rtyg.v2.introSound': 'uit', 'rtyg.v2.u2': '{}', anders: 'x' }));
      return { map, get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null, getItem: (k: string) => map.get(k) ?? null, removeItem: (k: string) => map.delete(k) };
    };
    const own = storage('u1'), other = storage('u2');
    clearLegacyCopies(own as never, 'u1');
    clearLegacyCopies(other as never, 'u1');
    expect([...own.map.keys()]).toEqual(['rtyg.v2.introSound', 'rtyg.v2.u2', 'anders']);
    expect(other.map.size).toBe(7);
  });
});
