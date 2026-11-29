import {
  ON_DEVICE_WORD_LIMIT,
  processNote,
  suggestTitleAndTags,
  wordCount,
  type AiResult,
  type RoutingEvent,
} from "./ai/hybrid";
import { firebaseConfigured } from "./firebase";
import { addNote, removeNote, subscribeNotes } from "./store";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const input = $<HTMLTextAreaElement>("note-input");
const output = $<HTMLPreElement>("ai-output");
const meta = $<HTMLParagraphElement>("ai-meta");
const saveBtn = $<HTMLButtonElement>("btn-save");
const notesList = $<HTMLUListElement>("notes");
const logBody = document.querySelector<HTMLTableSectionElement>("#routing-log tbody")!;

let lastResult: AiResult | null = null;

$("mode-banner").textContent = firebaseConfigured
  ? "Firebase connected — live hybrid inference enabled."
  : "Demo mode: no Firebase config found (.env). Notes are stored locally and AI calls report UNAVAILABLE. Add your Firebase config to go live — see README.";

function refreshRoutePreview() {
  const words = wordCount(input.value);
  $("word-count").textContent = `${words} words`;
  $("route-preview").textContent =
    words === 0
      ? ""
      : words <= ON_DEVICE_WORD_LIMIT
        ? "→ routes ON-DEVICE (Gemini Nano preferred, cloud fallback)"
        : "→ routes to CLOUD (long document: structured action-item extraction)";
}
input.addEventListener("input", refreshRoutePreview);
refreshRoutePreview();

async function withBusy<T>(fn: () => Promise<T>): Promise<T | undefined> {
  document.body.classList.add("busy");
  try {
    return await fn();
  } catch (err) {
    output.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    meta.textContent = "";
    return undefined;
  } finally {
    document.body.classList.remove("busy");
  }
}

function showResult(r: AiResult) {
  lastResult = r;
  output.textContent = r.text;
  meta.textContent = `Ran: ${r.source} · requested mode: ${r.requestedMode} · ${r.latencyMs} ms`;
  saveBtn.disabled = false;
}

$("btn-process").addEventListener("click", async () => {
  const text = input.value.trim();
  if (!text) return;
  const r = await withBusy(() => processNote(text));
  if (r) showResult(r);
});

$("btn-title").addEventListener("click", async () => {
  const text = input.value.trim();
  if (!text) return;
  const r = await withBusy(() => suggestTitleAndTags(text));
  if (r) showResult(r);
});

saveBtn.addEventListener("click", async () => {
  const text = input.value.trim();
  if (!text || !lastResult) return;
  await addNote({ text, summary: lastResult.text, source: lastResult.source });
  input.value = "";
  lastResult = null;
  saveBtn.disabled = true;
  output.textContent = "";
  meta.textContent = "";
  refreshRoutePreview();
});

window.addEventListener("hybriddesk:routing", (e) => {
  const ev = (e as CustomEvent<RoutingEvent>).detail;
  const tr = document.createElement("tr");
  tr.innerHTML = `<td>${new Date(ev.at).toLocaleTimeString()}</td><td>${ev.task}</td><td>${ev.words}</td><td>${ev.requestedMode}</td><td><strong>${ev.source}</strong></td><td>${ev.latencyMs} ms</td>`;
  logBody.prepend(tr);
});

void subscribeNotes((notes) => {
  notesList.innerHTML = "";
  for (const n of notes) {
    const li = document.createElement("li");
    const badge = n.source ? ` <span class="badge">${n.source}</span>` : "";
    li.innerHTML = `<p>${escapeHtml(n.text.slice(0, 280))}</p>${
      n.summary ? `<p class="summary">${escapeHtml(n.summary)}${badge}</p>` : ""
    }`;
    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "secondary";
    del.addEventListener("click", () => void removeNote(n.id));
    li.appendChild(del);
    notesList.appendChild(li);
  }
});

function escapeHtml(s: string): string {
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML;
}
