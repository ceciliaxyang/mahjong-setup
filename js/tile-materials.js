/* Tile and dice styles, generated from mahjong-setup/design/tile-materials.json by scripts/sync-materials.mjs: edit that file, not this one. */
const TILE_MATERIALS = {
 "_about": [
  "Tile and dice styles shared by the Mahjong projects (Mahjong Setup, Mahjong Coach). This file is the one source:",
  "edit it here, then run `node scripts/sync-materials.mjs` to write js/tile-materials.js (Mahjong Setup's drawing reads",
  "it) and Mahjong Coach's css/tile-materials.css (CSS variables, one block per style). `--check` reports a copy that",
  "has fallen behind. Add a new style by copying a whole entry under `materials` and giving it a new key.",
  "Colours are hex or rgba(). Gradients are lists, top first. 'ombre' stops are [depth, colour] through a tile's",
  "thickness: 0 at its ivory face, 1 at the outside of its green back."
 ],
 "default": "stone",
 "materials": {
  "classic": {
   "name": "Classic",
   "about": "Mahjong Setup's look before translucent stone (Nov 2026): flat bands of colour on the sides, a hairline round the face, a crisp light edge on the green back. Drawn from Mahjong Coach's tiles.",
   "face": {
    "ivory": [
     "#ffffff",
     "#f7f7f5"
    ],
    "hairline": "rgba(0,0,0,.05)",
    "gloss": 0
   },
   "back": {
    "jade": [
     "#127a5b",
     "#0d6649"
    ],
    "gleam": {
     "color": "#b4f0d7",
     "opacity": [
      0.16,
      0.06
     ]
    },
    "edgeCatch": "rgba(190,245,220,.16)"
   },
   "sides": {
    "style": "bands",
    "white": "#dcdcd6",
    "greenFaceUp": "#18744f",
    "rimFaceUp": "#0a4a33",
    "greenFaceDown": "#0b5a40",
    "rimFaceDown": "#c2c2ba"
   },
   "lit": {
    "sideGreen": "#4b8b73",
    "top": [
     "#6fb89c",
     "#5aa58a"
    ]
   },
   "faded": {
    "sideGreen": "#bcd3ca",
    "sideIvory": "#f1f0ec",
    "rim": "#e2e1db",
    "top": [
     "#c9ddd5",
     "#bed4cb"
    ]
   },
   "shadow": {
    "near": "rgba(0,0,0,.06)",
    "far": "rgba(0,0,0,.035)"
   },
   "die": {
    "body": "#cfcdc3",
    "outline": "rgba(0,0,0,.12)",
    "top": [
     "#ffffff",
     "#f6f5f0",
     "#e9e8e1"
    ],
    "topLine": "rgba(0,0,0,.1)",
    "innerRing": "rgba(255,255,255,.9)",
    "near": [
     "#ecebe4",
     "#d3d1c8"
    ],
    "right": [
     "#d9d7ce",
     "#c3c1b7"
    ]
   },
   "pips": {
    "dark": [
     "#000000",
     "#1b1b1b",
     "#5a5a5a"
    ],
    "red": [
     "#9e0d14",
     "#c8141c",
     "#e86a6e"
    ]
   }
  },
  "stone": {
   "name": "Translucent stone",
   "about": "Mahjong Setup's look since Nov 30, 2026: each side one smooth ombre from ivory into green with no line between the layers, each side face its own shade (light from the top left: faces pointing right clearly darker, pointing down a little), a soft two-layer shadow only down and to the right from the tile's base, a sheen on the face. No outlines.",
   "face": {
    "ivory": [
     "#ffffff",
     "#eeede6"
    ],
    "hairline": null,
    "gloss": 0.28
   },
   "back": {
    "jade": [
     "#1d8a64",
     "#0e6347"
    ],
    "gleam": {
     "color": "#b4f0d7",
     "opacity": [
      0.22,
      0.08
     ]
    },
    "edgeCatch": null
   },
   "sides": {
    "style": "ombre",
    "ombre": [
     [
      0,
      "#f1f0e8"
     ],
     [
      0.5,
      "#e4e6dc"
     ],
     [
      0.66,
      "#2f8a63"
     ],
     [
      1,
      "#0c5539"
     ]
    ],
    "shadeToward": "#3c3a30",
    "shadeAmount": [
     0.05,
     0.17
    ],
    "faceShade": {
     "color": "rgba(20,32,26,1)",
     "base": 0.02,
     "pointingRight": 0.08,
     "pointingDown": 0.02
    },
    "wallShade": {
     "bottom": 0.03,
     "right": 0.09
    }
   },
   "lit": {
    "mix": "#ffffff",
    "amount": 0.3,
    "top": [
     "#6fb89c",
     "#5aa58a"
    ]
   },
   "faded": {
    "mix": "#f1f0ec",
    "amount": 0.72,
    "faceShadeScale": 0.3,
    "top": [
     "#c9ddd5",
     "#bed4cb"
    ]
   },
   "shadow": {
    "near": "rgba(40,30,20,.22)",
    "far": "rgba(40,30,20,.09)"
   },
   "die": {
    "body": "#d4d2c8",
    "outline": null,
    "top": [
     "#ffffff",
     "#f6f5f0",
     "#e9e8e1"
    ],
    "topLine": null,
    "innerRing": null,
    "near": [
     "#e9e8e0",
     "#d6d4ca"
    ],
    "right": [
     "#cdcbc0",
     "#b5b2a6"
    ]
   },
   "pips": {
    "dark": [
     "#000000",
     "#1b1b1b",
     "#5a5a5a"
    ],
    "red": [
     "#9e0d14",
     "#c8141c",
     "#e86a6e"
    ]
   }
  },
  "resin": {
   "name": "Jade resin",
   "about": "Tried in the layout lab, Nov 30, 2026: as translucent stone, a glassier jade with a stronger sheen, gentler tops on small tiles. Its page background was blush #f3ece6.",
   "face": {
    "ivory": [
     "#ffffff",
     "#f0f0ea"
    ],
    "hairline": null,
    "gloss": 0.5
   },
   "back": {
    "jade": [
     "#22906a",
     "#0b5c40"
    ],
    "gleam": {
     "color": "#b4f0d7",
     "opacity": [
      0.34,
      0.12
     ]
    },
    "edgeCatch": null,
    "small": {
     "jade": [
      "#178160",
      "#0f6849"
     ],
     "gleamOpacity": [
      0.16,
      0.05
     ]
    }
   },
   "sides": {
    "style": "ombre",
    "ombre": [
     [
      0,
      "#f6f6f1"
     ],
     [
      0.5,
      "#e8ebe4"
     ],
     [
      0.66,
      "#2c8a62"
     ],
     [
      1,
      "#0c5a3d"
     ]
    ],
    "shadeToward": "#4a3a38",
    "shadeAmount": [
     0.05,
     0.17
    ],
    "faceShade": {
     "color": "rgba(20,32,26,1)",
     "base": 0.02,
     "pointingRight": 0.08,
     "pointingDown": 0.02
    },
    "wallShade": {
     "bottom": 0.03,
     "right": 0.09
    }
   },
   "lit": {
    "mix": "#ffffff",
    "amount": 0.3,
    "top": [
     "#6fb89c",
     "#5aa58a"
    ]
   },
   "faded": {
    "mix": "#f1f0ec",
    "amount": 0.72,
    "faceShadeScale": 0.3,
    "top": [
     "#c9ddd5",
     "#bed4cb"
    ]
   },
   "shadow": {
    "near": "rgba(40,30,20,.22)",
    "far": "rgba(40,30,20,.09)"
   },
   "die": {
    "body": "#d8d6ce",
    "outline": null,
    "top": [
     "#ffffff",
     "#f6f5f0",
     "#e9e8e1"
    ],
    "topLine": null,
    "innerRing": null,
    "near": [
     "#eeede7",
     "#dad8d0"
    ],
    "right": [
     "#d0cec6",
     "#b8b6ad"
    ]
   },
   "pips": {
    "dark": [
     "#000000",
     "#1b1b1b",
     "#5a5a5a"
    ],
    "red": [
     "#9e0d14",
     "#c8141c",
     "#e86a6e"
    ]
   },
   "page": {
    "background": "#f3ece6"
   }
  }
 }
};
