import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, signInAnonymously, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

/**
 * Firebase bootstrap.
 *
 * Config comes from Vite env vars (see .env.example). When no config is
 * present the app still runs in a local-only demo mode: notes live in
 * localStorage and the AI layer reports that Firebase is not configured.
 * That keeps the repo runnable for judges before they add their own project.
 */

export interface FirebaseHandles {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const firebaseConfigured = Boolean(
  cfg.apiKey && cfg.apiKey !== "REPLACE_ME" && cfg.projectId && cfg.projectId !== "REPLACE_ME",
);

let handles: FirebaseHandles | null = null;

export function initFirebase(): FirebaseHandles | null {
  if (!firebaseConfigured) return null;
  if (handles) return handles;

  const app = initializeApp(cfg as Record<string, string>);

  // Firebase AI Logic requires App Check. Debug tokens are accepted in
  // #BuildHybridAI submissions, so local/judging builds can use one.
  const debugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN as string | undefined;
  if (debugToken) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
  }
  const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY as
    | string
    | undefined;
  try {
    initializeAppCheck(app, {
      // reCAPTCHA Enterprise site key created by Aditya on 2026-11-26
      // (Google Cloud, domains hybriddesk.web.app + hybriddesk.firebaseapp.com).
      // NOTE: the matching App Check registration in the Firebase console
      // could not be saved from his phone (panel would not scroll to the
      // Save button) — re-save it from a desktop browser before relying
      // on enforcement; debug-token builds still work meanwhile.
      provider: new ReCaptchaEnterpriseProvider(
        siteKey ?? "REPLACE_WITH_RECAPTCHA_ENTERPRISE_SITE_KEY",
      ),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn("[firebase] App Check init skipped:", err);
  }

  handles = { app, auth: getAuth(app), db: getFirestore(app) };
  return handles;
}

/** Anonymous auth: enough identity to scope Firestore notes per user. */
export async function ensureSignedIn(): Promise<string | null> {
  const h = initFirebase();
  if (!h) return null;
  if (h.auth.currentUser) return h.auth.currentUser.uid;
  const cred = await signInAnonymously(h.auth);
  return cred.user.uid;
}
