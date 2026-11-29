import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { ensureSignedIn, firebaseConfigured, initFirebase } from "./firebase";

/**
 * Notes storage.
 *  - With Firebase configured: Firestore at users/{uid}/notes, anonymous auth.
 *  - Without: localStorage fallback so the demo still runs for judges.
 */

export interface Note {
  id: string;
  text: string;
  summary?: string;
  source?: string; // ON_DEVICE | IN_CLOUD | UNAVAILABLE — where the summary ran
  createdAt: number;
}

const LS_KEY = "hybriddesk.notes.v1";

function lsLoad(): Note[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? "[]") as Note[];
  } catch {
    return [];
  }
}
function lsSave(notes: Note[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(notes));
}

export async function subscribeNotes(cb: (notes: Note[]) => void): Promise<() => void> {
  if (!firebaseConfigured) {
    cb(lsLoad());
    const onChange = () => cb(lsLoad());
    window.addEventListener("hybriddesk:notes", onChange);
    return () => window.removeEventListener("hybriddesk:notes", onChange);
  }
  const uid = await ensureSignedIn();
  const h = initFirebase()!;
  const q = query(
    collection(h.db, "users", uid!, "notes"),
    orderBy("createdAt", "desc"),
  );
  return onSnapshot(q, (snap) => {
    cb(
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Note, "id" | "createdAt">),
        createdAt: (d.data().createdAt?.toMillis?.() as number) ?? Date.now(),
      })),
    );
  });
}

export async function addNote(note: Omit<Note, "id" | "createdAt">): Promise<void> {
  if (!firebaseConfigured) {
    const notes = lsLoad();
    notes.unshift({ ...note, id: crypto.randomUUID(), createdAt: Date.now() });
    lsSave(notes);
    window.dispatchEvent(new Event("hybriddesk:notes"));
    return;
  }
  const uid = await ensureSignedIn();
  const h = initFirebase()!;
  await addDoc(collection(h.db, "users", uid!, "notes"), {
    ...note,
    createdAt: serverTimestamp(),
  });
}

export async function removeNote(id: string): Promise<void> {
  if (!firebaseConfigured) {
    lsSave(lsLoad().filter((n) => n.id !== id));
    window.dispatchEvent(new Event("hybriddesk:notes"));
    return;
  }
  const uid = await ensureSignedIn();
  const h = initFirebase()!;
  await deleteDoc(doc(h.db, "users", uid!, "notes", id));
}
