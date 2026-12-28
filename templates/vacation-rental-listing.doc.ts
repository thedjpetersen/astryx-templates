import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Vacation Rental Listing',
  description:
    "One house on a cliff and what it costs to stay, for a rental site called Hearthstay in coral. Six drawn pictures (the cedar house at sunset, living room, bedroom, kitchen, deck, bath) sit in a five-picture grid and open in a Dialog with arrow keys and small previews. The house story, a two-month calendar, beds, amenities, reviews, and a map run down the left, and a booking card stays in view on the right. The dates picked in the calendar set the price: weeknights and weekend nights have their own rates, booked nights cannot be crossed, stays start at two nights, and a week or more takes 10% off. Picking a topic in the reviews (the view, the beach, how quiet it is, the kitchen) keeps only the ones that mention it and marks the sentence. Reserving turns the card into the confirmed stay. On a phone the pictures swipe and the price sits in a bar at the bottom. Choose over product-detail-gallery when the subject is one place booked by dates and guests, not a product with variants and a cart; choose over booking-availability-picker when the dates sit inside a listing with pictures, pricing, and reviews, not a meeting page.",
  category: 'Startup Showcase',
  componentsUsed: ['Avatar', 'Button', 'Dialog', 'Icon', 'IconButton'],
} satisfies AstryxPageTemplate;

export default template;
