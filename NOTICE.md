# Dictionary data notices

The shared lexicon in `src/data/palindrome-lexicon.txt` powers both palindrome
and anagram matching. The supplemental palindrome list in
`src/data/palindrome-supplement.txt` fills gaps in that lexicon. Both are
derived from the following free resources.

## Open English WordNet 2025

Open English WordNet is derived from Princeton WordNet and is released under the
Creative Commons Attribution 4.0 International License (CC BY 4.0).

- Source: https://en-word.net/
- License: https://creativecommons.org/licenses/by/4.0/
- Copyright (c) 2019-present, The Open English WordNet Team.
- Princeton WordNet: https://wordnet.princeton.edu/

Changes made for this project: only lowercase single-word and space-separated
phrase entries were retained; entries containing digits, punctuation, hyphens,
apostrophes or uppercase letters were omitted; one-letter and selected
two-letter entries were filtered; the retained entries were combined with the
English Open Word List and sorted.

## Wiktionary English palindromes

The supplemental list in `src/data/palindrome-supplement.txt` is extracted from
the Words section of Wiktionary's Appendix:English palindromes. It is used for
single-word palindromes that the other sources do not contain.

- Source: https://en.wiktionary.org/wiki/Appendix:English_palindromes
- License: Creative Commons Attribution-ShareAlike 4.0 International
  (CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/
- Copyright: Wiktionary contributors, Wikimedia Foundation.

Changes made for this project: only the linked headword of each Words-section
entry was read; entries were lowercased, restricted to single words containing
only `a`-`z`, and limited to those absent from the main lexicon. The extracted
list is sorted. It is distributed under CC BY-SA 4.0; the main lexicon remains
under the notices below.

## Webster's Second International word list

The supplemental anagram word list in `public/anagram-words.txt` comes from
the dwyl/english-words collection, which is derived from Webster's Second
International Dictionary (1934). That collection is released into the public
domain under the Unlicense.

- Source: https://github.com/dwyl/english-words
- License: The Unlicense (public domain dedication),
  https://unlicense.org/

Changes made for this project: only words of 3 to 24 letters containing only
`a`-`z` were kept; words already present in the other sources were removed; the
remaining words were sorted. This list feeds anagram matching only, so the
palindrome results keep using the lexicon above.

## English Open Word List / UK Advanced Cryptics Dictionary

The English Open Word List (EOWL) was developed by Ken Loge and is almost
entirely derived from the UK Advanced Cryptics Dictionary (UKACD) Version 1.6 by
J Ross Beresford.

Source: https://github.com/kloge/The-English-Open-Word-List

The UKACD licensing information, included verbatim as required:

```
The “English Open Word List” (EOWL) was developed by Ken Loge, but is
almost entirely derived from the “UK Advanced Cryptics Dictionary”
(UKACD) Version 1.6, by J Ross Beresford. The original copyright
document for the UKACD can be found here.

As a developer of word games or spelling checkers you may find few
public domain word lists available that are well-maintained and
thorough. The “UK Advanced Cryptics Dictionary” is an excellent and
comprehensive word list, but it isn’t particularly well-suited for
certain Scrabble™ style computer word games. I created the EOWL for this
purpose.

The EOWL currently contains about 128,985 words. To make EOWL more
usable for computer word games all words longer than 10 letters were
removed from the UKACD source list, and all proper nouns and words
requiring diacritical symbols, hyphens, and apostrophes were removed.
This makes it much like the standard ENABLE word list, but EOWL is
somewhat smaller (by 44,000 words or so) since it contains no words
longer than 10 characters. I separated the original single word list
document into 26 individual files to make it easier to work with and
added select words from the “Scrabble™ Players Dictionary, Third
Edition™ 1995, ISBN 0-87779-220-8.”

The current distribution of words for each letter in EOWL is listed
below.

A Words - 7,296
B Words - 7,272
C Words - 11,382
D Words - 7,217
E Words - 5,151
F Words - 5,389
G Words - 4,747
H Words - 4,500
I Words - 3,685
J Words - 1,287
K Words - 1,577
L Words - 4,126
M Words - 6,891
N Words - 2,522
O Words - 3,681
P Words - 10,278
Q Words - 720
R Words - 6,794
S Words - 15,917
T Words - 7,289
U Words - 4,425
V Words - 2,364
W Words - 3,147
X Words - 122
Y Words - 608
Z Words - 624

Total Words: 128,985

DIFFERENCES BETWEEN UKACD & EOWL:

UK Advanced Cryptics Dictionary (UKACD):

- Some entries are more than one word in length. - Some entries include
words longer than 10 letters. - Diacritics from other languages are
largely intact. - Proper nouns are included in the list. - Hyphenated
word entries are included in the list.

English Open Word List (EOWL):

- All multiple word entries have been removed. - All words are 10
letters or less in length. - All diacritic symbols have been removed. -
All proper nouns have been removed. - All hyphenated word entries have
been removed.

Note that all files in EOWL are encoded as Unicode (UTF-8), with Unix
style line breaks.

Below, you will find the original licensing information for the “UK
Advanced Cryptics Dictionary.”

UK Advanced Cryptics Dictionary Licensing Information:

Copyright © J Ross Beresford 1993-1999. All Rights Reserved. The
following restriction is placed on the use of this publication: if the
UK Advanced Cryptics Dictionary is used in a software package or
redistributed in any form, the copyright notice must be prominently
displayed and the text of this document must be included verbatim.

There are no other restrictions: I would like to see the list
distributed as widely as possible.
```
