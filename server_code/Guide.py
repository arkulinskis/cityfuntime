"""The game guide on the website: /guide and /guide/<tab>, one address per tab.

The page itself is theme/assets/guide.js + guide.css + guide-data.json + guide-*.webp. They are written by
Documents/CLAUDE/cft-guide/tools/web.py (source: cft-guide/site), which also fills in VER below. Every tab opens with
its titles only; "View spoilers" shows the rest, and the browser remembers it per tab.
"""
import html

import anvil
import anvil.server

VER = {"js": "0f74771383", "css": "fea6648204", "data": "ae198c4ee9", "img": "81c6b3a64f"}
SITE = "https://cityfuntime.com"
# page: (name in the menu, browser title, description, heading, first line)
TABS = {
    "": ("Welcome", "City Fun Time guide", "The complete guide to City Fun Time: missions, villains, bosses, figments, crews and weapons. Spoilers stay hidden until you ask.",
         "City Fun Time: the complete guide", "Missions, villains, bosses, figments and everything else that can happen on your street."),
    "play": ("How to play", "How to play City Fun Time: controls and fighting", "Controls for keyboard, phone and tablet, how fighting works, what the colours on the ground mean, and how to level up in City Fun Time.",
             "How to play", "Walk, talk, earn, fall in love, and hit things that nobody else can see."),
    "missions": ("Missions", "All missions in City Fun Time", "Every mission in City Fun Time, chapter by chapter: what it needs, what to do and what it gives.",
                 "Missions", "Lines run from a chapter to the ones it opens. Pick a chapter to see its trail."),
    "villains": ("Villains", "Villains and their endings in City Fun Time", "Who runs each corner of the map in City Fun Time, their missions, and the endings you can choose.",
                 "Villains", "Eight corners of the map have a story of their own."),
    "bosses": ("Bosses", "All bosses in City Fun Time and how to beat them", "How to call every boss in City Fun Time, read its routine, open it up and win, and what you keep afterwards.",
               "Bosses", "Bosses come when you overdo it. Break enough of one thing and whoever loves that thing will find you."),
    "figments": ("Figments", "All figments in City Fun Time: weak spots and attacks", "Every figment in City Fun Time with its weak spots, attacks, colours, sizes and rare versions.",
                 "Figments", "Only you can see them. A bin with a grudge, a goose with a schedule, a traffic light that has had enough."),
    "events": ("Weird events", "Weird street events in City Fun Time", "The street events of City Fun Time, from a floor made of lava to one large finger from the sky.",
               "Weird events", "Every two or three minutes the city stops making sense. Nobody else seems to mind."),
    "crews": ("Crews", "Crews and quiz questions in City Fun Time", "The twelve crews that hold the blocks of City Fun Time, their bosses and challenges, and the quizzes.",
              "Crews & quizzes", "Twelve crews hold the city’s blocks. Beat the boss at the crew’s own game and the block is yours."),
    "weapons": ("Weapons", "Weapons, powers and talents in City Fun Time", "Everything you can hit a figment with in City Fun Time, plus elements, odd cans and talents.",
                "Weapons & powers", "Nothing here is a real weapon. That has never stopped anybody."),
    "people": ("People & love", "People, friends and love in City Fun Time", "Who gives missions in City Fun Time, what they like, what a friend is good for, and how to marry.",
               "People & love", "Everybody has a name, a favourite thing and an opinion about your trumpet."),
    "money": ("Tower & parades", "The Tower and the parades in City Fun Time", "What to do with a lot of money in City Fun Time: a tower with a floor for every achievement, and parades.",
              "The Tower & parades", "Two things to do with a lot of money."),
    "city": ("City life", "Homes, shops, businesses and rides in City Fun Time", "Homes, the bank, businesses, rides, jobs, clubs, films, rooftops and shops in City Fun Time.",
             "City life", "Homes, businesses, rides, shops, clubs, films, rooftops and mini-games."),
    "collect": ("Collections", "Creatures, stickers and achievements in City Fun Time", "The creature Dex, sticker sets, loot, factions and every achievement in City Fun Time.",
                "Collections", "Creatures, stickers, achievements, five factions and loot."),
}
PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>%(title)s</title>
<meta name="description" content="%(desc)s"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="canonical" href="%(site)s%(path)s"><meta name="theme-color" content="#6b4eff">
<meta property="og:type" content="article"><meta property="og:site_name" content="City Fun Time"><meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s"><meta property="og:url" content="%(site)s%(path)s">
<meta property="og:image" content="%(site)s/_/theme/og-image.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/_/theme/icon.svg"><link rel="apple-touch-icon" href="/_/theme/icon-180.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&amp;family=Nunito:ital,wght@0,400;0,700;1,400&amp;display=swap">
<link rel="stylesheet" href="/_/theme/guide.css?v=%(css)s"></head><body>
<header class="top"><div class="bar"><a class="home" href="/" aria-label="City Fun Time home"><img src="/_/theme/icon.svg" alt="" width="34" height="34"></a><a href="/guide">Guide</a><input id="q" type="search" placeholder="Search the guide" aria-label="Search the guide" autocomplete="off"><a class="play" href="/#play">Play</a></div>
<nav id="nav" aria-label="Chapters">%(nav)s</nav></header>
<main id="main" tabindex="-1" style="outline:0"><h1>%(h1)s</h1><p class="lead">%(lead)s</p><p id="wait">Loading this page of the guide...</p><noscript><p>The guide needs JavaScript.</p></noscript></main>
<footer>Every tab shows only its titles until you press View spoilers. General quiz questions come from the <a href="https://opentdb.com">Open Trivia Database</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. <a href="/">Play City Fun Time</a> &middot; <a href="/about">About</a></footer>
<script>window.GUIDE={v:"%(img)s",data:"/_/theme/guide-data.json?v=%(data)s",t:%(titles)s}</script>
<script src="/_/theme/guide.js?v=%(js)s"></script></body></html>"""


def path(k):
    return "/guide" + ("/" + k if k else "")


def page_html(k):
    """One tab as HTML: its own title, heading and menu for search engines; guide.js fills in the rest."""
    import json
    e, (_n, title, desc, h1, lead) = html.escape, TABS[k]
    nav = "".join('<a href="%s"%s>%s</a>' % (path(t), ' aria-current="page"' if t == k else "", e(v[0])) for t, v in TABS.items())
    titles = json.dumps({t or "home": v[1] for t, v in TABS.items()}, ensure_ascii=False).replace("</", "<\\/")
    return PAGE % dict(VER, title=e(title), desc=e(desc), h1=e(h1), lead=e(lead), nav=nav, titles=titles, site=SITE, path=path(k))


def _add(k):
    def guide_page(**_params):
        return anvil.server.HttpResponse(200, anvil.BlobMedia("text/html; charset=utf-8", page_html(k).encode("utf-8")),
                                         headers={"Cache-Control": "public, max-age=300"})
    guide_page.__name__ = "guide_page_" + (k or "home")
    anvil.server.route(path(k))(guide_page)


if getattr(anvil.server, "route", None):
    for _k in TABS:
        _add(_k)
