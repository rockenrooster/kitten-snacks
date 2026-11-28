/**
 * The twelve flavour colours (art bible section 2). Pure data: imported by the game, the lab and the Node tools.
 * Letters and ids are fixed for the whole game: id = LETTERS.indexOf(letter).
 */

export const LETTERS = '.ROYGTBVPNWKC';

export type SymbolName =
  | 'heart' | 'ring' | 'star' | 'leaf' | 'diamond' | 'drop'
  | 'triangle' | 'flower' | 'square' | 'moon' | 'plus' | 'hexagon';

export interface Flavour {
  id: number;
  letter: string;
  name: string;
  /** the food colour */
  block: number;
  /** its shaded edge */
  deep: number;
  /** the kitten's coat: always lighter than the food */
  fur: number;
  /** coat pattern weights: stripes, patches, points (ears/tail/paws darker), socks/belly */
  coat: { stripes: number; patches: number; points: number; socks: number };
  symbol: SymbolName;
  /** block colour of the high-contrast palette */
  cvd: number;
}

const f = (
  id: number, letter: string, name: string, block: number, deep: number, fur: number,
  coat: [number, number, number, number], symbol: SymbolName, cvd: number,
): Flavour => ({
  id, letter, name, block, deep, fur,
  coat: { stripes: coat[0], patches: coat[1], points: coat[2], socks: coat[3] },
  symbol, cvd,
});

/** Index 0 is unused so that FLAVOURS[id] works. */
export const FLAVOURS: Flavour[] = [
  f(0, '.', 'empty', 0x000000, 0x000000, 0x000000, [0, 0, 0, 0], 'ring', 0x000000),
  f(1, 'R', 'Strawberry', 0xe8413c, 0xb0252b, 0xff8f86, [0, 0, 0, 1], 'heart', 0xd55e00),
  f(2, 'O', 'Tangerine', 0xf58a1f, 0xc2610c, 0xffb866, [1, 0, 0, 0.5], 'ring', 0xe69f00),
  f(3, 'Y', 'Lemon', 0xf7ce2b, 0xc79a0a, 0xffe680, [0, 0, 0, 1], 'star', 0xf0e442),
  f(4, 'G', 'Lime', 0x7cc43a, 0x4e8f1e, 0xb5e57e, [0, 0, 0, 0.6], 'leaf', 0xb8e986),
  f(5, 'T', 'Mint', 0x2fbfa8, 0x178a79, 0x86e3d2, [0, 0, 0, 0.8], 'diamond', 0x009e73),
  f(6, 'B', 'Blueberry', 0x3f7be0, 0x2452ad, 0x8fb5f5, [0, 0, 0, 1], 'drop', 0x0072b2),
  f(7, 'V', 'Grape', 0x8a55d8, 0x5e33a6, 0xbfa0f0, [0, 0, 0.5, 0.4], 'triangle', 0x4b2e83),
  f(8, 'P', 'Bubblegum', 0xf06fb0, 0xc2437f, 0xffa9d4, [0, 0, 0, 0.3], 'flower', 0xcc79a7),
  f(9, 'N', 'Cocoa', 0x8a5a3c, 0x5c3823, 0xbe8e6a, [1, 0, 0, 0.4], 'square', 0x5a3a22),
  f(10, 'W', 'Cream', 0xfff3dc, 0xd9c7a3, 0xfffdf8, [0, 0, 1, 0], 'moon', 0xfff6e0),
  f(11, 'K', 'Liquorice', 0x3a3442, 0x1f1b26, 0x6e6780, [0, 0, 0, 1.4], 'plus', 0x1e1b24),
  f(12, 'C', 'Caramel', 0xd9a050, 0xa87226, 0xf0c98a, [0, 1, 0, 0.5], 'hexagon', 0x56b4e9),
];

/** Colours every kitten shares. */
export const KITTEN = {
  cream: 0xfff6e8,
  pink: 0xff8e9e,
  blush: 0xff8fa3,
  eye: 0x2a1b14,
  pointBrown: 0x8a6248,
  mouth: 0x7a4a3a,
};

export type FoodMaterial = 'frosting' | 'jelly' | 'sponge' | 'glaze' | 'crust' | 'chocolate' | 'cream' | 'candy';
export const FOOD_MATERIALS: FoodMaterial[] = ['frosting', 'jelly', 'sponge', 'glaze', 'crust', 'chocolate', 'cream', 'candy'];

/** Interface colours (art bible section 11). */
export const UI = {
  cream: '#FFF7EA',
  cocoa: '#5B3A2E',
  pink: '#FF7FB0',
  pinkDeep: '#E85C96',
  mint: '#7FE0C4',
  butter: '#FFD86B',
  sky: '#8EC9FF',
  grape: '#B79CF2',
  coral: '#FF8A6B',
};

export const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');
export const idOfLetter = (letter: string): number => LETTERS.indexOf(letter);
