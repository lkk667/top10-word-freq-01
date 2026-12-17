# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/lkk667/top10-word-freq-01/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/lkk667/top10-word-freq-01/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

An entry for the [make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636):
given a text of lowercase `a-z` words separated by whitespace, write the
ten most frequent words with their counts, highest count first and ties
in ascending byte order.

## How it works

`main.ts` (plain JavaScript, Node 22 standard library only) makes one
pass over the raw input buffer. A word is a maximal run of bytes in
`[97, 122]`; every other byte is a separator, so spaces, tabs, CRs and
LFs in any mixture or run are handled the same way, including a final
word with no trailing whitespace.

Counting uses a custom open-addressing hash table over typed arrays:

- Words of up to six letters pack exactly into 30 bits (five bits per
  letter), so the packed value is the key and a repeat hit needs no
  byte-by-byte comparison.
- Longer words roll a multiply hash seeded from that pack, and every
  hash hit is verified byte for byte, so collisions — including the
  engineered ones for common 32-bit hashes — can never merge two
  different words. Long words sharing a prefix of thousands of letters
  still separate.
- The table starts small for cache friendliness and doubles when the
  load passes three quarters, so texts with tens of thousands of
  distinct words stay fast without preallocating for the worst case.

Selection keeps the best ten slots sorted by count descending, then by
word in ascending byte order (a prefix word before the word it
prefixes). Candidates that cannot beat the current tenth place are
skipped immediately; equal counts must win the byte-order comparison,
which resolves ties at the tenth place exactly.

## Run

The grader mounts one case at `/input/<id>.in`; the program writes
`/output/<id>.out`, one `word count` line per answer word (fewer than
ten lines when the text has fewer distinct words). For local testing,
pass explicit paths instead:

```sh
node main.ts input.txt output.txt
```

## License

MIT — see [LICENSE](LICENSE).
