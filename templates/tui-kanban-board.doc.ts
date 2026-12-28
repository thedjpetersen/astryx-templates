import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Terminal Kanban',
  description:
    'Agent sessions for one project as a full-screen terminal app, in a window on a painted desktop that follows the scheme. Four boxed lanes (Queued, Working, Needs you, Done) hold sessions with a live spinner, one mark per sub-agent, and lines changed; the highlighted one is shown in inverse video. A detail box beside them has the model, branch, a context bar made of block characters, the sub-agent tree, and the last thing said. Arrows, WASD or HJKL move, 1-4 jump to a lane, [ and ] move a session, Enter opens it, / searches, C starts one, X finishes one. Opening a session shows the conversation with numbered answers, and answering puts it back to work. Every key is also a button. On phones the lanes stack in one scroll and a tap opens the session. Choose over mission-control-kanban when the board should feel like a keyboard-driven terminal, and over tui-agent-console when the subject is many sessions, not one.',
  category: 'AI Chat - Terminal Surfaces',
  componentsUsed: [],
} satisfies AstryxPageTemplate;

export default template;
