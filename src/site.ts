/** Brand, links and tool metadata. Everything that names the project lives here. */
export const site = {
  name: 'OpenUtils',
  url: 'https://openutils.vercel.app',
  repo: 'https://github.com/iABn0rma1/openutils',
  author: { name: 'iABnormal', url: 'https://iabnormal.com', email: 'whois@iabnormal.com' },
  /**
   * Donation page (GitHub Sponsors, Buy Me a Coffee or Ko-fi).
   * Leave empty to show only the GitHub star link.
   */
  supportUrl: '',
}

export type ToolId = 'json' | 'jwt' | 'regex' | 'cron' | 'sql' | 'api' | 'markdown' | 'mock' | 'design' | 'github' | 'prompt' | 'arch' | 'focus'

export interface Tool {
  id: ToolId
  path: string
  name: string
  /** Shorter name for the menu. */
  short?: string
  /** What it is, in the words people search with. Shown after the name in the page heading. */
  what: string
  /** <title>, written for the search the page answers. */
  title: string
  description: string
  /** One line under the page heading. */
  lead: string
  /** The before and after pair shown on the home page. */
  sample: [string, string]
  /** Hosts the page may contact. Everything else is blocked by its security policy. */
  network?: 'any' | 'https://api.github.com'
  /** Where pictures may load from. Markdown documents can link to any site. */
  images?: string
}

