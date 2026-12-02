# Round 18: kos-remote --tv (YouTube) turns the controller into a TV remote
# (run: python launcher/tests/test_kos_remote_tv.py). evdev is faked, so this
# runs on any computer.
import importlib.machinery
import importlib.util
import os
import sys
import types


class Codes:
    """Every evdev name becomes its own number."""

    def __init__(self):
        self.names = {}

    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)
        return self.names.setdefault(name, len(self.names) + 1)


e = Codes()
fake = types.ModuleType("evdev")
fake.ecodes = e
fake.UInput = object
sys.modules["evdev"] = fake
sys.modules.setdefault("fcntl", types.ModuleType("fcntl"))  # Linux only, not used here

path = os.path.join(os.path.dirname(__file__), "..", "..", "system_files", "usr", "libexec", "kos-remote")
loader = importlib.machinery.SourceFileLoader("kos_remote", path)
spec = importlib.util.spec_from_loader("kos_remote", loader)
remote_mod = importlib.util.module_from_spec(spec)
loader.exec_module(remote_mod)


class Out:
    def __init__(self):
        self.events = []

    def write(self, kind, code, value):
        self.events.append((kind, code, value))

    def syn(self):
        pass


def taps(out):
    """Keys pressed down, in order."""
    return [code for kind, code, value in out.events if kind == e.EV_KEY and value == 1]


now = [0.0]
out = Out()
r = remote_mod.Remote(out, clock=lambda: now[0], tv=True)

r.button(e.BTN_SOUTH, 1)
r.button(e.BTN_SOUTH, 0)
assert taps(out) == [e.KEY_ENTER], taps(out)  # A = Enter, no mouse click

out.events.clear()
r.button(e.BTN_EAST, 1)
r.button(e.BTN_EAST, 0)
assert taps(out) == [e.KEY_ESC], taps(out)  # B tap = back

out.events.clear()
r.axis("pad", e.ABS_X, 32767, -32768, 32767)  # stick right
r.tick(0.008)
r.tick(0.008)
assert taps(out) == [e.KEY_RIGHT], taps(out)  # one arrow, no pointer move
assert not [ev for ev in out.events if ev[0] == e.EV_REL]
now[0] += remote_mod.REPEAT_DELAY + 0.01
r.tick(0.008)
assert taps(out) == [e.KEY_RIGHT, e.KEY_RIGHT]  # held: repeats
r.axis("pad", e.ABS_X, 0, -32768, 32767)
r.tick(0.008)
assert r.stick_dir is None

out.events.clear()
now[0] += 1
r.button(e.BTN_EAST, 1)
now[0] += remote_mod.HOLD_CLOSE + 0.01
r.tick(0.008)
assert taps(out) == [e.KEY_LEFTCTRL, e.KEY_LEFTSHIFT, e.KEY_W]  # hold B = close

# without --tv nothing changed: A clicks, the stick moves the pointer
out2 = Out()
pointer = remote_mod.Remote(out2, clock=lambda: 0.0)
pointer.button(e.BTN_SOUTH, 1)
assert (e.EV_KEY, e.BTN_LEFT, 1) in out2.events
pointer.axis("pad", e.ABS_X, 32767, -32768, 32767)
pointer.tick(0.1)
assert [ev for ev in out2.events if ev[0] == e.EV_REL]
print("ok")
