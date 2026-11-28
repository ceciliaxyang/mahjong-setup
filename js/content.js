/* The setup steps. Hong Kong rules, 144 tiles (with flowers).
   Each step has a short summary line and 1–3 detailed sub-steps.
   From step 5 the phone is with East, the dealer, so the wording says “you” to East. */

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
  { t: 'Roll for the break', s: 'You roll, count from yourself',
    note: 'Hand the phone to East, the dealer. From here on, the steps talk to you, East.', subs: [
    'Roll three dice and add them up.',
    'Count the players counter-clockwise, starting with yourself as 1.',
    'The player you land on is whose wall gets broken.'] },
  { t: 'Break the wall', s: 'Count stacks from the right', subs: [
    'On that wall, count stacks from its right end (that player’s right), as many as your dice total.',
    'Split the wall there. The short piece on the right is the back of the wall.'] },
  { t: 'Deal', s: '4, 4, 4, then 1 each', subs: [
    'You go first: take 2 stacks (4 tiles) from just left of the split. Then South, West and North each take 2, carrying on clockwise along the wall.',
    'Go round three times, until everyone has 12 tiles.',
    'Everyone takes 1 more tile, and you take 2. You have 14, everyone else 13.'] },
  { t: 'Swap flowers', s: 'Replace from the back', subs: [
    'Starting with you, everyone puts any flowers face up beside them.',
    'For each flower, take a replacement from the back of the wall.',
    'You discard first. Start playing!'] },
];
