# Where the pictures come from

Rebuild: `art/bake.sh` (downloads about 330 MB, needs Blender 4.2 and python with numpy, scipy, opencv, pillow). `QUICK=1 art/bake.sh` makes small grainy ones to see that it works.

## hut.webp and hut.json: nine sleepers seen from above

- **Bodies**: MakeHuman base mesh, body targets and rig, https://github.com/makehumancommunity/makehuman (`base.obj`, `targets/`, `rigs/`). Released as **CC0**: see section C of its LICENSE.md and the header of every target file. Changed: targets mixed for nine invented people, eyes closed, posed, one arm shortened to a healed stump, painted skin and loose clothes.
- **Everything else** (blankets, pillows, hair, bunk, guitar, boots, wheelchair, breathing machine, lamp) is made by the scripts in this folder and shares this repository's licence.
- Nobody in the picture is a real person. The people are the invented ones in `data/sleepers/`.
- Approximate: hair, cloth, the wheelchair and the breathing machine are simplified. The moon shines through a window behind the heads that is itself out of the picture.

## mountain.webp and mountain.json: the Weisshorn above Randa, Switzerland

- **Heights**: swissALTI3D, 2 m grid. **Colour of the ground**: SWISSIMAGE 10 cm, 2 m version. Both from the Federal Office of Topography swisstopo, https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices . Free to use, change and sell, but **the source must be named wherever the picture is shown: write `©swisstopo` beside it or in the credits of the page.**
- Changed: the heights are thinned to a 4 m grid, the photograph is darkened and turned towards grey, moonlight, night air and sky are ours.
- Painted, not measured: a dusting of fresh snow on ledges above about 2,650 m (by height and slope only) and which windows are lit. The houses with lit windows were picked out of the aerial photograph by a simple rule for small grey roofs, so a few may be sheds or cars.
- `mountain.json` gives the place in the picture of every 100 m from the valley floor to 4,500 m, found by projecting the real heights through the same camera.
