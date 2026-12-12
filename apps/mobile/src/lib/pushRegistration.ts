// The push token this app run last sent to the server. Kept apart from
// pushToken.ts so the auth store can forget it without importing the push
// machinery: whoever signs in next on this phone registers the token again,
// however the last session ended (sign-out, a refused token, a deleted account).

let lastRegistered: string | null = null;

export const pushRegistration = {
  get: () => lastRegistered,
  set: (token: string) => {
    lastRegistered = token;
  },
  forget: () => {
    lastRegistered = null;
  },
};
