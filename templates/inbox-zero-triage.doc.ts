import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Inbox Zero Triage',
  description:
    "Keyboard-first email triage for the fictional app Postlight (coral accent). A 340px queue sits beside one open email, and a dock at the bottom holds the only three decisions: Reply, Snooze, Archive (R, S, E), with J and K to move and Z to undo. Snooze and Reply open inside the dock, with three return times on keys 1 to 3 and one-tap suggested replies. Each email you clear lights one window in an SVG street under the queue; clearing the last one opens a full-page Inbox zero scene with the lamp on and a count of what you did. On a phone the queue hides and the email swipes right to archive or left to snooze. Choose over swipe-triage-stack when the job is reading and deciding on real email with a queue, replies, and an inbox-zero ending, rather than a keep-or-discard card deck.",
  category: 'Startup Showcase',
  componentsUsed: ['Avatar', 'Button', 'Icon', 'IconButton', 'Kbd', 'TextArea'],
} satisfies AstryxBlockTemplate;

export default template;
