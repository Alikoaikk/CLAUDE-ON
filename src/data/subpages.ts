// Content mirrored 1:1 from the sub-pages of the "Claude-ON" Notion page.
import type { Status } from './content'

export type SectionStatus = Status | 'Review Needed'

/* ---------------- Claude Code hub ---------------- */
// Source: https://app.notion.com/p/377b506b0393802aaf3ac4b685117fe4

export const claudeCode = {
  icon: '💻',
  title: 'Claude code',
  status: 'In progress' as Status,
  notionUrl: 'https://app.notion.com/p/377b506b0393802aaf3ac4b685117fe4',
  intro:
    "Claude Code is a command-line tool that lets you use Claude's AI capabilities directly in your terminal to help with coding tasks.",
  capabilities: [
    'It can read your actual codeBase',
    'write and edit files',
    'run commands',
    'fix bugs',
    'help build features',
  ],
  capabilitiesOutro:
    'all from the command line, without needing to copy-paste code into a chat window.',
}

export interface CodeSection {
  n: number
  icon: string
  name: string
  description: string
  /** route slug — null when the section has no page in the Sections database */
  slug: string | null
  status: SectionStatus | null
  notionUrl: string | null
}

// "What You'll Learn" table + the Sections database rows (status per page).
export const codeSections: CodeSection[] = [
  {
    n: 1,
    icon: '🔧',
    name: 'Installation & Init',
    description: 'How to install Claude Code and set it up in your project for the first time',
    slug: 'installation-init',
    status: 'In progress',
    notionUrl: 'https://app.notion.com/p/377b506b039380ab8bc7f101f2b91988',
  },
  {
    n: 2,
    icon: '🤖',
    name: 'Models',
    description: 'Which Claude models are available and when to use each one',
    slug: 'models',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b039380f68ab0df074d9355e1',
  },
  {
    n: 3,
    icon: '⚡',
    name: 'Modes',
    description: 'The different ways to run Claude Code — interactive, scripted, and headless',
    slug: 'modes',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b039380f38026cd61bffa27f8',
  },
  {
    n: 4,
    icon: '🎯',
    name: 'Effort & Thinking',
    description: 'How to control how deeply Claude reasons before responding',
    slug: 'effort-thinking',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b03938065a468e0f28fd73412',
  },
  {
    n: 5,
    icon: '📁',
    name: 'Files & Context',
    description: 'How Claude Code reads your codebase and how to give it the right context',
    slug: null,
    status: null,
    notionUrl: null,
  },
  {
    n: 6,
    icon: '🤝',
    name: 'Agents & Subagents',
    description: 'How to run multi-agent workflows and let Claude coordinate tasks in parallel',
    slug: 'agents-subagents',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b039380c2a90ada232cb135bd',
  },
  {
    n: 7,
    icon: '🔌',
    name: 'MCP Servers',
    description: 'How to connect Claude Code to external tools and services via MCP',
    slug: 'mcp-servers',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b0393805a8458ddab75203466',
  },
  {
    n: 8,
    icon: '🔑',
    name: 'API & Auth',
    description: 'How authentication works — API key vs Claude.ai login, and billing',
    slug: 'api-auth',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b03938022823bfc269885547e',
  },
  {
    n: 9,
    icon: '⚙️',
    name: 'Config & Permissions',
    description: 'How to customize Claude Code behavior, permissions, and project settings',
    slug: 'config-permissions',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b039380c29651df27486f0577',
  },
  {
    n: 10,
    icon: '💡',
    name: 'Tips & Notes',
    description: 'Best practices, common mistakes, and pro tips for getting the most out of Claude Code',
    slug: 'tips-notes',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b039380718825f46f7972809f',
  },
]

/* ---------------- Installation & init ---------------- */
// Source: https://app.notion.com/p/377b506b039380ab8bc7f101f2b91988

