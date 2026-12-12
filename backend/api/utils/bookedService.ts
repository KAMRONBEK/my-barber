/**
 * What a booking agreed to. The name, price and duration are copied onto the
 * booking's service row when it is made, so a later change to the barber's
 * price list does not rewrite it. Older rows have no copy and read the list.
 */
export interface ServiceSnapshot {
  name?: string;
  price?: number;
  durationMinutes?: number;
}

export function snapshotOf(
  service: Record<string, unknown> | undefined
): ServiceSnapshot {
  const { name, price, durationMinutes } = service ?? {};
  return {
    ...(typeof name === 'string' ? { name } : {}),
    ...(typeof price === 'number' ? { price } : {}),
    ...(typeof durationMinutes === 'number' ? { durationMinutes } : {}),
  };
}

/** The current service with the booking's own copy on top. */
export function bookedService<T extends object>(
  link: Record<string, unknown>,
  service: T | undefined
): (T & ServiceSnapshot) | ServiceSnapshot | undefined {
  const own = snapshotOf(link);
  if (!service && Object.keys(own).length === 0) return undefined;
  return { ...(service as T), ...own };
}
