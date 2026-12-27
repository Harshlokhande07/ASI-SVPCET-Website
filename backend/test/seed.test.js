import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const backendCopy = new URL("../seed/committee.js", import.meta.url);
const frontendSource = new URL("../../frontend/src/data/committee.js", import.meta.url);

// The backend deploys alone (Root Directory "backend"), so it keeps its own copy of the seed.
test("committee seed matches the frontend list", { skip: !existsSync(frontendSource) }, () => {
  assert.equal(readFileSync(backendCopy, "utf8"), readFileSync(frontendSource, "utf8"));
});
