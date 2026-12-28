import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Boarding Pass Wallet Card',
  description:
    "One flight's boarding pass and everything the airport changes about it, for an airline called Skylark. The pass is a cobalt ticket with a drawn sky, large SFO and LIS codes, gate, boarding time, seat, and group, a punched tear line, and a real Aztec code that opens full size in a Dialog. Beside it: what is happening now in one sentence, a track of the times that matter, a cabin map where an open seat can be tapped to move, and a list of every change so far. Checking for changes moves the trip forward one event at a time (gate change, delay, boarding, your group, scanned), and the last one tears off the stub. On a phone the current news sits above the pass. Choose over wallet-card-fan when the subject is one travel document with route, gate, and code, not a fan of payment cards; over ride-trip-status when the traveler holds an airline pass, not a live car trip.",
  category: 'Startup Showcase',
  componentsUsed: [
    'Button',
    'Dialog',
    'Icon',
  ],
} satisfies AstryxBlockTemplate;

export default template;
