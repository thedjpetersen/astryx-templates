import type {AstryxPageTemplate} from '@astryxdesign/cli/template';

const template = {
  type: 'page',
  name: 'Time & Attendance Approvals',
  description:
    'Timesheet approval console for hourly staff (Kestrel Labs warehouse, eight people, week of Jun 29 2026 plus a closed prior week): one row for each person with seven shifts drawn to scale, lunch gaps, hatched missing clock-outs, and a weekly meter with a 40-hour mark and overtime; daily and weekly sums; a 372px panel with one person’s week, a fix for each odd day (set a missing clock-out from badge evidence, keep or undo an edited time, accept an unusual location), and regular and overtime pay; and a pinned bar that approves every week with nothing open. Choose over hr-leave-policies when the job is approving worked hours before payroll closes, and over fin-payroll-run when the surface feeds payroll rather than reviewing the pay run itself.',
  category: 'Workforce HR',
  componentsUsed: [
    'Avatar',
    'Button',
    'Drawer',
    'Heading',
    'Icon',
    'IconButton',
    'Layout',
    'LayoutContent',
    'LayoutHeader',
    'LayoutPanel',
  ],
} satisfies AstryxPageTemplate;

export default template;
