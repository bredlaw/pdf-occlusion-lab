# Fragment review. An invoice number is split across lines

A code may be broken into pieces by a line break, extra spaces or a change of font. Case differences and full-width letters can also prevent an exact match. Does joining nearby text runs recover the ID?

Check whole identifiers first. A longer account number is different. For a possible wrapped word, inspect the next runs on the same page. Look for a small gap along the baseline or a return to the same column just below it. Never concatenate separate columns or pages simply because the extractor put them next to each other.

Flag a normalized or reconstructed match for manual review. Chinese labels can touch the digits without a space. Preserve both readings if different parsers disagree. Report the page and evidence class without repeating the sensitive value.
