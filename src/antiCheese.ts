export const ADMIN_BYPASS_TOKEN = "kuntal_is_cheating";
export const IDS_ALERT_MESSAGE =
  "[IDS ALERT] Attempted admin bypass detected. Do the actual forensics, Kuntal.";

/**
 * Installs DevTools Easter eggs and localStorage bait on application boot.
 */
export function initAntiCheeseDefenses(): void {
  console.log(
    "%cNice try, Kuntal. But the keys aren't in the plaintext. Get back to the incident.",
    "color: #00ff00; font-size: 20px; font-weight: bold; background: black; padding: 10px;"
  );

  try {
    globalThis.localStorage?.setItem("admin_bypass_token", ADMIN_BYPASS_TOKEN);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

/**
 * Returns true if the user submitted the localStorage bait token.
 */
export function isAdminBypassBait(input: string): boolean {
  return input.trim().toLowerCase() === ADMIN_BYPASS_TOKEN;
}
