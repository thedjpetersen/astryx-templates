import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Ride Trip Status Card',
  description:
    "One ride followed from 'Marco is 3 min away' to 'You're at Pier 9', for a ride app called Swiftly in charcoal and lime. A drawn city map fills the screen with streets, parks, a river, and a car that drives the real route; one floating card says what is happening now. While waiting it shows the car, the plate, the driver, and quick replies. At the curb the plate turns lime and the button asks you to check that it matches. On the way there is a progress bar and arrival time, and at the end stars and a tip that changes the total. The ride can be shared with people one tap at a time, canceled for a fee, or used to call for help, both behind an AlertDialog. The minutes, the map chip, and each step come from the car's distance left. On a phone the map sits above the card. Choose over order-tracking when the thing moving is the rider's own trip, not a parcel; choose over fleet-dispatch-board when one rider watches one trip; choose over bottom-sheet-snap-explorer when the map follows a ride and is not for exploring.",
  category: 'Startup Showcase',
  componentsUsed: ['AlertDialog', 'Avatar', 'Button', 'Icon', 'IconButton'],
} satisfies AstryxBlockTemplate;

export default template;
