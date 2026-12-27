import type {AstryxBlockTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'block',
  name: 'Conflicts Check Card',
  description:
    'A conflict check for a new legal matter, as one self-contained card. Each possible match has a score worked out from four compared details (name, company number, managers, address), a graph that traces the path from the new matter to an old record, and the two records side by side with same, close or different signs. Every match needs a decision: clear it with a reason, or send it to ethics. The matter opens only when all of them are cleared, and one that goes to ethics holds it. On a phone the graph becomes a single path from top to bottom. Choose over legal-request-intake when the judgment is about the parties, not about the work requested; choose over matter-workspace when only the check is needed, not the whole matter; choose over it-access-requests when the question is loyalty to clients, not access to systems.',
  category: 'Legal AI',
  componentsUsed: [
    'Button',
    'Icon',
  ],
} satisfies AstryxBlockTemplate;

export default template;
