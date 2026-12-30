# cft-cinema.js: `G.cinema`, the cinemas (2026-12-29)

Every place of kind `cinema` (OpenStreetMap cinemas and theatres; one is made up in a 2 km block that has none) has a marquee, its own
icon on both maps (`paint: icon`), a row in the map's list, and E at the door opens the ticket window: film A, B or C, who comes along.
Words, films and numbers: `DATA` at the end of the file (`D.CINEMA`). State: `save.cinema = {n, seen, at, made}`.

- The first visit is free, then the price of the item `movie` per person.
- A visit counts from 60 seconds watched (`D.CINEMA.min`): counters `films`, `buy_movie`, `filmdates`, `samfilm`, `dates`. Leaving early
  remembers the second (`at`). A film that does not load gives the money back.
- Who can come: partner, sweethearts (`F.filmDate`), friends. A walking date that reaches a cinema waits for you to go in.
- Keys: Space pause, C view, P popcorn, H cuddle (dates), left / right 10 seconds, up / down loudness, Esc leave.
- Loudness is its own slider (`film` in cft-volume.js).

## The films

The user's own films, from the blender-studio folder next to this app (chamber, final) (1080p, picture 1920 x 960 between black bars: `crop`). In the
game: 480p on the media server, `films/cft/<name>-<hash>.mp4`. Credits: the ticket window (`credits`), from chamber/CREDITS.txt.

A new film:

```
ffmpeg -i film.mp4 -vf scale=854:480:flags=lanczos -c:v libx264 -preset slow -crf 21 -maxrate 1300k -bufsize 2600k -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart out.mp4
```

Name it `<name>-<first 8 of its sha256>.mp4`, put it in `APP_MAKER/media/public/films/cft/`, run `python r2_deploy.py --only=films/cft/` in
`APP_MAKER/media`, add a 400 x 600 picture `cft-film-<id>.jpg` and a row in `DATA.films`. The ticket window has room for three posters a row.

Tests: `game_test.py --cinema` (cinematest.js, plays the real films, needs the internet); pictures: `CFT_GPU=1 game_test.py --cinemashots`.
