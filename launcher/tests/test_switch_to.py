# Açık uygulamalar (round 22): switch_to finds every process under the game or
# web app, and hands them to KWin (run: python launcher/tests/test_switch_to.py).
import importlib.util
import os

spec = importlib.util.spec_from_file_location(
    "helper", os.path.join(os.path.dirname(__file__), "..", "kos-home-helper.py"))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)

# 10 = Steam's reaper -> 11 -> 12 (the game); 20 = kos-webapp -> 21 -> 22 (Chrome)
helper._children_map = lambda: {10: [11], 11: [12], 20: [21], 21: [22], 1: [10, 20]}
helper.running_steam_games = lambda: {374320: [10]}
helper.webapp_marks = lambda mark_dir=None: {"netflix": (20, 0.0)}
asked = []
real_activate = helper.kwin_activate
helper.kwin_activate = lambda pids: asked.append(set(pids)) or bool(pids)

assert helper.switch_to("game") and asked[-1] == {10, 11, 12}, asked
assert helper.switch_to("netflix") and asked[-1] == {20, 21, 22}, asked
assert not helper.switch_to("spotify") and asked[-1] == set(), asked  # not open
assert not real_activate(set())  # nothing to bring: no KWin call
print("ok")
