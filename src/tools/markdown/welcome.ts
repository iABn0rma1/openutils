export const WELCOME = `# Write plainly. Publish beautifully.

Plain text on one side, a finished page on the other. **Everything you see here is Markdown**, set in type as it is written.

> [!TIP]
> This page is yours to edit. Click into the text and change this line.

## From idea to page

\`\`\`mermaid
flowchart LR
  Idea --> Draft --> Page
  Page --> PDF
  Page --> HTML
  Page --> Link
\`\`\`

Diagrams are drawn from a few words of text. Tables line themselves up:

| You need       | You get                      |
| -------------- | ---------------------------- |
| A README       | A true-to-GitHub preview     |
| A report       | A clean PDF with real text   |
| A quick page   | One HTML file, ready to send |

## Things to try

- [x] Watch a page set itself
- [ ] Tick this box, and see the text change with it
- [ ] Switch the style above to Blueprint
- [ ] Clear it all and write something of your own

\`\`\`js
const page = studio.write('your words')
page.export('pdf') // no sign-up, no watermark
\`\`\`

Your writing is saved in this browser and nowhere else.[^1]

[^1]: There is no server to send it to. The source code is public, so you can check.
`

export const DIAGRAMS: [string, string][] = [
  ['Flowchart', 'flowchart TD\n  Start([Start]) --> Check{Is it ready?}\n  Check -- Yes --> Ship[Ship it]\n  Check -- No --> Fix[Fix it]\n  Fix --> Check'],
  ['Sequence', 'sequenceDiagram\n  Browser->>API: POST /orders\n  API->>Database: Save order\n  Database-->>API: Order 42\n  API-->>Browser: 201 Created'],
  ['Timeline (Gantt)', 'gantt\n  title Launch plan\n  dateFormat YYYY-MM-DD\n  section Build\n  Design :a, 2027-01-04, 5d\n  Code :b, after a, 10d\n  section Ship\n  Test :c, after b, 4d'],
  ['Data model', 'erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ ITEM : contains\n  CUSTOMER {\n    int id\n    string name\n  }'],
  ['State', 'stateDiagram-v2\n  [*] --> Draft\n  Draft --> Review\n  Review --> Draft : changes\n  Review --> Published\n  Published --> [*]'],
  ['Pie chart', 'pie title Where the time went\n  "Writing" : 45\n  "Editing" : 35\n  "Formatting" : 5'],
]
