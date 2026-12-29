import { errorText, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import type { Session } from '../../app/session';
import { saveMaxHeartRateChange } from '../../data/actions';
import type { GarminActivity } from '../../data/garmin';
import { loadHeartRate, saveHeartRate } from '../../data/heart-rate-settings';
import { getMaxHeartRateChanges } from '../../data/read';
import { higherMax } from '../../domain/heart-rate';

const busy = new Set<string>();

/**
 * Houdt de maximale hartslag in het profiel bij. Elke activiteit wordt één keer verwerkt: wie de waarde daarna
 * zelf verlaagt, krijgt dezelfde meting niet opnieuw. Zonder ingevuld maximum gebeurt er niets, want de piek van
 * een rustige loop zegt niets over je maximum.
 */
export function maxHeartRateNotice(session: Session, activity: GarminActivity): Node[] {
  const change = getMaxHeartRateChanges(session.store.document)[activity.id];
  if (change) return change.used ? [h('p', { className: 'check' }, `❤️ Je maximale hartslag is door deze training bijgewerkt van ${change.from} naar ${change.to}. Klopt dat niet? Pas hem aan in je profiel.`)] : [];
  const known = session.heartRate?.max ?? null, found = known === null ? null : higherMax(known, activity.maxHr, activity.samples);
  if (known === null || !found) return [];

  const finish = (from: number, used: boolean) => {
    session.garmin?.cards.clear();
    session.store.update((doc) => saveMaxHeartRateChange(doc, activity.id, { from, to: found.max, used }));
  };
  const update = async () => {
    if (busy.has(activity.id)) return;
    busy.add(activity.id);
    try {
      // Een ander apparaat kan de waarde intussen hebben gewijzigd.
      const now = await loadHeartRate(session.client, session.userId);
      const from = now.max ?? known;
      if (found.max <= from) {
        session.heartRate = now;
        return finish(from, false);
      }
      const next = { ...now, max: found.max };
      await saveHeartRate(session.client, session.userId, next);
      session.heartRate = next;
      finish(from, true);
      toast(`❤️ Je maximale hartslag is bijgewerkt: ${from} → ${found.max}.`);
    } catch (error) {
      toast(errorText(error));
    } finally {
      busy.delete(activity.id);
    }
  };
  if (found.sure) {
    void update();
    return [];
  }
  return [h('div', { className: 'check is-warn' }, h('strong', {}, `❤️ Is ${found.max} je nieuwe maximale hartslag?`),
    h('p', {}, `Garmin mat ${found.max}, in je profiel staat ${known}. Dit kan een meetfout zijn: een horloge geeft soms een korte piek of volgt je passen.`),
    h('button', { type: 'button', onclick: () => void update() }, `Ja, maak er ${found.max} van`),
    h('button', { type: 'button', className: 'plain', onclick: () => finish(known, false) }, `Nee, houd ${known}`))];
}
