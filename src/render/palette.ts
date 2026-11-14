/**
 * The art palette. All colors used by the renderer live here so the overall
 * look can be tuned in one place. Style: bright, soft, stylized low-poly.
 */
export const PALETTE = {
  // Sky & light
  skyTop: 0x5e9ad6,
  skyHorizon: 0xcfe5f2,
  sun: 0xfff1d9,
  hemiSky: 0xdcefff,
  hemiGround: 0x6d7c45,

  // Ground
  grassLight: 0x93c75c,
  grassMid: 0x76b04a,
  grassDark: 0x5c963c,
  grassDry: 0xa9b95c,
  dirt: 0xa07c52,
  dirtDark: 0x806246,
  rock: 0x8e8b82,
  rockDark: 0x6f6d66,

  // Vegetation
  bark: 0x6b4a2f,
  barkDark: 0x4f3622,
  pine: [0x2f6b3d, 0x3a7a44, 0x285f37],
  leaf: [0x5a9a3c, 0x6aaa44, 0x4c8a35],
  cutWood: 0xdcbc8a,
  flowers: [0xfff6d6, 0xffd85a, 0xf2a0c0, 0xb9a6ff],

  // Buildings & props
  wood: 0xa8733f,
  woodDark: 0x5c3b22,
  stone: 0x9d978c,
  stoneDark: 0x7d786f,
  thatch: 0xcfa75a,
  thatchDark: 0xa9843f,
  windowDark: 0x2e231a,

  // Characters
  skin: 0xe4b68e,
  trousers: 0x4d3c2b,
  leather: 0x6a4428,
  straw: 0xd9b765,
  steel: 0xa3abb2,

  // UI-in-world
  selection: 0x7dff7a,
  hover: 0xffe27a,
  movePing: 0x9dff8a,
  gatherPing: 0xffd36b,
} as const;
