/**
 * New barbers are let in without review until the admin panel exists. Set
 * BARBER_AUTO_APPROVE=false to make them wait for an admin again.
 */
export function parseBarberAutoApprove(value: string | undefined): boolean {
  return value?.trim().toLowerCase() !== 'false';
}
