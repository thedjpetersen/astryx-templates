import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Browser Session Replay',
  description:
    "Playback surface for an agent's remote-browser session. A dark media player holds browser chrome, a 16:9 SVG viewport drawn from the current moment (page state, cursor path, target outlines), a time-proportional timeline with hover previews, flags and a moving live edge, and a transport with step, play, speed, and Go live. Beside it, a 12-action step list follows the playhead and opens each action's target, result, and duration, including one failed wait. The only template with transport and scrubber controls. Choose over timeline for frame-by-frame playback, and over ai-chat-tool-stream when the story is what the browser saw, not tool calls.",
  category: 'AI Chat - Browser Session Replay',
  componentsUsed: ['Heading', 'Icon', 'Layout', 'LayoutContent', 'LayoutHeader', 'Switch', 'Tooltip'],
} satisfies AstryxPageTemplate;

export default template;
