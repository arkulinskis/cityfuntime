# The Runaway Book: whose characters are these?

Checked on 2026-12-28 for the United States, Canada and the European Union (plus the UK). This is a careful reading of public sources, not a lawyer's opinion.

How the game stays on the safe side, for everybody below:
- the figures are our own designs, built in code (`theme/assets/cft-tale.js`); no drawing, film still or doll was copied
- every word they say is ours; no text was copied from a book
- names are used only for the character in the story, never in the game's title, logo, icon or shop

| Character | Author, died | US | Canada | EU | Verdict |
|---|---|---|---|---|---|
| Alice | Lewis Carroll, 1898 | free | free | free | OK |
| Sherlock Holmes | Arthur Conan Doyle, 1930 | free, all stories since 1 Jan 2023 | free | free (life + 70 ended 2000; Spain, life + 80, 2010) | OK |
| Mr. Toad | Kenneth Grahame, 1932 (book 1908) | free | free | free (Spain since 2013) | OK |
| Tin Woodman | L. Frank Baum, 1919 (book 1900) | free | free | free | OK |
| Pinocchio | Carlo Collodi, 1890 | free | free | free | OK |
| Don Quixote | Miguel de Cervantes, 1616 | free | free | free | OK |
| Baba Yaga | folk tale, no author | free | free | free | OK |
| **Winnie-the-Pooh** | A. A. Milne, 1956 (book 1926) | free since 1 Jan 2022 | free since 2007 | **free from 1 Jan 2027 in life + 70 countries; Spain doubtful until 1 Jan 2037** | **held back on the live address until 1 Jan 2027, see below** |

## What is NOT free, and what we did about it
- **Winnie-the-Pooh.** Three separate things:
  - *The text*: Milne died on 31 January 1956, so the book becomes free in the UK and most of the EU on 1 January 2027. The game hides him on `cityfuntime.com`, `cityfuntime.arvifun.com` and `city-fun-time.anvil.app` until that day, by itself (`LATER` in `cft-tale-data.js`). In tests and on other addresses he is already there. The last battle does not need him while he is hidden.
  - *Spain*: Spanish law gives 80 years to authors who died before 7 December 1987, and Spain's Supreme Court applied that to G. K. Chesterton, an English author. By the same reasoning Milne would be protected there until the end of 2036. This is the one real doubt left, so since 2026-12-28 the live game hides him on devices set to a Spanish time zone until 2037 (`THERE` in `cft-tale-data.js`). To take him out everywhere for good, set `LATER.pooh` to a date in 2037 (or `Infinity`).
  - *The pictures*: E. H. Shepard died in 1976, so his drawings are protected in the EU and UK until the end of 2046. Disney owns its own version (the red shirt, the yellow bear) and holds trademarks on the name for goods. Ours is a mended brown corduroy bear with a green scarf, one button eye and a clay pot; no red shirt, no bees-and-balloon scene, no quotations. The name is written with hyphens, as on the 1926 book, and is not used to promote the game.
- **Alice.** Disney's 1951 look (blue dress, black bow) is theirs. Ours wears yellow with a blue ribbon and striped stockings.
- **Tin Woodman.** The 1939 film's look belongs to Warner Bros. (Warner Bros. v. X One X, 8th Circuit, 2011). Ours is a clay-like barrel with rivets, rust and a heart behind a little door. No ruby slippers, no film lines, no other film character.
- **Mr. Toad.** Shepard's 1931 drawings are protected until the end of 2046, and Disney has its own Toad. Ours has a driving coat, goggles on a cap and a red scarf, which are in Grahame's text.
- **Pinocchio.** Disney's 1940 design (yellow hat with a feather, gloves, blue bow) is theirs. Ours wears what Collodi wrote: a suit of flowered paper, shoes of bark, a cap of bread. The "shark" joke is Collodi's: in the book it is a dogfish, not a whale.
- **Sherlock Holmes.** The estate holds trademarks for goods. We only name the character.
- **Baba Yaga.** The look named "Deep forest" leans on the general manner of old Russian book pictures (Ivan Bilibin died in 1942, so his work is free in life + 70 countries); no picture was copied.

## Looked at and left out
- **Peter Pan**: free by age, but the Great Ormond Street Hospital has a special, permanent right in the UK.
- **Dorothy and the ruby slippers**: the book's shoes are silver; the red ones are the film's. We use neither.

## Sources
- UK Intellectual Property Office on Pooh: https://ipo.blog.gov.uk/2025/03/06/a-bear-of-very-little-copyright-winnie-the-poohs-journey-into-the-public-domain/
- Duke University, Public Domain Day 2022 (Pooh in the US): https://web.law.duke.edu/cspd/publicdomainday/2022/bcvpd/
- Pooh and trademarks: https://copyright.nova.edu/pooh-trademark/
- Spain, the Chesterton judgment: https://legalblogs.wolterskluwer.com/copyright-blog/chestertons-work-still-alive-in-spain/ and https://en.wikipedia.org/wiki/Copyright_law_of_Spain
- Sherlock Holmes in the US: https://www.pbs.org/newshour/arts/sherlock-holmes-classic-tales-and-songs-enter-public-domain-in-2023
- Oz books and the film: https://en.wikipedia.org/wiki/Copyright_status_of_The_Wonderful_Wizard_of_Oz_and_related_works_in_the_United_States
- The Wind in the Willows: https://www.gutenberg.org/ebooks/289 · Pinocchio: https://www.gutenberg.org/ebooks/52484
