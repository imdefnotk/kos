import test from "node:test";
import assert from "node:assert/strict";
import { subscribeInput } from "../src/input.ts";

test("keyboard, Gamepad API and the K.OS bridge share debounced actions", () => {
  const original = Object.fromEntries(
    [
      "window",
      "document",
      "navigator",
      "performance",
      "requestAnimationFrame",
      "cancelAnimationFrame",
    ].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]),
  );
  let now = 0;
  let frame;
  let onPad;
  let onLink;
  let removed = 0;
  let unsubscribe;
  const browserPad = {
    connected: true,
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0],
  };
  const windowMock = new EventTarget();
  windowMock.kos = {
    onPad(callback) {
      onPad = callback;
      return () => removed++;
    },
    onPadLink(callback) {
      onLink = callback;
      return () => removed++;
    },
  };
  const globals = {
    window: windowMock,
    document: new EventTarget(),
    navigator: { getGamepads: () => [browserPad] },
    performance: { now: () => now },
    requestAnimationFrame(callback) {
      frame = callback;
      return 1;
    },
    cancelAnimationFrame() {
      frame = undefined;
    },
  };
  for (const [key, value] of Object.entries(globals))
    Object.defineProperty(globalThis, key, { value, configurable: true });
  const tick = (milliseconds) => {
    now += milliseconds;
    const callback = frame;
    frame = undefined;
    callback?.(now);
  };
  const key = (type, value, repeat = false) => {
    const event = new Event(type, { cancelable: true });
    Object.assign(event, { key: value, code: value, repeat });
    windowMock.dispatchEvent(event);
    return event;
  };
  try {
    const actions = [];
    const links = [];
    unsubscribe = subscribeInput(
      (action) => actions.push(action),
      (linked, count) => links.push([linked, count]),
    );
    assert.equal(key("keydown", "ArrowRight").defaultPrevented, true);
    key("keydown", "ArrowRight", true);
    assert.deepEqual(actions, ["RIGHT"]);
    tick(399);
    assert.deepEqual(actions, ["RIGHT"]);
    tick(1);
    assert.deepEqual(actions, ["RIGHT", "RIGHT"]);
    key("keyup", "ArrowRight");
    tick(200);
    assert.equal(actions.length, 2);
    key("keydown", "Enter");
    tick(1000);
    assert.equal(actions.filter((action) => action === "A").length, 1);
    key("keyup", "Enter");
    key("keydown", "Enter");
    key("keyup", "Enter");
    assert.equal(actions.filter((action) => action === "A").length, 2);
    for (const [value, expected] of [
      ["Escape", "B"],
      ["Backspace", "B"],
      ["Q", "LB"],
      ["e", "RB"],
      ["p", "MENU"],
      ["x", "X"],
      ["y", "Y"],
    ]) {
      key("keydown", value);
      key("keyup", value);
      assert.equal(actions.at(-1), expected);
    }
    assert.equal(key("keydown", "Tab").defaultPrevented, true);
    browserPad.buttons[0].pressed = true;
    tick(16);
    assert.equal(actions.at(-1), "A");
    const countBeforeHold = actions.length;
    tick(900);
    assert.equal(actions.length, countBeforeHold);
    browserPad.buttons[0].pressed = false;
    browserPad.axes[0] = 0.6;
    tick(16);
    assert.equal(actions.at(-1), "RIGHT");
    browserPad.axes[0] = 0.4;
    const countBeforeHysteresis = actions.length;
    tick(16);
    assert.equal(actions.length, countBeforeHysteresis);
    browserPad.axes[0] = 0;
    tick(16);
    onLink(true, 2);
    browserPad.buttons[1].pressed = true;
    const countBeforeOverride = actions.length;
    tick(1000);
    assert.equal(
      actions.length,
      countBeforeOverride,
      "browser pads are ignored when the external source is linked",
    );
    onPad("A", true);
    onPad("A", true);
    tick(1000);
    assert.equal(
      actions.length,
      countBeforeOverride + 1,
      "held A never confirms a dangerous action twice",
    );
    onPad("A", false);
    onPad("A", true);
    onPad("A", false);
    assert.equal(actions.length, countBeforeOverride + 2);
    onPad("LEFT", true);
    tick(400);
    assert.deepEqual(actions.slice(-2), ["LEFT", "LEFT"]);
    onPad("LEFT", false);
    onLink(false, 0);
    tick(16);
    assert.equal(actions.at(-1), "B", "browser input resumes after external disconnection");
    assert.ok(links.some(([linked, count]) => linked && count === 2));
    unsubscribe();
    unsubscribe = undefined;
    assert.equal(removed, 2);
    assert.equal(frame, undefined);
    const finalCount = actions.length;
    onPad("A", true);
    key("keydown", "Enter");
    assert.equal(actions.length, finalCount);
  } finally {
    unsubscribe?.();
    for (const [key, descriptor] of Object.entries(original)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