export const tools: Tool[] = [
  {
    id: 'json',
    path: '/json-studio',
    name: 'JSON Studio',
    short: 'JSON',
    what: 'online JSON formatter, validator and viewer',
    title: 'JSON Formatter, Validator and Viewer Online',
    description:
      'Format, validate, minify and compare JSON online. Explore it as a tree, query it with JSONPath or convert it to CSV. Free, and nothing is uploaded.',
    lead: 'Format, check, explore, query, compare and convert JSON.',
    sample: ['{"id":7,"tags":["a","b"],}', 'Line 1, column 25: remove the trailing comma'],
  },
  {
    id: 'markdown',
    path: '/markdown-studio',
    name: 'Markdown Studio',
    short: 'Markdown',
    what: 'online Markdown editor with live preview',
    title: 'Online Markdown Editor with Live Preview and PDF',
    description:
      'Write GitHub-flavored Markdown with a live preview, Mermaid diagrams and a table maker. Export to PDF or a single HTML file. Free, no account.',
    lead: 'Write plain text and watch it become a finished page.',
    sample: ['# Field notes', 'A typeset page, a PDF or one HTML file'],
    images: 'https:',
  },
  {
    id: 'prompt',
    path: '/prompt-studio',
    name: 'Prompt Studio',
    short: 'Prompts',
    what: 'AI prompt templates with variables',
    title: 'AI Prompt Manager: Templates and Variables',
    description:
      'Save AI prompts as templates with fill-in variables. Keep a library, compare versions word by word, and export as Markdown or JSON. Free, no account.',
    lead: 'Keep your best AI prompts, fill in the blanks and copy the result.',
    sample: ['Explain {{topic}} to {{reader}}', 'Explain black holes to a ten-year-old'],
  },
  {
    id: 'arch',
    path: '/architecture-diagram-builder',
    name: 'Architecture Diagram Builder',
    short: 'Architecture',
    what: 'free cloud architecture diagram tool',
    title: 'AWS, Azure and GCP Architecture Diagram Tool',
    description:
      'Draw a cloud architecture diagram online with AWS icons. Switch it between AWS, Google Cloud and Azure, see what breaks, export PNG, SVG or Mermaid. Free.',
    lead: 'Connect the parts, switch clouds in one click and see what goes down with what.',
    sample: ['Orders → Orders database', 'If the database stops, Orders and the shop go with it'],
  },
  {
    id: 'design',
    path: '/design-toolkit',
    name: 'Design Toolkit',
    short: 'Design',
    what: 'CSS palette, gradient, shadow and contrast tools',
    title: 'CSS Design Tools: Palette, Gradient, Shadow, SVG',
    description:
      'Pick one color and get a palette, gradient, readable text, shadows and corners, as CSS or Tailwind. Check contrast and shrink SVG files. Free, no account.',
    lead: 'Pick one color and get a whole look, ready to paste into your code.',
    sample: ['#f2542d', '33 colors, a gradient, a shadow and readable text'],
  },
  {
    id: 'github',
    path: '/github-profile-analyzer',
    name: 'GitHub Profile Analyzer',
    short: 'GitHub',
    what: 'GitHub stats, languages and profile score',
    title: 'GitHub Profile Analyzer: Stats and Score',
    description:
      'Enter a GitHub username to see repository stats, top languages, best-known projects and a profile score that explains every point. Free, no sign-in.',
    lead: 'See any GitHub account as tree rings, with a score that shows its working.',
    sample: ['torvalds', 'Years as rings, projects as dots, a score with reasons'],
    network: 'https://api.github.com',
    images: 'https://avatars.githubusercontent.com',
  },
  {
    id: 'focus',
    path: '/focus-dashboard',
    name: 'Focus Dashboard',
    short: 'Focus',
    what: 'free online Pomodoro timer',
    title: 'Online Pomodoro Timer with Tasks and Habits',
    description:
      'A free online Pomodoro timer with tasks, a habit tracker, a daily goal and focus statistics. Works in a background tab. No account, nothing to install.',
    lead: 'A timer, your tasks, your habits and an honest count of your focus.',
    sample: ['25:00  Finish the talk outline', '1 h 40 min today, 5 days in a row'],
  },
  {
    id: 'mock',
    path: '/mock-api-generator',
    name: 'Mock API Generator',
    short: 'Mock API',
    what: 'fake REST API from JSON',
    title: 'Mock API Generator: Fake REST API from JSON',
    description:
      'Paste one JSON record and get a fake REST API with realistic data. Try it in the page, then download a mock server that runs with Node.js. Free.',
    lead: 'Show it one record and get a working API to build against.',
    sample: ['{"id":1042,"status":"paid"}', 'GET /orders  POST /orders  GET /orders/:id'],
  },
  {
    id: 'jwt',
    path: '/jwt-inspector',
    name: 'JWT Inspector',
    short: 'JWT',
    what: 'online JWT decoder',
    title: 'JWT Decoder: Read Tokens and Claims Online',
    description:
      'Decode a JWT online, read its header and claims in plain language and see when it expires. The token never leaves your browser. Free, no account.',
    lead: 'Decode a token, read its claims and find out why it was rejected.',
    sample: ['"exp": 1767225600', 'Expired 1 January 2026, 00:00 UTC'],
  },
  {
    id: 'regex',
    path: '/regex-playground',
    name: 'Regex Playground',
    short: 'Regex',
    what: 'online regex tester and explainer',
    title: 'Regex Tester with Plain-Language Explanations',
    description:
      'Test a JavaScript regular expression online. See every match and group, preview replacements, run test cases and read what each part does. Free.',
    lead: 'Test a pattern as you type and read what each part of it does.',
    sample: ['\\b\\d{4}-\\d{2}\\b', '4 digits, a hyphen, 2 digits, as a whole word'],
  },
  {
    id: 'cron',
    path: '/cron-builder',
    name: 'Cron Builder',
    short: 'Cron',
    what: 'cron expression generator and explainer',
    title: 'Cron Expression Generator and Next Run Times',
    description:
      'Build a cron expression visually, or paste one to read it in plain English. Check the next run times in any timezone and avoid schedule surprises. Free.',
    lead: 'Build a schedule, read it back and check when it will really run.',
    sample: ['30 9 * * 1-5', 'At 09:30 AM, Monday through Friday'],
  },
  {
    id: 'sql',
    path: '/sql-studio',
    name: 'SQL Studio',
    short: 'SQL',
    what: 'run SQL online, no install',
    title: 'SQL Playground: Run SQL Online with SQLite',
    description:
      'Run SQL online on a real SQLite database in your browser. Practice on sample data, read what a query does, format it and convert dialects. Free.',
    lead: 'Format, explain and convert queries, then run them on a real SQLite database.',
    sample: ['SELECT TOP 5 [name] FROM users', 'SELECT "name" FROM users LIMIT 5'],
  },
  {
    id: 'api',
    path: '/api-playground',
    name: 'API Playground',
    short: 'API',
    what: 'online REST API client',
    title: 'Online REST API Client: Send HTTP Requests',
    description:
      'Send GET, POST, PUT, PATCH and DELETE requests from your browser. Set headers and a JSON body, read the response and copy it as cURL. Free, no account.',
    lead: 'Send a request, read the response and copy it as cURL.',
    sample: ['POST /orders  {"qty":2}', "curl -X POST … --data-raw '{\"qty\":2}'"],
    network: 'any',
  },
]

