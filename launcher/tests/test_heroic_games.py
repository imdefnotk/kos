# Round 26: Heroic's installed games in the K.OS list, from a fake Heroic
# folder (run: python launcher/tests/test_heroic_games.py).
import importlib.util
import json
import os
import tempfile

spec = importlib.util.spec_from_file_location(
    "helper", os.path.join(os.path.dirname(__file__), "..", "kos-home-helper.py"))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)


def put(root, rel, data):
    path = os.path.join(root, *rel.split("/"))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f)


with tempfile.TemporaryDirectory() as root:
    helper.HEROIC_PLAYED = os.path.join(root, "played.json")
    put(root, "legendaryConfig/legendary/installed.json", {"Fish": {"title": "Fish"}})
    put(root, "store_cache/legendary_library.json", {"library": [
        {"app_name": "Fish", "title": "Big Fish", "art_square": "https://x/tall.jpg", "art_cover": "https://x/wide.jpg"},
        {"app_name": "Owned", "title": "Not installed", "is_installed": True},  # installed list wins
    ]})
    put(root, "gog_store/installed.json", {"installed": [{"appName": "123"}]})
    put(root, "store_cache/gog_library.json", {"games": [{"app_name": "123", "title": "Gog Game"}, "junk"]})
    put(root, "sideload_apps/library.json", {"games": [{"app_name": "s1", "title": "Mine", "is_installed": True}]})
    games = helper.heroic_games(root)
    names = sorted(g["name"] for g in games)
    assert names == ["Big Fish", "Gog Game", "Mine"], names
    fish = next(g for g in games if g["app"] == "Fish")
    assert fish["appid"] >= helper.HEROIC_BASE and fish["appid"] == helper.heroic_id("legendary", "Fish")
    assert fish["art"]["portrait"] == "https://x/tall.jpg" and fish["art"]["hero"] == "https://x/wide.jpg"
    assert helper.heroic_games(os.path.join(root, "none")) == []  # broken folder: nothing, no error

    # launching remembers when, so the game moves up on Ana Ekran
    started = []
    helper.run_detached = started.append
    helper.launch_heroic(fish)
    assert started[0][-1] == "heroic://launch?appName=Fish&runner=legendary", started
    assert next(g for g in helper.heroic_games(root) if g["app"] == "Fish")["lastPlayed"] > 0
print("ok")
