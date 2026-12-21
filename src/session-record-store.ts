/**
 * Session record: which profile each Pi session last ran with.
 *
 * Stored in the pi-profile workspace (`pi-profile-sessions.json`), keyed by
 * Pi's session id, never in the session file itself. Best-effort by
 * contract: an unreadable or malformed file reads as empty, and the store
 * keeps only the most recently used sessions.
 */

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { isRecord, readJsonFile } from "./json-file.ts";

export const SESSION_RECORDS_FILE = "pi-profile-sessions.json";
/** Newest sessions kept; older records are dropped on write. */
export const MAX_SESSION_RECORDS = 1000;
const LOCK_WAIT_MS = 5_000;
const LOCK_STALE_MS = 5_000;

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
		await mkdir(path.dirname(this.#file), { recursive: true });
		await this.#withWriteLock(async () => {
			const records = await this.#read();
			records.delete(sessionId);
			records.set(sessionId, { profile, at: this.#now() });
			const kept = [...records].sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_SESSION_RECORDS);
			const sessions: Record<string, SessionRecord> = {};
			for (const [id, entry] of kept) sessions[id] = entry;
			const tmp = `${this.#file}.${process.pid}.${randomUUID()}.tmp`;
			try {
				await writeFile(tmp, `${JSON.stringify({ version: 1, sessions }, null, 2)}\n`, { mode: 0o600 });
				await rename(tmp, this.#file);
			} finally {
				await rm(tmp, { force: true });
			}
		});
	}

	async #withWriteLock<T>(operation: () => Promise<T>): Promise<T> {
		const lock = `${this.#file}.lock`;
		const deadline = Date.now() + LOCK_WAIT_MS;
		while (true) {
			try {
				await mkdir(lock, { mode: 0o700 });
				try {
					await writeFile(path.join(lock, "owner"), String(process.pid), { mode: 0o600 });
				} catch (error) {
					await rm(lock, { recursive: true, force: true });
					throw error;
				}
				break;
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
				if (Date.now() >= deadline) {
					if (await this.#removeStaleLock(lock)) continue;
					throw new Error(`could not acquire session record lock: ${lock}`);
				}
				await new Promise((resolve) => setTimeout(resolve, 10));
			}
		}
		try {
			return await operation();
		} finally {
			await rm(lock, { recursive: true, force: true });
		}
	}

	async #removeStaleLock(lock: string): Promise<boolean> {
		const info = await stat(lock).catch((error: unknown) => {
			if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
			throw error;
		});
		if (info === undefined || Date.now() - info.mtimeMs < LOCK_STALE_MS) return info === undefined;
		const ownerPath = path.join(lock, "owner");
		const owner = await readFile(ownerPath, "utf8").catch((error: unknown) => {
			if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
			throw error;
		});
		if (owner !== undefined) {
			const pid = Number.parseInt(owner, 10);
			if (Number.isInteger(pid) && pid > 0) {
				try {
					process.kill(pid, 0);
					return false;
				} catch (error) {
					if ((error as NodeJS.ErrnoException).code !== "ESRCH") return false;
				}
			}
		}
		await rm(lock, { recursive: true, force: true });
		return true;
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
