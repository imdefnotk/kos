# Haberler (round 27): Steam deals, Epic free games and Steam news, from
# answers shaped like the real ones (run: python launcher/tests/test_news.py).
import importlib.util
import os

spec = importlib.util.spec_from_file_location(
    "helper", os.path.join(os.path.dirname(__file__), "..", "kos-home-helper.py"))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)

deals = helper.steam_deals({"specials": {"items": [
    {"id": 10, "name": "A", "discounted": True, "discount_percent": 75, "final_price": 1499, "original_price": 5999,
     "currency": "USD", "header_image": "https://x/a.jpg"},
    {"id": 10, "name": "A again", "discounted": True},  # the same game twice: once
    {"id": 11, "name": "Not on sale", "discounted": False},
    "junk",
]}})
assert [d["name"] for d in deals] == ["A"], deals
assert deals[0]["price"] == 14.99 and deals[0]["oldPrice"] == 59.99 and deals[0]["discount"] == 75
assert helper.steam_deals(None) == [] and helper.steam_deals({"specials": None}) == []

offer = lambda start, end, pct=0: {"promotionalOffers": [  # noqa: E731
    {"startDate": start, "endDate": end, "discountSetting": {"discountPercentage": pct}}]}
now = helper._iso_time("2026-12-03T12:00:00.000Z")
free = helper.epic_free({"data": {"Catalog": {"searchStore": {"elements": [
    {"title": "Now", "productSlug": "now-game", "keyImages": [{"type": "OfferImageWide", "url": "https://x/w.jpg"}],
     "promotions": {"promotionalOffers": [offer("2026-12-01T16:00:00.000Z", "2026-12-08T16:00:00.000Z")]}},
    {"title": "Next", "catalogNs": {"mappings": [{"pageSlug": "next-game"}]},
     "promotions": {"upcomingPromotionalOffers": [offer("2026-12-08T16:00:00.000Z", "2026-12-15T16:00:00.000Z")]}},
    {"title": "Half price", "promotions": {"promotionalOffers": [
        offer("2026-12-01T16:00:00.000Z", "2026-12-08T16:00:00.000Z", 50)]}},
    {"title": "Over", "promotions": {"promotionalOffers": [offer("2026-11-01T16:00:00.000Z", "2026-11-08T16:00:00.000Z")]}},
    {"title": "No promotions", "promotions": None},
]}}}}, now=now)
assert [(g["name"], g["when"]) for g in free] == [("Now", "now"), ("Next", "soon")], free
assert free[0]["url"] == "https://store.epicgames.com/tr/p/now-game" and free[0]["image"] == "https://x/w.jpg"
assert free[1]["url"] == "https://store.epicgames.com/tr/p/next-game"
assert helper.epic_free({}) == []

news = helper.steam_updates(374320, "Dark Souls III", {"appnews": {"newsitems": [
    {"title": "Patch 1.2", "feed_type": 1, "date": 5, "url": "https://store.steampowered.com/news/1",
     "contents": "[h1]Fixes[/h1] <p>Boss &amp; camera</p> {STEAM_CLAN_IMAGE}/abc.png [list][*]Faster load[/list]"},
    {"title": "A press article", "feed_type": 0, "date": 6},
]}})
assert len(news) == 1 and news[0]["text"] == "Fixes Boss & camera Faster load", news
assert helper.news_text("word " * 100, limit=20) == "word word word word..."

# Only Steam numbers and Steam / Epic pages can be opened
assert not helper.open_news("steam", "10") and not helper.open_news("steam", True)
assert not helper.open_news("page", "https://evil.example/store.epicgames.com")
assert not helper.open_news("page", "http://store.epicgames.com/tr/p/x")  # https only
assert not helper.open_news("page", "https://store.epicgames.com.evil.example/x")
print("ok")
