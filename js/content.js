/* The setup steps. Hong Kong rules, 144 tiles (with flowers).
   Each step has a short summary line and 1–3 detailed sub-steps. */

const SEATS = ['East', 'South', 'West', 'North'];   // counter-clockwise from the dealer

const STEPS = [
  { t: 'Choose seats and a dealer', s: 'Highest roll is East', subs: [
    'Sit four players around a square table.',
    'Everyone rolls the dice. The highest roll is East, the dealer.',
    'The others sit counter-clockwise from East: South on East’s right, West opposite, North on East’s left.'] },
  { t: 'Shuffle the tiles', s: 'Face down, everyone mixes', subs: [
    'Turn every tile face down in the middle of the table.',
    'Everyone mixes them with both hands until they’re well shuffled.'] },
  { t: 'Build your wall', s: '18 stacks, 2 high', subs: [
    'Each player takes 36 tiles.',
    'Line up 18 tiles in a row in front of you, face down.',
    'Put the other 18 on top. Your wall is 18 stacks, 2 high.'] },
  { t: 'Push the walls into a square', s: 'Corners touching', subs: [
    'Everyone pushes their wall forward until the four walls make a square.'] },
  { t: 'Roll for the break', s: 'East rolls, count from East', subs: [
    'East rolls three dice and adds them up.',
    'Count the players counter-clockwise, starting with East as 1.',
    'The player you land on is whose wall gets broken.'] },
  { t: 'Break the wall', s: 'Count stacks from the right', subs: [
    'On that wall, count stacks from its right end, as many as the dice total.',
    'Split the wall there. The short piece on the right is the back of the wall.'] },
  { t: 'Deal', s: '4, 4, 4, then 1 each', subs: [
    'Starting with East, each player takes 2 stacks (4 tiles) from just left of the split. Take from the wall clockwise.',
    'Go round three times, until everyone has 12 tiles.',
    'Everyone takes 1 more tile, and East takes 2. East has 14, everyone else 13.'] },
  { t: 'Swap flowers', s: 'Replace from the back', subs: [
    'Starting with East, put any flowers face up beside you.',
    'For each flower, take a replacement from the back of the wall.',
    'East discards first. Start playing!'] },
];
