import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MAX_SESSION_RECORDS, SESSION_RECORDS_FILE, SessionRecordStore } from "../src/session-record-store.ts";

let dir: string;

beforeEach(async () => {
	dir = await mkdtemp(path.join(tmpdir(), "pi-profile-records-"));
});

afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
});

describe("session record", () => {
	it("returns the profile last recorded for a session and nothing for an unknown one", async () => {
		const store = new SessionRecordStore(dir);
		await store.record("s1", "review");
		await store.record("s2", "impl");
		await store.record("s1", "impl");

		expect(await store.get("s1")).toBe("impl");
		expect(await store.get("s2")).toBe("impl");
		expect(await store.get("s3")).toBeUndefined();
	});

	it("serializes concurrent writes without losing either session", async () => {
		const store = new SessionRecordStore(dir);

		await Promise.all([
			store.record("s1", "review"),
			store.record("s2", "impl"),
		]);

		expect(await store.get("s1")).toBe("review");
		expect(await store.get("s2")).toBe("impl");
	});

	it("is private to the user", async () => {
		await new SessionRecordStore(dir).record("s1", "review");

		expect((await stat(path.join(dir, SESSION_RECORDS_FILE))).mode & 0o777).toBe(0o600);
	});

	it("reads a missing or malformed file as empty, and the next record replaces it", async () => {
		const store = new SessionRecordStore(dir);
		expect(await store.get("s1")).toBeUndefined();

		await writeFile(path.join(dir, SESSION_RECORDS_FILE), "{not json");
		expect(await store.get("s1")).toBeUndefined();
		await store.record("s1", "review");
		expect(await store.get("s1")).toBe("review");
	});

	it("ignores malformed entries and keeps valid ones", async () => {
		await writeFile(
			path.join(dir, SESSION_RECORDS_FILE),
			JSON.stringify({ version: 1, sessions: { good: { profile: "review", at: 1 }, empty: { profile: "", at: 2 }, bad: "x" } }),
		);
		const store = new SessionRecordStore(dir);

		expect(await store.get("good")).toBe("review");
		expect(await store.get("empty")).toBeUndefined();
		expect(await store.get("bad")).toBeUndefined();
	});

	it("keeps only the most recently recorded sessions", async () => {
		const sessions: Record<string, { profile: string; at: number }> = {};
		for (let i = 0; i < MAX_SESSION_RECORDS; i++) sessions[`old-${i}`] = { profile: "review", at: 1000 + i };
		await writeFile(path.join(dir, SESSION_RECORDS_FILE), JSON.stringify({ version: 1, sessions }));
		const store = new SessionRecordStore(dir, { now: () => 5000 });

		await store.record("new", "impl");

		const saved = JSON.parse(await readFile(path.join(dir, SESSION_RECORDS_FILE), "utf8")) as { sessions: Record<string, unknown> };
		expect(Object.keys(saved.sessions)).toHaveLength(MAX_SESSION_RECORDS);
		expect(await store.get("new")).toBe("impl");
		expect(await store.get("old-0")).toBeUndefined();
		expect(await store.get("old-1")).toBe("review");
	});
});
