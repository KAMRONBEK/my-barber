/**
 * What a client may do when moving a booking. Mirrors
 * `CLIENT_RESCHEDULE_CUTOFF_HOURS` and `CLIENT_RESCHEDULE_LIMIT` in
 * `@my-barber/config`, which the app reads to decide when to offer the button.
 * The API does not import workspace packages at run time, so the values live
 * here too; keep the two in step.
 */
export const CLIENT_RESCHEDULE_CUTOFF_HOURS = 3;
export const CLIENT_RESCHEDULE_LIMIT = 1;
