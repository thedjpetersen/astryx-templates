import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Course Lesson Player',
  description:
    "Course player for a 24-lesson TypeScript course with an interactive lesson stage: three values fall through a function's checks while the matching line of code lights up, chips show what the variable can still be, and switches remove a check to show what gets through. Transport buttons and a step track drive it. Below are a fill-the-gap exercise that runs real functions against three cases and explains each wrong answer, and notes pinned to a step. A lesson rail shows progress, and the last module unlocks at 16 lessons; under 1080px it moves into a Drawer. Choose over video-watch-page for curriculum-driven learning, and over flashcard-review-session when lessons and progress gating matter more than drills.",
  category: 'Learning - Course Lesson Player',
  componentsUsed: [
    'Button',
    'Drawer',
    'DrawerHeader',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'ProgressBar',
    'Switch',
    'TextInput',
  ],
} satisfies AstryxPageTemplate;

export default template;
