import { formatPaceRange, type QualityWorkout } from '../domain/pace';

/** jjjj-mm-dd naar "28 dec". */
export const formatDate = (date: string) =>
  new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)).replace('.', '');

export const paceText = ({ target, correction }: QualityWorkout) =>
  target ? `${formatPaceRange(target)} (${correction.count ? 'schematempo + evaluaties' : 'voorlopig schematempo'})` : '';
