/**
 * Session record: which profile each Pi session last ran with.
 *
 * Stored in the pi-profile workspace (`pi-profile-sessions.json`), keyed by
 * Pi's session id, never in the session file itself. Best-effort by
 * contract: an unreadable or malformed file reads as empty, and the store
 * keeps only the most recently used sessions.
 */

import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { isRecord, readJsonFile } from "./json-file.ts";

export const SESSION_RECORDS_FILE = "pi-profile-sessions.json";
/** Newest sessions kept; older records are dropped on write. */
export const MAX_SESSION_RECORDS = 1000;

interface SessionRecord {
	profile: string;
	/** Milliseconds since the epoch of the last record. */
	at: number;
}

export class SessionRecordStore {
	readonly #file: string;
	readonly #now: () => number;

	/** @param dir Directory holding the record file (the pi-profile workspace). */
	constructor(dir: string, options?: { now?: () => number }) {
		this.#file = path.join(dir, SESSION_RECORDS_FILE);
		this.#now = options?.now ?? Date.now;
	}

	/** The profile the session last ran with, or undefined when unrecorded. */
	async get(sessionId: string): Promise<string | undefined> {
		return (await this.#read()).get(sessionId)?.profile;
	}

	/** Records `profile` for `sessionId` and drops the oldest records over the limit. */
	async record(sessionId: string, profile: string): Promise<void> {
		const records = await this.#read();
		records.delete(sessionId);
		records.set(sessionId, { profile, at: this.#now() });
		const kept = [...records].sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_SESSION_RECORDS);
		const sessions: Record<string, SessionRecord> = {};
		for (const [id, entry] of kept) sessions[id] = entry;
		await mkdir(path.dirname(this.#file), { recursive: true });
		const tmp = `${this.#file}.${process.pid}.tmp`;
		try {
			await writeFile(tmp, `${JSON.stringify({ version: 1, sessions }, null, 2)}\n`, { mode: 0o600 });
			await rename(tmp, this.#file);
		} finally {
			await rm(tmp, { force: true });
		}
	}

	async #read(): Promise<Map<string, SessionRecord>> {
		const records = new Map<string, SessionRecord>();
		const result = await readJsonFile(this.#file);
		if (!result.ok || !isRecord(result.value) || !isRecord(result.value.sessions)) return records;
		for (const [id, entry] of Object.entries(result.value.sessions)) {
			if (isRecord(entry) && typeof entry.profile === "string" && entry.profile !== "" && typeof entry.at === "number") {
				records.set(id, { profile: entry.profile, at: entry.at });
			}
		}
		return records;
	}
}