export const installation = {
  icon: '🔧',
  title: 'Installation & init',
  status: 'In progress' as SectionStatus,
  notionUrl: 'https://app.notion.com/p/377b506b039380ab8bc7f101f2b91988',
  before: {
    heading: 'Before you Begin',
    lead: 'Make sure you have:',
    items: [
      'A terminal or command prompt open',
      'A code project to work with',
      'A Claude Subscription (Pro, Max, Team, or Enterprise), Claude console account',
    ],
  },
  install: {
    badge: '1️⃣',
    title: 'Install Claude Code',
    methods: [
      { label: 'Macos , Linux , WSL', lang: 'bash', code: 'curl -fsSL https://claude.ai/install.sh | bash' },
      { label: 'Windows Power Shell', lang: 'powershell', code: 'irm https://claude.ai/install.ps1 | iex' },
      {
        label: 'Windows CMD',
        lang: 'powershell',
        code: 'curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd',
      },
    ],
    nativeNote: 'Native installations automatically update in the background to keep you on the latest version.',
    homebrew: { label: 'HomeBrew', lang: 'bash', code: 'brew install --cask claude-code' },
    homebrewNote:
      'Homebrew installations do not auto-update. Run `brew upgrade claude-code` or `brew upgrade claude-code@latest` depending on which cask you installed, to get the latest features and security fixes.',
  },
  login: {
    badge: '2️⃣',
    title: 'Log In to Your Account',
    runLabel: 'Run',
    runCode: 'claude',
    note: 'For Claude subscription or Console accounts, follow the prompts to complete authentication in your browser. To switch accounts later or re-authenticate, type /login inside the running session:',
    loginCode: '/login',
  },
  firstSession: {
    badge: '3️⃣',
    title: 'Start your first session',
    note: '…',
  },
}

/* ---------------- Claude Design ---------------- */
// Source: https://app.notion.com/p/377b506b0393807e9093e8bd0f3e8ed4