export const toolById = (id: ToolId) => tools.find((t) => t.id === id)!

/** Tools that people tend to need next. */
export const RELATED: Record<ToolId, ToolId[]> = {
  json: ['mock', 'jwt', 'api'], markdown: ['arch', 'prompt', 'github'], prompt: ['markdown', 'json', 'focus'], arch: ['markdown', 'mock', 'sql'],
  design: ['arch', 'markdown', 'github'], github: ['markdown', 'design', 'focus'], focus: ['markdown', 'prompt', 'cron'], mock: ['api', 'json', 'arch'],
  jwt: ['json', 'api', 'regex'], regex: ['json', 'cron', 'sql'], cron: ['regex', 'sql', 'jwt'], sql: ['json', 'mock', 'cron'], api: ['mock', 'jwt', 'json'],
}

/**
 * A page for one job of a bigger tool. It opens the tool ready for that job and has a guide of its own.
 * Add one only if the tool really does the job and there is something of its own to say about it.
 */
export interface View {
  path: string
  tool: ToolId
  /** The part of the tool to open. */
  start: string
  name: string
  what: string
  title: string
  description: string
  headline: string
  lead: string
}

export const views: View[] = [
  {
    path: '/json-diff', tool: 'json', start: 'diff', name: 'JSON Diff', what: 'compare two JSON files online',
    title: 'JSON Diff: Compare Two JSON Files Online',
    description: 'Compare two JSON documents and list every added, removed and changed value with its path. Ignores key order and formatting. Free, and nothing is uploaded.',
    headline: 'Find what really changed.', lead: 'Paste two JSON documents. Get the differences, not the noise.',
  },
  {
    path: '/json-to-csv', tool: 'json', start: 'csv', name: 'JSON to CSV', what: 'free online converter',
    title: 'JSON to CSV Converter Online',
    description: 'Convert JSON to CSV online for Excel or Google Sheets. Nested objects become columns, and you choose commas, semicolons or tabs. Free, nothing is uploaded.',
    headline: 'From nested to neat rows.', lead: 'Paste JSON, check the table, then copy or download the CSV.',
  },
  {
    path: '/jsonpath-tester', tool: 'json', start: 'path', name: 'JSONPath Tester', what: 'run JSONPath queries online',
    title: 'JSONPath Tester and Evaluator Online',
    description: 'Test JSONPath expressions against your own JSON and see every match with its exact path. Filters, slices and wildcards, following RFC 9535. Free.',
    headline: 'Ask your JSON a question.', lead: 'Write a JSONPath query and watch the matches change as you type.',
  },
  {
    path: '/color-palette-generator', tool: 'design', start: 'palette', name: 'Color Palette Generator', what: 'from one color to CSS and Tailwind',
    title: 'Color Palette Generator for CSS and Tailwind',
    description: 'Turn one color into an 11-step palette with a matching second color and neutrals. Copy it as CSS variables, a Tailwind 4 theme or JSON. Free, no account.',
    headline: 'One color in. A whole palette out.', lead: 'Pick your brand color. The page puts the palette on straight away.',
  },
  {
    path: '/css-gradient-generator', tool: 'design', start: 'gradient', name: 'CSS Gradient Generator', what: 'linear, radial and conic',
    title: 'CSS Gradient Generator: Linear, Radial, Conic',
    description: 'Make a CSS gradient by dragging color stops. Linear, radial or conic, with OKLCH mixing that avoids a gray middle. Copy the code with a fallback. Free.',
    headline: 'Gradients without the gray middle.', lead: 'Drag the stops, choose how the colors mix and copy the CSS.',
  },
  {
    path: '/contrast-checker', tool: 'design', start: 'contrast', name: 'Color Contrast Checker', what: 'WCAG AA and AAA',
    title: 'Color Contrast Checker for WCAG AA and AAA',
    description: 'Check the contrast between text and background colors against WCAG AA and AAA. If it fails, get the smallest color change that passes. Free, no account.',
    headline: 'Can everyone read it?', lead: 'Enter two colors. If they fail, get the closest pair that passes.',
  },
  {
    path: '/box-shadow-generator', tool: 'design', start: 'shadow', name: 'CSS Box Shadow Generator', what: 'smooth, layered shadows',
    title: 'CSS Box Shadow Generator: Smooth and Layered',
    description: 'Drag a light around a card to make a smooth, layered CSS box-shadow. Set blur, spread, strength and tint, then copy the code. Free, no account.',
    headline: 'Move the light. Copy the shadow.', lead: 'Drag the lamp and see the shadow fall where a real one would.',
  },
  {
    path: '/border-radius-generator', tool: 'design', start: 'corners', name: 'Border Radius Generator', what: 'corners, blobs and squircles',
    title: 'CSS Border Radius Generator: Blobs, Squircles',
    description: 'Shape corners with sliders: all the same, each on its own, organic blobs or smooth squircles. See it on a real card and copy the CSS. Free, no account.',
    headline: 'Round it, blob it, squircle it.', lead: 'Move the sliders and watch the card change shape.',
  },
  {
    path: '/svg-optimizer', tool: 'design', start: 'svg', name: 'SVG Optimizer', what: 'compress SVG files online',
    title: 'SVG Optimizer: Compress SVG Files Online',
    description: 'Make SVG files smaller online with SVGO, then compare before and after pixel by pixel so you know the picture is the same. Free, and nothing is uploaded.',
    headline: 'Smaller file. Same picture. Proven.', lead: 'Drop an SVG here. Slide across the picture to compare the two.',
  },
  {
    path: '/github-profile-widget', tool: 'github', start: 'widget', name: 'GitHub Profile Widget', what: 'a stats card for your README',
    title: 'GitHub README Stats Card and Profile Widget',
    description: 'Add a stats card to your GitHub profile README. Six designs, for a first repository or a long history. Updates itself. Free, with no token or sign-in.',
    headline: 'Your GitHub, drawn for your profile.', lead: 'Six designs, for your first repository or your twentieth year. Type a username, copy the code, paste it in your README.',
  },
  {
    path: '/sql-formatter', tool: 'sql', start: 'explain', name: 'SQL Formatter', what: 'beautify SQL online',
    title: 'SQL Formatter: Beautify SQL Queries Online',
    description: 'Format SQL online for PostgreSQL, MySQL, SQLite and SQL Server. See what the query does in plain language and catch common mistakes. Free, nothing is uploaded.',
    headline: 'Paste the mess. Press Format.', lead: 'Readable SQL on the left, what it does on the right.',
  },
  {
    path: '/sql-converter', tool: 'sql', start: 'convert', name: 'SQL Converter', what: 'MySQL, PostgreSQL, SQL Server and SQLite',
    title: 'SQL Converter: MySQL, PostgreSQL, SQL Server',
    description: 'Convert SQL queries between MySQL, PostgreSQL, SQL Server and SQLite. See each change, and a list of what needs converting by hand. Free, nothing is uploaded.',
    headline: 'Same query. Another database.', lead: 'Converts what has a safe match and tells you about the rest.',
  },
]
