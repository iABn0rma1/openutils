/** Brand, links and tool metadata. Everything that names the project lives here. */
export const site = {
  name: 'OpenUtils',
  url: 'https://openutils.vercel.app',
  repo: 'https://github.com/iABn0rma1/openutils',
  author: { name: 'iAB', url: 'https://iabnormal.com' },
  /**
   * Donation page (GitHub Sponsors, Buy Me a Coffee or Ko-fi).
   * Leave empty to show only the GitHub star link.
   */
  supportUrl: '',
}

export type ToolId = 'json' | 'jwt' | 'regex' | 'cron' | 'sql' | 'api' | 'markdown' | 'mock' | 'design' | 'github' | 'prompt' | 'arch' | 'portfolio' | 'focus'

export interface Tool {
  id: ToolId
  path: string
  name: string
  /** Shorter name for the menu. */
  short?: string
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
    title: 'JSON Formatter, Validator, Diff and JSONPath',
    description:
      'Format, validate, minify and compare JSON, explore it as a tree, query it with JSONPath and convert it to CSV. Runs in your browser; nothing is uploaded.',
    lead: 'Format, check, explore, query, compare and convert JSON.',
    sample: ['{"id":7,"tags":["a","b"],}', 'Line 1, column 25: remove the trailing comma'],
  },
  {
    id: 'markdown',
    path: '/markdown-studio',
    name: 'Markdown Studio',
    short: 'Markdown',
    title: 'Markdown Editor with Live Preview, PDF and Diagrams',
    description:
      'Write Markdown and watch it become a finished page. GitHub-flavoured, with diagrams, a table maker, four page styles, and PDF and HTML export. Free, no account.',
    lead: 'Write plain text and watch it become a finished page.',
    sample: ['# Field notes', 'A typeset page, a PDF or one HTML file'],
    images: 'https:',
  },
  {
    id: 'prompt',
    path: '/prompt-studio',
    name: 'Prompt Studio',
    short: 'Prompts',
    title: 'AI Prompt Templates with Variables and Versions',
    description:
      'Write AI prompts once and reuse them with fill-in blanks. Keep a library, compare versions word by word, and export as Markdown or JSON. Free, no account.',
    lead: 'Keep your best AI prompts, fill in the blanks and copy the result.',
    sample: ['Explain {{topic}} to {{reader}}', 'Explain black holes to a ten-year-old'],
  },
  {
    id: 'arch',
    path: '/architecture-diagram-builder',
    name: 'Architecture Diagram Builder',
    short: 'Architecture',
    title: 'Cloud Architecture Diagram Tool for AWS, Google and Azure',
    description:
      'Draw a cloud architecture diagram, switch it between AWS, Google Cloud and Azure, and see what breaks when a part fails. Export PNG, SVG or Mermaid. Free.',
    lead: 'Connect the parts, switch clouds in one click and see what goes down with what.',
    sample: ['Orders → Orders database', 'If the database stops, Orders and the shop go with it'],
  },
  {
    id: 'design',
    path: '/design-toolkit',
    name: 'Design Toolkit',
    short: 'Design',
    title: 'Palette, Gradient, Contrast, Shadow and SVG Tools',
    description:
      'Pick one colour and get a palette, gradient, readable text, shadows and corners that belong together, as CSS or Tailwind. Shrink SVG files too. Free, no account.',
    lead: 'Pick one colour and get a whole look, ready to paste into your code.',
    sample: ['#f2542d', '33 colours, a gradient, a shadow and readable text'],
  },
  {
    id: 'github',
    path: '/github-profile-analyzer',
    name: 'GitHub Profile Analyzer',
    short: 'GitHub',
    title: 'GitHub Profile Analyzer: Stats, Languages and Score',
    description:
      'Enter a GitHub username and see the account as tree rings: every year, project, language and star, with a score that shows its working. Free, no sign-in.',
    lead: 'See any GitHub account as tree rings, with a score that shows its working.',
    sample: ['torvalds', 'Years as rings, projects as dots, a score with reasons'],
    network: 'https://api.github.com',
    images: 'https://avatars.githubusercontent.com',
  },
  {
    id: 'portfolio',
    path: '/portfolio-generator',
    name: 'Portfolio Generator',
    short: 'Portfolio',
    title: 'Free Developer Portfolio Generator from GitHub',
    description:
      'Turn a GitHub username into a portfolio website. Edit the words, try four themes and download one HTML file to host anywhere, free. No account, no badge.',
    lead: 'Type a GitHub username, pick a look and download a finished website.',
    sample: ['github.com/you', 'One index.html, ready to put online'],
    network: 'https://api.github.com',
    images: 'https://avatars.githubusercontent.com',
  },
  {
    id: 'focus',
    path: '/focus-dashboard',
    name: 'Focus Dashboard',
    short: 'Focus',
    title: 'Pomodoro Timer with Tasks, Habits and Statistics',
    description:
      'A calm Pomodoro timer where night falls as you focus. Tasks, habits, a daily goal and statistics on one page, kept in your own browser. Free, no account.',
    lead: 'A timer, your tasks, your habits and an honest count of your focus.',
    sample: ['25:00  Finish the talk outline', '1 h 40 min today, 5 days in a row'],
  },
  {
    id: 'mock',
    path: '/mock-api-generator',
    name: 'Mock API Generator',
    short: 'Mock API',
    title: 'Mock API Generator: Build a Fake REST API from JSON',
    description:
      'Paste one JSON record and get a working REST API with realistic data. Try it in the page, then download a mock server that runs with Node.js. Free, no account.',
    lead: 'Show it one record and get a working API to build against.',
    sample: ['{"id":1042,"status":"paid"}', 'GET /orders  POST /orders  GET /orders/:id'],
  },
  {
    id: 'jwt',
    path: '/jwt-inspector',
    name: 'JWT Inspector',
    short: 'JWT',
    title: 'JWT Decoder and Claims Inspector',
    description:
      'Decode a JSON Web Token, read its claims in plain language and see when it expires. The token never leaves your browser.',
    lead: 'Decode a token, read its claims and find out why it was rejected.',
    sample: ['"exp": 1767225600', 'Expired 1 January 2026, 00:00 UTC'],
  },
  {
    id: 'regex',
    path: '/regex-playground',
    name: 'Regex Playground',
    short: 'Regex',
    title: 'Regex Tester with Plain-Language Explanations',
    description:
      'Test JavaScript regular expressions live, see every match and group, preview replacements, run test cases and read what each part of the pattern does.',
    lead: 'Test a pattern as you type and read what each part of it does.',
    sample: ['\\b\\d{4}-\\d{2}\\b', '4 digits, a hyphen, 2 digits, as a whole word'],
  },
  {
    id: 'cron',
    path: '/cron-builder',
    name: 'Cron Builder',
    short: 'Cron',
    title: 'Cron Expression Builder and Next Run Times',
    description:
      'Build a cron expression visually, read it in plain English and check its next run times in any timezone.',
    lead: 'Build a schedule, read it back and check when it will really run.',
    sample: ['30 9 * * 1-5', 'At 09:30 AM, Monday through Friday'],
  },
  {
    id: 'sql',
    path: '/sql-studio',
    name: 'SQL Studio',
    short: 'SQL',
    title: 'SQL Formatter, Converter and SQLite Playground',
    description:
      'Format SQL, convert common syntax between dialects, get a query explained and run it against a sample SQLite database in your browser.',
    lead: 'Format, explain and convert queries, then run them on a real SQLite database.',
    sample: ['SELECT TOP 5 [name] FROM users', 'SELECT "name" FROM users LIMIT 5'],
  },
  {
    id: 'api',
    path: '/api-playground',
    name: 'API Playground',
    short: 'API',
    title: 'Send HTTP Requests from Your Browser',
    description:
      'Send GET, POST, PUT, PATCH and DELETE requests, inspect responses, keep a local history and copy any request as cURL. No account.',
    lead: 'Send a request, read the response and copy it as cURL.',
    sample: ['POST /orders  {"qty":2}', "curl -X POST … --data-raw '{\"qty\":2}'"],
    network: 'any',
  },
]

export const toolById = (id: ToolId) => tools.find((t) => t.id === id)!
