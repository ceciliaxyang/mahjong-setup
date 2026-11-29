/* The setup steps, as worked out in the storyboard. Hong Kong rules, 144 tiles (with flowers).
   One action per step; `tl` names its animation in anim.js. `s` is the short line in the summary.
   The steps call the person holding the phone “the dealer”, never “you”. */

const SEATS = ['East', 'South', 'West', 'North'];   // counter-clockwise from the dealer

const STEPS = [
  { t: 'Build the wall', s: '18 stacks, 2 high, in a square', tl: 'build',
    text: 'Turn every tile face down and mix them up. Each player builds a wall 18 long and 2 high, then push the four walls into a square.' },
  { t: 'Roll the dice', s: 'Three dice, added up', tl: 'roll', dice: true,
    text: 'Decide who deals: they’re East. The dealer rolls three dice and adds them up.',
    // from the second hand on, the dealer is already decided by how the last hand ended
    later: { same: 'The dealer deals again. They roll three dice and add them up.',
             new: 'The new dealer (East) rolls three dice and adds them up.' } },
  { t: 'Find the wall', s: 'Count round from the dealer', tl: 'wall',
    text: 'Count the players counter-clockwise, starting with the dealer as 1, until the count reaches the dice total. That player’s wall is the one to break.' },
  { t: 'Break the wall', s: 'Count stacks from the right end', tl: 'split',
    text: 'On that wall, count the same number of stacks from its right end, and split it there.' },
  { t: 'Deal', s: '2 stacks at a time: 14 and 13', tl: 'deal',
    text: 'Starting with the dealer, each player in turn takes 2 stacks from just left of the split. Turns go counter-clockwise, but the wall is taken clockwise. Go round 3 times. Then everyone takes 1 more tile, and the dealer takes 2. The dealer has 14, everyone else 13.' },
  { t: 'Swap flowers', s: 'Replace from the end of the wall', tl: 'flowers',
    text: 'Put any flowers face up and replace each one from the end of the wall: the stack just right of the split.' },
  { t: 'Start playing', s: 'The dealer discards first', tl: 'start',
    text: 'The dealer discards first. Then turns go counter-clockwise: each player draws the next tile from the wall and discards one. Have fun!' },
  { t: 'Next hand', s: 'Who deals next', tl: 'next', winner: true,
    text: 'If the dealer won, or nobody won, the dealer deals again. If someone else won, the deal passes to the player on the dealer’s right: they’re the new East. Then build the wall again.',
    // the app shows just the case picked under “Who won?”
    byWinner: {
      you: 'The dealer won, so they deal again. Build the wall again.',
      draw: 'Nobody won, so the dealer deals again. Build the wall again.',
      other: 'Someone else won, so the deal passes to the player on the dealer’s right: they’re the new East. Then build the wall again.',
    } },
];
