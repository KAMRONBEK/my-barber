import { parseAdminUsers } from '../../utils/adminUsers';

/** Jest manual mock for ../config — avoids real env validation */
export const config = {
  port: 8080,
  nodeEnv: 'test',
  firebaseProjectId: 'test-project',
  firebasePrivateKey:
    '-----BEGIN PRIVATE KEY-----\nTESTKEY\n-----END PRIVATE KEY-----\n',
  firebaseClientEmail: 'firebase-adminsdk@test-project.iam.gserviceaccount.com',
  firebaseStorageBucket: 'test-bucket',
  jwtSecret:
    'test-jwt-secret-key-for-integration-tests-only-32chars-minimum-xx',
  fileUrl: 'https://example.com',
  expoAccessToken: undefined,
  corsOrigin: '*',
  rateLimitMax: 100000,
  redisUrl: undefined,
  awsRegion: 'us-east-1',
  awsAccessKeyId: 'test-access-key',
  awsSecretAccessKey: 'test-secret-key',
  awsS3Bucket: 'test-uploads-bucket',
  awsS3KeyPrefixNormalized: 'test/',
  get adminUidAllowlist() {
    return (process.env.ADMIN_UID_ALLOWLIST || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  },
  /** Off unless a test turns it on, so the moderation rules stay covered. */
  get barberAutoApprove() {
    return process.env.BARBER_AUTO_APPROVE === 'true';
  },
  otpMockCode: '000000',
  get otpMockReset() {
    return process.env.OTP_MOCK_RESET !== 'false';
  },
  get telegramGatewayToken() {
    return process.env.TELEGRAM_GATEWAY_TOKEN?.trim() || undefined;
  },
  get otpRequired() {
    return process.env.OTP_REQUIRED === 'true';
  },
  get adminApiKey() {
    return process.env.ADMIN_API_KEY?.trim() || undefined;
  },
  get adminUsers() {
    return parseAdminUsers(process.env.ADMIN_USERS);
  },
};

export const AWS_S3_SIGNED_URL_TTL_SECONDS = 3600;

export function normalizeAwsS3KeyPrefix(prefix: string | undefined): string {
  if (!prefix?.trim()) {
    return '';
  }
  const trimmed = prefix.trim().replace(/^\/+/g, '');
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}
