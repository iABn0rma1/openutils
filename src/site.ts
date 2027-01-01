/** Brand, links and tool metadata. Everything that names the project lives here. */
export const site = {
  name: 'OpenUtils',
  url: 'https://openutils.vercel.app',
  repo: 'https://github.com/iABn0rma1/openutils',
  author: { name: 'iABnormal', url: 'https://iabnormal.com', email: 'whois@iabnormal.com' },
  /**
   * Where people can donate: a coffee on Ko-fi, a cupcake on Buy Me a Coffee.
   * Leave supportUrl empty to show only the GitHub star link.
   */
  supportUrl: 'https://ko-fi.com/iabnormal',
  cupcakeUrl: 'https://buymeacoffee.com/iabnormal',
}

export type ToolId = 'json' | 'jwt' | 'regex' | 'cron' | 'sql' | 'markdown' | 'mock' | 'design' | 'github' | 'arch' | 'focus' | 'time'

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
  network?: 'https://api.github.com'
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
    id: 'time',
    path: '/unix-timestamp-converter',
    name: 'Timestamp Converter',
    short: 'Timestamp',
    what: 'Unix timestamp to date, and date to epoch',
    title: 'Unix Timestamp Converter: Epoch to Date and Back',
    description:
      'Convert a Unix timestamp to a date, or a date to epoch time. Detects seconds, milliseconds, ISO 8601, SQL, FILETIME, .NET ticks and more. Free.',
    lead: 'Paste a timestamp to read it, or a date to get its timestamp. It works out the format for you.',
    sample: ['1767225600', 'Thursday, 1 January 2026, 00:00:00 UTC'],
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
]

export const toolById = (id: ToolId) => tools.find((t) => t.id === id)!

/** Tools that people tend to need next. */
export const RELATED: Record<ToolId, ToolId[]> = {
  time: ['cron', 'jwt', 'sql'], json: ['mock', 'jwt', 'time'], markdown: ['arch', 'github', 'focus'], arch: ['markdown', 'mock', 'sql'],
  design: ['arch', 'markdown', 'github'], github: ['markdown', 'design', 'focus'], focus: ['markdown', 'cron', 'github'], mock: ['json', 'arch', 'sql'],
  jwt: ['json', 'time', 'regex'], regex: ['json', 'cron', 'sql'], cron: ['time', 'regex', 'sql'], sql: ['json', 'time', 'mock'],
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
    path: '/current-unix-timestamp', tool: 'time', start: 'now', name: 'Current Unix Timestamp', what: 'epoch time now, in seconds and milliseconds',
    title: 'Current Unix Timestamp: Epoch Time Right Now',
    description: 'See the current Unix timestamp live, in seconds, milliseconds, microseconds and nanoseconds. Copy epoch time now, or get the code for 18 languages. Free.',
    headline: 'The time right now, as a number.', lead: 'Epoch time, ticking as you watch. Copy it, or see how to get it in your language.',
  },
  {
    path: '/date-to-unix-timestamp', tool: 'time', start: 'date', name: 'Date to Unix Timestamp', what: 'convert a date to epoch time',
    title: 'Date to Unix Timestamp: Convert to Epoch Time',
    description: 'Convert a date and time to a Unix timestamp in seconds or milliseconds. Pick any time zone, type the date any way you like and copy the epoch time. Free.',
    headline: 'From a date to a number.', lead: 'Type a date any way you like, choose its time zone and copy the epoch time.',
  },
  {
    path: '/iso-8601-converter', tool: 'time', start: 'iso', name: 'ISO 8601 Converter', what: 'ISO date to timestamp, and back',
    title: 'ISO 8601 Date Converter: To Unix and Readable',
    description: 'Convert an ISO 8601 or RFC 3339 date to a Unix timestamp or a readable date, and back. Handles offsets, Z, week dates and short forms. Free, no account.',
    headline: 'Make sense of the T and the Z.', lead: 'Read any ISO 8601 or RFC 3339 date, in your own time zone.',
  },
  {
    path: '/sql-timestamp-converter', tool: 'time', start: 'sql', name: 'SQL Timestamp Converter', what: 'Unix time to DATETIME in MySQL, PostgreSQL and more',
    title: 'SQL Timestamp Converter: Unix Time to DATETIME',
    description: 'Convert a Unix timestamp to SQL DATETIME and back. Get a ready query for MySQL, PostgreSQL, SQL Server, SQLite, Oracle, BigQuery or Snowflake. Free.',
    headline: 'Epoch in. DATETIME out.', lead: 'Convert the value, then copy the query that does it in your database.',
  },
  {
    path: '/discord-timestamp-generator', tool: 'time', start: 'discord', name: 'Discord Timestamp Generator', what: 'times that everyone sees in their own zone',
    title: 'Discord Timestamp Generator: Every Format',
    description: 'Make a Discord timestamp that shows the right time for everyone. Pick a date, preview all seven styles, including the countdown, and copy the tag. Free.',
    headline: 'One time. Right for everyone.', lead: 'Pick a date and copy the tag. Discord does the time zones.',
  },
  {
    path: '/excel-date-converter', tool: 'time', start: 'excel', name: 'Excel Date Converter', what: 'serial number to date and Unix time',
    title: 'Excel Serial Number to Date Converter',
    description: 'Turn an Excel serial number such as 46023 into a date or a Unix timestamp, and back. Includes the formulas, times and 1904 Mac dates. Free, no account.',
    headline: '46023 is a date. Really.', lead: 'Turn an Excel or Google Sheets number back into a day and a time.',
  },
  {
    path: '/windows-filetime-converter', tool: 'time', start: 'filetime', name: 'Windows FILETIME Converter', what: 'LDAP and Active Directory timestamps',
    title: 'LDAP, FILETIME and Active Directory Timestamps',
    description: 'Convert an 18-digit LDAP, Active Directory or Windows FILETIME timestamp to a date, and back. Read lastLogon, pwdLastSet and accountExpires. Free.',
    headline: 'Eighteen digits, one date.', lead: 'Read lastLogon, pwdLastSet and every other Windows time.',
  },
  {
    path: '/dotnet-ticks-converter', tool: 'time', start: 'ticks', name: '.NET Ticks Converter', what: 'C# DateTime.Ticks to date',
    title: '.NET Ticks to DateTime Converter for C#',
    description: 'Convert .NET ticks to a date, a Unix timestamp or ISO 8601, and any date back to ticks. With C# code for each direction. Free, runs in your browser.',
    headline: 'Every tick, told as a date.', lead: 'Paste DateTime.Ticks and read the date, or go the other way.',
  },
  {
    path: '/uuid-timestamp-extractor', tool: 'time', start: 'id', name: 'UUID Timestamp Extractor', what: 'dates from UUID, ObjectId, ULID and Snowflake IDs',
    title: 'UUID, ObjectId and Snowflake ID to Timestamp',
    description: 'Get the creation date out of an ID. Reads UUID v1, v6 and v7, MongoDB ObjectId, ULID, and Discord or Twitter Snowflake IDs. Free, nothing is uploaded.',
    headline: 'Your ID knows when it was made.', lead: 'Paste an ID and read the moment hidden inside it.',
  },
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
