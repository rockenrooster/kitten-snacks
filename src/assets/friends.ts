/**
 * The friends (docs/02_GAME_DESIGN.md section 16): thirty special kittens that come to live in the Playroom, one about
 * every chapter, paid for by treats. Pure data: how each looks, its name, a few words about it and its ways. When they
 * come is the game's business (src/game/friends.ts); how a coat is painted is in src/assets/art/critters.ts.
 *
 * In the kitten shader a friend is a colour id like the twelve flavours: FRIEND_COLOR + its place in this list.
 */

/** The colour id of the first friend (the flavours are 1..12). */
export const FRIEND_COLOR = 13;

/** How the second colour lies on a coat (critters.ts paints them; portrait.ts draws them for the album). */
export const PATTERN = {
  /** two kinds of patches: the second colour and a dark one */
  calico: 1,
  /** soft round spots */
  spots: 2,
  /** bold stripes over the back */
  stripes: 3,
  /** the coat fades from the ears down to the paws */
  fade: 4,
  /** ears, tail and paws */
  tips: 5,
  /** little lights that twinkle */
  stars: 6,
  /** all the colours, one after another */
  rainbow: 7,
  /** one half and the other half */
  halves: 8,
  /** three bands: the second colour, cream, the first */
  bands: 9,
  /** ears, tail, paws and a patch round each eye */
  panda: 10,
} as const;
export type Pattern = (typeof PATTERN)[keyof typeof PATTERN];

/** A friend's ways in the Playroom (src/game/playroom.ts): it does that more than the others. */
export type Mood = 'sleepy' | 'zoomy' | 'cuddly' | 'hungry' | 'curious';

export interface Friend {
  name: string;
  /** a few words about it, on its card */
  line: string;
  mood: Mood;
  /** its fur, the glow in its eyes, the second colour */
  fur: number;
  deep: number;
  mark: number;
  pattern: Pattern;
  /** stripes, patches, dark points, cream belly and socks (as the flavours' coats, palette.ts) */
  coat: [number, number, number, number];
}

const f = (name: string, mood: Mood, line: string, fur: number, deep: number, mark: number, pattern: Pattern, coat: [number, number, number, number] = [0, 0, 0, 0]): Friend =>
  ({ name, line, mood, fur, deep, mark, pattern, coat });

export const FRIENDS: Friend[] = [
  f('Patches', 'curious', 'Has to see what is in every box.', 0xfffaf2, 0x8a5a3c, 0xf0963c, PATTERN.calico),
  f('Domino', 'zoomy', 'Runs first, thinks later.', 0xffffff, 0x3a3442, 0x3a3442, PATTERN.spots),
  f('Bumble', 'hungry', 'Follows the smell of honey.', 0xffd84a, 0x8a5a00, 0x3a2c22, PATTERN.stripes, [0, 0, 0, 0.4]),
  f('Blossom', 'cuddly', 'Falls asleep on your sleeve.', 0xfffafc, 0xc2437f, 0xffa3c7, PATTERN.tips),
  f('Latte', 'sleepy', 'Half coffee, half milk, all nap.', 0xa9744f, 0x5c3823, 0xfff3e0, PATTERN.fade),
  f('Pebble', 'curious', 'Collects crumbs under the rug.', 0xc9ccd4, 0x4f5870, 0x8b92a5, PATTERN.stripes, [0, 0, 0, 1]),
  f('Matcha', 'sleepy', 'Very calm. Even about cake.', 0x9fca6d, 0x4e7a2a, 0xf7f6e0, PATTERN.fade),
  f('Tiger Lily', 'zoomy', 'Small paws, big roar. A squeak, really.', 0xff9b3d, 0xa84a08, 0x54301c, PATTERN.stripes, [0, 0, 0, 1]),
  f('Snowdrop', 'cuddly', 'Cold nose, warm heart.', 0xffffff, 0x4c86c6, 0xa9d3f5, PATTERN.tips),
  f('Mint Chip', 'hungry', 'Always one more scoop.', 0xa8ead2, 0x178a79, 0x5a3a26, PATTERN.spots),
  f('Two-Tone', 'curious', 'Cannot decide which side is better.', 0xf6b26b, 0x9a5a14, 0x4b4552, PATTERN.halves),
  f('Leo', 'zoomy', 'Practises his pounce on your shadow.', 0xf5c56b, 0x94600c, 0x7a4a22, PATTERN.spots, [0, 0, 0, 1]),
  f('Cotton', 'cuddly', 'Sticks to everyone.', 0xffb3dc, 0xb04a90, 0xa8d4ff, PATTERN.fade),
  f('Dusty', 'sleepy', 'Found asleep in a slipper.', 0x9aa1ab, 0x3c4452, 0xf4f4f6, PATTERN.calico, [0, 0, 0, 1]),
  f('Napoli', 'hungry', 'Chocolate, vanilla and strawberry.', 0xffa8bd, 0xa83a5a, 0x7a4a30, PATTERN.bands),
  f('Panda', 'hungry', 'Would like to know if you have bamboo.', 0xffffff, 0x2b2730, 0x2f2b36, PATTERN.panda),
  f('Melon', 'zoomy', 'Rolls better than the yarn.', 0xff8f94, 0x2f7a34, 0x57b35a, PATTERN.tips, [0, 0, 0, 0]),
  f('Smoky', 'sleepy', 'Appears without a sound. Snores.', 0x565262, 0x8fb7e8, 0xd8d4e2, PATTERN.tips),
  f('Marmalade', 'cuddly', 'Starts to purr before you even touch.', 0xffa24d, 0xa8500e, 0xffe2b0, PATTERN.stripes),
  f('Blueberry', 'hungry', 'Has blue paws. Will not say why.', 0x7f9cf0, 0x2c3f9a, 0xe9eeff, PATTERN.calico),
  f('Rose', 'curious', 'Sniffs every flower twice.', 0xf3b6b0, 0xa04c50, 0xd98a83, PATTERN.stripes, [0, 0, 0, 1]),
  f('Marble', 'sleepy', 'No two swirls are the same.', 0xf2f0ee, 0x5b5562, 0xa39cab, PATTERN.calico),
  f('Storm', 'zoomy', 'Faster than the thunder.', 0x4a5570, 0xffd86b, 0xffe48a, PATTERN.stripes),
  f('Honeydew', 'cuddly', 'Sweet, green and very round.', 0xd8f2b8, 0x5c9a34, 0x9ed873, PATTERN.spots),
  f('Firefly', 'curious', 'Never needs a night light.', 0x2f4a3c, 0xd8ff7a, 0xe8ff8a, PATTERN.stars),
  f('Aurora', 'sleepy', 'Dreams in colours.', 0x58d0c0, 0x7a4ad0, 0x9a6cf0, PATTERN.fade, [0, 0, 0, 0]),
  f('Galaxy', 'zoomy', 'Has been to the moon. Twice before breakfast.', 0x3b2a6e, 0xb79cf2, 0xffe9ff, PATTERN.stars),
  f('Goldie', 'cuddly', 'Worth more than all the treats.', 0xffcf4d, 0xb07400, 0xfff2b0, PATTERN.stripes, [0, 0, 0, 0.6]),
  f('Prism', 'curious', 'Every colour, all at once.', 0xffffff, 0x8d6fd6, 0xffffff, PATTERN.rainbow),
  f('Twinkle', 'cuddly', 'Came for the very last crumb, and stayed.', 0xfffdf4, 0xe3ae2c, 0xffd86b, PATTERN.stars, [0, 0, 0, 0]),
];
