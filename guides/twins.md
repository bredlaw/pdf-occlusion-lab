# Visual twins with different text

Question: Can the picture of a black rectangle tell us whether a PDF still yields the covered identifier?

Use the three synthetic controls supplied with PDF Occlusion Lab. First open source.pdf and locate MATCH-8042 in the left field. Next open overlay.pdf and removed.pdf side by side. Both show the same black rectangle. Predict which copy will return the target before running an extractor.

In overlay.pdf the writer paints over the original text operation. In removed.pdf the writer omits that operation while assembling a new page. Both keep the right-hand field. The expected result is one MATCH-8042 hit in the source and overlay, zero in the removed copy. A rendered pixel comparison alone cannot distinguish these construction histories.

Report the extractor and the exact files tested. This small counterexample explains why a screenshot is insufficient evidence of text removal. It provides no assurance about a different PDF.
