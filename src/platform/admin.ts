const DEFAULT_ADMIN_EMAILS = ["dvq2804@gmail.com"];

function getAdminEmailSet(): Set<string> {
  const fromEnv = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...DEFAULT_ADMIN_EMAILS, ...fromEnv]);
}

export interface AdminCheckableActor {
  isGuest: boolean;
  googleSub?: string | null;
  email?: string | null;
}

/**
 * Strictly verifies that the current session belongs to a Google-authenticated
 * administrator account (default: dvq2804@gmail.com).
 */
export function isAdminActor(
  actor: AdminCheckableActor | null | undefined
): boolean {
  if (!actor) return false;
  if (actor.isGuest) return false;
  if (!actor.googleSub || !actor.googleSub.trim()) return false;
  if (!actor.email || !actor.email.trim()) return false;
  return getAdminEmailSet().has(actor.email.trim().toLowerCase());
}
