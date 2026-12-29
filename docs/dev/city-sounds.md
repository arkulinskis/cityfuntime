# Where the city sounds come from

Made by [tools/city_sounds.py](../../tools/city_sounds.py), played by `theme/assets/cft-city.js`, served from the folder vo/cftcity1 on the
media address. All recordings are from Wikimedia Commons (`commons.wikimedia.org/wiki/File:<name>`), cut, evened out and looped.
The ones that ask for a credit have it in the game under Settings; the edited metro clip stays under CC BY-SA 4.0.

| Sound | Original file | By | Licence |
|---|---|---|---|
| `far` | 184809 qubodup first-day-of-urban-spring-in-berlin-2013-04-14.flac | qubodup | CC0 |
| `birds` | Birds forest.ogg | Barracuda1983 | public domain |
| `rainfall` | Rain (1).ogg | ezwa | public domain |
| `thunder` | Tonitrus.ogg, Thunder and rain on a v.ogg | Mysid, ezwa | public domain |
| `fountain`, `river` | Fountain in toulouse.ogg | aldor | public domain |
| `fire`, `sizzle` | Dry grass burning in open fireplace.ogg | ezwa | public domain |
| `works` | Construction.ogg | Dsw4 | public domain |
| `coo` | Wood pigeon call 128.ogg | Crunchysaviour | public domain |
| `crash` (the thud) | Explosion-LS100155.ogg | Fg2 | public domain |
| `metro` | Arrivée et départ d'une rame MP 05.ogg | Litlok | CC BY-SA 4.0 |
| `horn`, `bushorn` | WWS CITROEN2CV6Charlestonhorn.ogg, WWS CityBusMANSG220horn.ogg | Work With Sounds / Technical Museum of Slovenia | CC BY 4.0 |
| `glass`, `crash` (the glass), `metal` | Glass breaking 3 (Gravity Sound).wav, Metal pole hit 2 (Gravity Sound).wav | Gravity Sound | CC BY 4.0 |

`crowd` is our own street voices laid over each other. Everything else is made from noise and tones in the script.

Dogs don't bark yet: no good recording at hand and a made one did not sound like a dog. To add one: a recipe for it in the script, its line in
`D.CITY_CLIPS`, and a `S.play('dog', ...)` for `W.life.peds` with a `.dog` in `now()`.
