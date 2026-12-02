import test from "node:test";
import assert from "node:assert/strict";
import { isOnline } from "../src/live.ts";

test("only no network or no internet locks the web apps", () => {
  assert.equal(isOnline("full"), true);
  assert.equal(isOnline("portal"), true); // hotel Wi-Fi: İnternet must open to sign in
  assert.equal(isOnline("unknown"), true); // the check is off: never lock
  assert.equal(isOnline(null), true);
  assert.equal(isOnline("none"), false);
  assert.equal(isOnline("limited"), false);
});
