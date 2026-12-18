# Raster coordinates. Check pixel coverage and mask boundaries

Does the opaque black rectangle cover the entire area? Count every black pixel and compare the edges. A page uses points from the lower left. A rendered image uses pixels from the upper left. With no rotation, render a 432 by 288 point page at scale two to get an 864 by 576 canvas.

For a box at (32, 110) measuring 170 by 40 points, the first row is 576 minus twice the sum of 110 and 40. Check columns 64 through 403 and rows 276 through 355 inclusive. All 27,200 pixels need zero red, green and blue with full alpha. The source should show visible ink inside this region.

Compare RGBA bytes outside the mask against the source. A shifted edge or clipped neighboring field matters even when the center is solid. The two covered pages should have zero differing pixels across the whole image.
