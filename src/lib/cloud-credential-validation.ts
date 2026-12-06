export function isMissingAwsSessionToken(
  accessKeyId: null | string | undefined,
  sessionToken: null | string | undefined,
): boolean {
  return Boolean(accessKeyId?.startsWith("ASIA") && !sessionToken);
}
