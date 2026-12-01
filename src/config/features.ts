/**
 * Product feature switches.
 *
 * PLANS_ENABLED: AI mission plans + the onboarding that creates them.
 * Hidden for now while the product focuses on challenges/loops. The code and
 * API stay in place; set this back to `true` to bring plans back.
 */
export const PLANS_ENABLED = false;

/** Where a signed-in user lands after login. */
export const HOME_AFTER_LOGIN = PLANS_ENABLED ? "/plans/create" : "/profile";

/** Paths that only exist for the plans feature. */
export function isPlansPath(pathname: string): boolean {
  return pathname.startsWith("/plans") || pathname.startsWith("/onboarding");
}

/**
 * Destination after a successful login.
 * `from` is the page the user was sent away from (if any).
 */
export function postLoginPath(onboardingCompleted: boolean | undefined, from?: string): string {
  if (PLANS_ENABLED) {
    return onboardingCompleted ? from || HOME_AFTER_LOGIN : "/onboarding";
  }
  if (!from || isPlansPath(from)) {
    return HOME_AFTER_LOGIN;
  }
  return from;
}
