const TERRAFORM_PREFIXES = /^(AWS_|ARM_|GOOGLE_|TF_|TERRAFORM_)/;
const SYSTEM_VARIABLES = new Set([
  "HOME",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "LANG",
  "LC_ALL",
  "NO_PROXY",
  "PATH",
  "SSL_CERT_DIR",
  "SSL_CERT_FILE",
  "TEMP",
  "TMP",
  "TMPDIR",
  "USER",
]);

/**
 * Variáveis repassadas ao Terraform. Segredos da aplicação (DATABASE_URL,
 * BETTER_AUTH_SECRET etc.) nunca são repassados.
 *
 * `includeSystem` deve ser usado apenas quando o processo roda na mesma máquina
 * da aplicação (executor local): num Sandbox, o PATH e o HOME do host não valem.
 */
export function terraformEnvironment(
  env: Record<string, string | undefined>,
  { includeSystem }: { includeSystem: boolean },
): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([key, value]) =>
        value !== undefined &&
        (TERRAFORM_PREFIXES.test(key) ||
          (includeSystem && SYSTEM_VARIABLES.has(key))),
    ),
  ) as NodeJS.ProcessEnv;
}
