export interface Template {
  name: string
  source: string
  flags: string
  text: string
  replacement: string
  pass: string[]
  fail: string[]
}

export const templates: Template[] = [
  {
    name: 'ISO date', source: '\\b(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])\\b', flags: 'g',
    text: 'Ordered 2026-03-14, shipped 2026-03-17.\nNot dates: 2026-13-01, 26-3-1.', replacement: '$<day>/$<month>/$<year>',
    pass: ['2026-03-14'], fail: ['2026-13-01', '26-3-1'],
  },
  {
    name: 'Email address', source: '[\\w.+-]+@[A-Za-z\\d-]+(?:\\.[A-Za-z\\d-]+)+', flags: 'g',
    text: 'Write to help@example.com or first.last+tag@mail.example.co.uk, not to @someone.', replacement: '[email]',
    pass: ['help@example.com', 'a.b+c@mail.example.co.uk'], fail: ['help@', '@someone'],
  },
  {
    name: 'URL', source: 'https?:\\/\\/[^\\s<>"]+[^\\s<>".,;:!?)]', flags: 'gi',
    text: 'See https://example.com/docs?page=2#top, or http://localhost:3000.', replacement: '<$&>',
    pass: ['https://example.com/docs'], fail: ['ftp://example.com', 'example.com'],
  },
  {
    name: 'IPv4 address', source: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)(?:\\.(?!$)|\\b)){4}', flags: 'g',
    text: 'Allowed: 192.168.1.10 and 10.0.0.255. Invalid: 300.1.1.1', replacement: 'x.x.x.x',
    pass: ['192.168.1.10', '0.0.0.0'], fail: ['1.2.3', 'localhost'],
  },
  {
    name: 'Hex colour', source: '#(?:[\\da-f]{6}|[\\da-f]{3})\\b', flags: 'gi',
    text: 'color: #0088f8; background: #FFF; not: #12345', replacement: 'var(--color)',
    pass: ['#0088f8', '#FFF'], fail: ['#12345', '0088f8'],
  },
  {
    name: 'UUID', source: '\\b[\\da-f]{8}-(?:[\\da-f]{4}-){3}[\\da-f]{12}\\b', flags: 'gi',
    text: 'id=3f2504e0-4f89-41d3-9a0c-0305e82c3301', replacement: '<uuid>',
    pass: ['3f2504e0-4f89-41d3-9a0c-0305e82c3301'], fail: ['3f2504e0-4f89-41d3'],
  },
  {
    name: 'Repeated word', source: '\\b(\\w+)\\s+\\1\\b', flags: 'gi',
    text: 'This is is a sentence with the the same word twice.', replacement: '$1',
    pass: ['the the'], fail: ['the then'],
  },
  {
    name: 'Trailing spaces', source: '[ \\t]+$', flags: 'gm',
    text: 'clean line\nline with spaces   \nanother one \t', replacement: '',
    pass: ['spaces  '], fail: ['no spaces'],
  },
]