export const claudeDesign = {
  icon: '🎨',
  title: 'Claude Design',
  subtitle: 'Learning Notes',
  status: 'In progress' as Status,
  notionUrl: 'https://app.notion.com/p/377b506b0393807e9093e8bd0f3e8ed4',
  what: {
    heading: 'What is Claude Design?',
    text: 'Claude Design is an AI-powered visual creation tool where you describe what you want in plain language, and it builds it for you — no design skills or coding required.',
  },
  newProject: {
    icon: '📁',
    heading: 'Starting a New Project',
    lead: 'When you create a new project, you choose from 3 starting points:',
    options: [
      { name: 'Prototype', desc: 'for building UI screens, apps, websites, mockups', icon: '🖥️' },
      { name: 'Slide Deck', desc: 'for presentations', icon: '📽️' },
      { name: 'Other', desc: 'for one-pagers, marketing material, anything else', icon: '📄' },
    ],
  },
  prototype: {
    icon: '🖥️',
    heading: 'Prototype',
    lead: 'When you choose Prototype, you first pick your fidelity level:',
    options: [
      { name: 'Wireframe', desc: 'rough layout, structure-focused, no styling', icon: '🔲' },
      { name: 'High Fidelity', desc: 'polished, branded, production-ready visuals', icon: '✨' },
    ],
  },
  designSystem: {
    icon: '⚙️',
    heading: 'Design System (applies to both Wireframe & High Fidelity)',
    lead: 'Before starting, you can set up a Design System — this tells Claude the visual identity of the project so outputs stay consistent with your brand.\nYou can provide it in 3 ways:',
    options: [
      { name: 'GitHub link', desc: 'link a code repo that contains your design system', icon: '🔗' },
      { name: 'Computer files', desc: 'upload .fig files (Figma), fonts, logos, and other assets', icon: '💻' },
      { name: 'Company name', desc: 'just type the company name and Claude will infer a basic style', icon: '🏷️' },
    ],
    analogy:
      "Think of the Design System like giving Claude your brand's rulebook before it starts drawing — so it doesn't invent colors and fonts that don't belong to you.",
  },
  wireframe: {
    icon: '🔲',
    heading: 'Wireframe Mode',
    whatItIs:
      'A rough, structure-first sketch of your design. No real colors or styling — just layout and placement. Used for exploring ideas quickly before committing to a look.',
    analogy: 'Like drawing a floor plan before deciding on furniture or paint.',
    communicate: {
      heading: 'How to give Claude your idea',
      lead: 'You have 4 ways to communicate what you want:',
      options: [
        { name: 'Written prompt', desc: 'describe the screen or layout in text', icon: '📝' },
        { name: 'Screenshots', desc: 'upload a screenshot of something you like or want to recreate', icon: '🖼️' },
        { name: 'Notes', desc: 'add context, requirements, or references', icon: '📌' },
        { name: 'Drawing', desc: 'sketch directly on the canvas with a description of what you meant', icon: '✏️' },
      ],
    },
    produces: {
      heading: 'What Claude produces',
      items: [
        'Writes the actual code files behind the scenes',
        'Shows you a live visual preview of the result on the canvas',
      ],
    },
    editing: {
      heading: 'Editing the result',
      lead: 'After Claude generates the design, you can refine it in multiple ways:',
      options: [
        { name: 'Prompt', desc: 'type a follow-up instruction ("make the header bigger")', icon: '💬' },
        { name: 'Drawing', desc: 'draw on the canvas to show what to change', icon: '✏️' },
        { name: 'Tweaks', desc: 'per-item settings Claude generates automatically for quick adjustments', icon: '🎛️' },
        {
          name: 'Sidebar',
          desc: 'detailed editing panel per element: background color, font type & size, other element-specific properties',
          icon: '🗂️',
        },
      ],
    },
    exporting: {
      heading: 'Exporting your work',
      lead: "When you're done, you can export as:",
      options: [
        { name: 'ZIP file', desc: 'all the code files', icon: '📦' },
        { name: 'PowerPoint (PPTX)', desc: '', icon: '📊' },
        { name: 'PDF', desc: '', icon: '📄' },
        { name: 'Canva', desc: 'sends directly to Canva', icon: '🎨' },
        { name: 'Claude Code', desc: 'hands off to Claude Code to build the real product', icon: '🤖' },
      ],
    },
    utilities: {
      heading: 'Additional Utilities',
      items: [
        'Inline comments → you can leave comments directly on elements on the canvas, though currently they can sometimes disappear — the workaround is to also paste the comment in the chat',
        'Sharing → you can share your wireframe with a link (view-only or edit access for collaborators)',
        'Iteration tip → the recommended workflow is to iterate heavily in Wireframe before switching to High Fidelity, so you don\'t waste time polishing a layout you\'ll change anyway',
      ],
    },
  },
  importantThing: {
    heading: 'One important thing',
    text: "High Fidelity works best when you already have a Design System set up. Without it, Claude will still generate polished visuals but they won't match any specific brand. So if you're working on a real project, set up the Design System first, wireframe second, then go High Fidelity.",
  },
}

/* ---------------- blank pages ---------------- */

export interface BlankPage {
  slug: string
  icon: string
  title: string
  status: SectionStatus
  notionUrl: string
  parent: 'home' | 'claude-code'
}

export const blankPages: BlankPage[] = [
  {
    slug: 'claude-ai',
    icon: '🤖',
    title: 'Claude.ai',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b039380e5b5a4d9327723721c',
    parent: 'home',
  },
  {
    slug: 'claude-chrome',
    icon: '🌐',
    title: 'Claude Chrome',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b03938040ac00f882b087bcc2',
    parent: 'home',
  },
  {
    slug: 'claude-cowork',
    icon: '⚡',
    title: 'Claude Cowork',
    status: 'Not started',
    notionUrl: 'https://app.notion.com/p/377b506b03938066887fff7a5ba013ec',
    parent: 'home',
  },
  ...codeSections
    .filter((s): s is CodeSection & { slug: string; status: SectionStatus; notionUrl: string } =>
      Boolean(s.slug && s.slug !== 'installation-init'),
    )
    .map((s) => ({
      slug: s.slug,
      icon: s.icon,
      title: s.name,
      status: s.status,
      notionUrl: s.notionUrl,
      parent: 'claude-code' as const,
    })),
]
