# Round 13c: the nmcli line parser (run: python launcher/tests/test_helper_parse.py)
import importlib.util
import os

spec = importlib.util.spec_from_file_location(
    "helper", os.path.join(os.path.dirname(__file__), "..", "kos-home-helper.py"))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)

assert helper.nm_fields("*:Ev Ağı:72:WPA2") == ["*", "Ev Ağı", "72", "WPA2"]
assert helper.nm_fields(r" :a\:b:40:") == [" ", "a:b", "40", ""]
assert helper.nm_fields(r"x\\y") == ["x\\y"]
assert helper.BT_MAC.match("AA:BB:CC:00:11:22")
assert not helper.BT_MAC.match("AA:BB:CC:00:11:22; rm -rf")
assert not helper.BT_MAC.match("AA:BB:CC:00:11:22\n")
print("ok")
