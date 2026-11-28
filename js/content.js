/* The setup steps. Hong Kong rules, 144 tiles (with flowers).
   Each step has a short summary line and 1–3 detailed sub-steps.
   The steps call the person holding the phone “the dealer”, never “you”. */

const SEATS = ['East', 'South', 'West', 'North'];   // counter-clockwise from the dealer

const STEPS = [
  { t: 'Choose seats and a dealer', s: 'Highest roll is East', subs: [
    'Sit four players around a square table.',
    'Everyone rolls the dice. The highest roll is East, the dealer.',
    'The others sit counter-clockwise from East: South on East’s right, West opposite, North on East’s left.'] },
  { t: 'Shuffle the tiles', s: 'Face down, everyone mixes', subs: [
    'Turn every tile face down in the middle of the table.',
    'Everyone mixes them with both hands until they’re well shuffled.'] },
  { t: 'Build the walls', s: '18 stacks, 2 high', subs: [
    'Each player takes 36 tiles.',
    'Each player lines up 18 tiles in a row in front of them, face down.',
    'They put the other 18 on top: each wall is 18 stacks, 2 high.'] },
  { t: 'Push the walls into a square', s: 'Corners touching', subs: [
    'Everyone pushes their wall forward until the four walls make a square.'] },
  { t: 'Roll for the break', s: 'Dealer rolls, counts from themselves', subs: [
    'The dealer rolls three dice and adds them up.',
    'Count the players counter-clockwise, starting with the dealer as 1.',
    'The player the count lands on is whose wall gets broken.'] },
  { t: 'Break the wall', s: 'Count stacks from the right', subs: [
    'On that wall, count stacks from its right end (that player’s right), as many as the dice total.',
    'Split the wall there. The short piece on the right is the back of the wall.'] },
  { t: 'Deal', s: '4, 4, 4, then 1 each', subs: [
    'The dealer goes first: 2 stacks (4 tiles) from just left of the split. Then South, West and North each take 2, carrying on clockwise along the wall.',
    'Go round three times, until everyone has 12 tiles.',
    'Everyone takes 1 more tile, and the dealer takes 2. The dealer has 14, everyone else 13.'] },
  { t: 'Swap flowers', s: 'Replace from the back', subs: [
    'Starting with the dealer, everyone puts any flowers face up beside them.',
    'For each flower, take a replacement from the end of the wall: the stack just right of the split.',
    'The dealer discards first. Start playing!'] },
];
