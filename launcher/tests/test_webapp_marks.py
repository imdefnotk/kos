# Web apps a Steam tile started are seen too (run: python launcher/tests/test_webapp_marks.py).
# kos-webapp writes $XDG_RUNTIME_DIR/kos-webapps/<id>; /proc is faked here.
import importlib.util
import os
import tempfile
import time

spec = importlib.util.spec_from_file_location(
    "helper", os.path.join(os.path.dirname(__file__), "..", "kos-home-helper.py"))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)

CHROME = [b"/usr/bin/flatpak", b"run", b"com.google.Chrome", b"--app=https://www.netflix.com"]
procs = {111: CHROME, 222: [b"/usr/bin/bash"], 333: CHROME}
helper._proc_cmdline = lambda pid: procs.get(int(pid), [])

with tempfile.TemporaryDirectory() as run_dir:
    os.environ["XDG_RUNTIME_DIR"] = run_dir
    marks = os.path.join(run_dir, "kos-webapps")
    os.makedirs(marks)

    def mark(name, text, age):
        path = os.path.join(marks, name)
        with open(path, "w") as f:
            f.write(text)
        when = time.time() - age
        os.utime(path, (when, when))

    mark("netflix", "111\n", 60)
    mark("youtube", "333\n", 5)       # newer: first in the list
    mark("hbomax", "222\n", 10)       # the number now belongs to another program
    mark("browser", "not a number", 1)
    mark("unknown", "111\n", 1)       # not a K.OS web app

    found = helper.webapp_marks()
    assert set(found) == {"netflix", "youtube"}, found
    assert not os.path.exists(os.path.join(marks, "hbomax"))  # stale file removed

    assert [w["id"] for w in helper.open_webapps()] == ["youtube", "netflix"]

    # closing a tile-started app goes through Steam's game close
    helper.running_steam_games = lambda: {3000000001: [900]}
    helper._children_map = lambda: {900: [950], 950: [111]}
    closed = []
    helper.close_steam_game = lambda appid: closed.append(appid) or True
    assert helper.steam_appid_of(111) == 3000000001
    assert helper.steam_appid_of(333) is None
    assert helper.close_webapp("netflix") and closed == [3000000001]
    assert not helper.close_webapp("hbomax")
print("ok")
