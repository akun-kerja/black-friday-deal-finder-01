[![make.fun](https://make.fun/badge.svg)](https://make.fun)
[![black-friday-deal-finder-01](https://make.fun/bounty/black-friday-deal-finder-01/badge.svg)](https://make.fun/bounty/black-friday-deal-finder-01)
[![Deal Beacon](https://make.fun/bounty/black-friday-deal-finder-01/entry.svg)](https://make.fun/bounty/black-friday-deal-finder-01)

# Deal Beacon — Black Friday deal finder

A static deal finder for Black Friday and Cyber Monday 2026: 56 deals from
9 stores, each price read in a deals source on 28 Nov 2026, with a straight
verdict on whether it is really a deal (new low or strong price, with the
evidence). Search, category pills, store and minimum-discount filters, and
sorting by biggest discount, biggest saving, lowest price or new lows first.
The same product listed at two stores is compared on its deal page.

Serve it locally with `node serve.ts` and open http://localhost:8080.

Check the hand-in the way the grader does:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — run it twice into two
directories and compare; both runs must write the same bytes.

Entry for the make.fun bounty:
https://make.fun/bounty/black-friday-deal-finder-01
