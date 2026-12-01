// One line for a place the map found: street and number, district, city,
// region. Parts the geocoder repeats ("Tashkent, Tashkent") are shown once.

export interface AddressParts {
  street?: string | null;
  streetNumber?: string | null;
  district?: string | null;
  city?: string | null;
  region?: string | null;
}

export function formatAddress(place: AddressParts): string {
  const candidates = [
    [place.street, place.streetNumber].filter(Boolean).join(' '),
    place.district,
    place.city,
    place.region,
  ];
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const part of candidates) {
    const text = part?.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(text);
  }
  return parts.join(', ');
}
