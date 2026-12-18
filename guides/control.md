# Extraction control for a missing result

Treat SAFE-117 as a positive control. The generator writes this label once in the right-hand field of every page. Reopen each saved file from bytes. Collect the text items for page one, join the strings with spaces, and count both identifiers separately with whole-token matching.

Expected pairs in target, control order are source (1, 1), overlay (1, 1), removed (0, 1). A pair of zeros in the last row makes the test inconclusive. First check that the parser opened the intended fixture and produced the control field. Also reject a missing target in the source or overlay. Those cases would undermine the comparison even if all three control counts were correct.

This control detects an empty readback. It cannot rule out selective extraction errors. A real document may split one identifier across items, encode it differently or preserve a copy in an unrelated object.
