import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Language Learning Path',
  description:
    "Duolingo-style course home and playable lesson for the fictional app Lingora (amber accent, a toucan named Pico). A 440px column holds the unit banner and a winding SVG road with seven raised stops: done, up next, and locked. Tapping a stop opens a bubble under it; Start opens the lesson in a Dialog with four exercise types (picture choice, word bank, fill in the blank, match the pairs), a check-then-continue footer, spoken Spanish through the browser, and an illustrated finish. State is connected end to end: a wrong answer costs a heart and comes back at the end, zero hearts offers a gem refill, finishing moves the road and the toucan forward, and the points can change your league rank, extend the streak, and complete quests you claim for gems. A 340px rail shows the week, the six-person league, and three quests; below 1000px it follows the path. Choose over course-lesson-player when the surface is the skill-path home with short interactive quizzes, not a video lesson; choose over habit-streak-tracker when the streak is one part of a course.",
  category: 'Startup Showcase',
  componentsUsed: ['Avatar', 'Button', 'Dialog', 'Icon', 'IconButton', 'ProgressBar'],
} satisfies AstryxPageTemplate;

export default template;
