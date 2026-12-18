# Extraction control. A reference number is missing or duplicated

A known public order number should appear exactly once on the supplier copy. What if it appears twice, or the reference label is gone? Zero matches for both identifiers can mean a failed extraction. Duplicate hits can mean the wrong field, repeated text objects or a second copy behind the mask.

Count whole tokens for the target and positive control separately. The source and overlay each yield MATCH-8042 once. The regenerated page yields zero. SAFE-117 must survive once on every test page. If the expected count is zero or two instead of one, treat a negative result as inconclusive. Keep any confirmed positive hit and report the failed check alongside it.

Choose a different, non-sensitive marker that you expect to find exactly once. A working marker cannot exclude selective extraction errors.
