/**
 * Sprint 17 (D-144, decision 33): ROOT_DOMAIN has no built-in address. On a developer's machine the code uses localhost:3000; in production a missing value is said
 * clearly at start-up (and by `pnpm check:env --production`) instead of quietly sending people to a wrong address.
 */
type Env = Readonly<Record<string, string | undefined>>;

export const ROOT_DOMAIN_REQUIRED =
  "ROOT_DOMAIN is required in production: the domain your stores live under, for example yourdomain.pk. Without it the website and every store address do not work. Set it on the storefront and the seller backend, then build and start again (docs/setup/SETUP.md).";

/** The message when ROOT_DOMAIN is missing in production, else null. */
export function rootDomainProblem(env: Env): string | null {
  return env.NODE_ENV === "production" && (env.ROOT_DOMAIN ?? "").trim() === "" ? ROOT_DOMAIN_REQUIRED : null;
}

/** Called once when a server starts. It only writes the line: a server that stops at start-up would say less to whoever looks at the page. */
export function reportMissingRootDomain(env: Env, log: (line: string) => void = (line) => console.error(line)): void {
  const problem = rootDomainProblem(env);
  if (problem !== null) log(problem);
}
