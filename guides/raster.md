# Raster coordinates for the covered field

The synthetic page is 432 by 288 PDF points, without rotation. Its mask starts at (32, 110) from the lower left and measures 170 by 40 points. Render at scale two. The canvas measures 864 by 576 pixels with its origin at the upper left.

Use columns 64 through 403 and rows 276 through 355, inclusive. Compute the first row as 576 minus twice the sum of 110 and 40. Expect 27,200 opaque black pixels in this region on each covered page. Verify that the source contains visible ink in the same region.

Compare all four color channels over the entire overlay and removed canvases. The expected count of unequal pixels is zero. Outside the mask, the source and overlay should also agree. Checking only the rectangle would miss an accidental loss of the right-hand field. Repeat this measurement with the pinned renderer before citing the result.
