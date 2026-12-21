import { SessionRecordStore } from "../../src/session-record-store.ts";

const [dir, prefix, countText] = process.argv.slice(2);
if (dir === undefined || prefix === undefined || countText === undefined) {
	throw new Error("usage: session-record-writer.mjs <dir> <prefix> <count>");
}

const count = Number.parseInt(countText, 10);
const store = new SessionRecordStore(dir);
for (let index = 0; index < count; index += 1) {
	await store.record(`${prefix}-${index}`, prefix);
}
