import type { ReactNode } from 'react'

/** Guides for the pages that are about one job. */
export const GUIDES: Record<string, ReactNode> = {
  '/json-diff': (
    <>
      <h2>How to compare two JSON files</h2>
      <ul>
        <li>Paste the old version on the left, or open it as a file.</li>
        <li>Paste the new version under "Compare with".</li>
        <li>Read the list. Each line says what was added, removed or changed, and where.</li>
      </ul>
      <p>The place is written as a path. <code>$.store.books[0].price</code> is the price of the first book in the store.</p>
      <h2>What counts as a difference</h2>
      <p>A plain text diff compares lines. This difference checker compares the data itself. </p>
      <p>
        This compares data, not text. Spaces, line breaks and the order of keys do not matter, because JSON objects have no order. <code>1</code> and <code>1.0</code> are
        the same number. <code>1</code> and <code>"1"</code> are not the same, because one is a number and the other is text.
      </p>
      <p>A text diff, like the one in Git, reports all of these as changes. That is why it can light up a whole file after a formatter has touched it.</p>
      <h2>How lists are compared</h2>
      <p>
        The order of a list does matter. If you insert one item at the top, you see one added item, not a change on every line after it. An item that moved shows up as
        removed in one place and added in another.
      </p>
      <h2>Comparing API responses</h2>
      <p>
        Save the response before and after a change, then compare the two. Expect noise from values that differ every time, such as timestamps and request IDs. Look first
        for removed fields and for values whose type changed, because those are the ones that break the apps that read them.
      </p>
    </>
  ),
  '/json-to-csv': (
    <>
      <h2>How to convert JSON to CSV</h2>
      <ul>
        <li>Paste your JSON on the left, open a file or drop one on the panel.</li>
        <li>Check the table. It shows the first 100 rows, and the export has all of them.</li>
        <li>Choose a separator, then copy the CSV or download it.</li>
      </ul>
      <h2>What happens to nested data</h2>
      <p>A JSON array of objects is the easy case: one object, one row. Anything deeper is flattened like this.</p>
      <p>
        CSV is flat and JSON is not, so something has to give. Each item in the list becomes a row. An object inside it becomes several columns, named after the path to each
        value: <code>{'{"stock": {"shelf": 4}}'}</code> becomes a column called <code>stock.shelf</code>. A list inside a row stays in one cell, written as JSON.
      </p>
      <p>Items do not need the same fields. The table gets a column for every field that appears anywhere, and the gaps stay empty.</p>
      <h2>My data is wrapped in another object</h2>
      <p>
        APIs often answer with something like <code>{'{"page": 1, "data": [...]}'}</code>. If there is only one list of objects in the document, that list is used. If there are several, the document
        becomes a single row. To export one of them, pull it out first with the JSONPath tab, then paste the result back.
      </p>
      <h2>Opening the file in Excel</h2>
      <ul>
        <li><strong>Everything lands in one column.</strong> In countries that write decimals with a comma, Excel expects semicolons. Choose Semicolon and download again.</li>
        <li><strong>Long numbers change.</strong> Excel keeps 15 digits and rounds the rest. Import the file with Data, From Text/CSV, and set ID columns to Text.</li>
        <li><strong>Leading zeros vanish.</strong> The cause and the fix are the same as for long numbers.</li>
        <li><strong>Accents look wrong.</strong> The file is UTF-8. Choose "65001: Unicode (UTF-8)" when you import it.</li>
      </ul>
      <p>The conversion itself does not round anything. Numbers go into the CSV exactly as they were written.</p>
    </>
  ),
  '/jsonpath-tester': (
    <>
      <h2>JSONPath cheat sheet</h2>
      <p>The syntax fits in nine examples:</p>
      <ul>
        <li><code>$</code> is the whole document. Every query starts with it.</li>
        <li><code>$.store.name</code> follows keys. Use <code>$['first name']</code> when a key has spaces or symbols.</li>
        <li><code>$.store.books[0]</code> is the first item, and <code>[-1]</code> is the last.</li>
        <li><code>$.store.books[0:2]</code> is a slice: the first two items.</li>
        <li><code>$.store.books[*].title</code> is the title of every book.</li>
        <li><code>$..price</code> finds every price, however deep it is.</li>
        <li><code>$.store.books[?@.price &lt; 11]</code> keeps the books that cost less than 11.</li>
        <li><code>$.store.books[?@.stock.shelf == 0 && @.stock.warehouse &gt; 0]</code> combines two conditions.</li>
        <li><code>$.store.books[?length(@.title) &gt; 10]</code> uses a function.</li>
      </ul>
      <p>All of these work on the example in the page, so you can try them one by one.</p>
      <h2>Why a query works here but not in my library</h2>
      <p>
        JSONPath was described in a blog post in 2007 and only became a standard, RFC 9535, in 2024. Libraries written in between made their own choices. This page follows the
        standard. The usual differences are:
      </p>
      <ul>
        <li>Older libraries want parentheses around a filter: <code>[?(@.price &gt; 10)]</code>. That form works here too.</li>
        <li>Some allow <code>@.length</code>. The standard has <code>length(@)</code>.</li>
        <li>PostgreSQL and MySQL have path languages that look similar but are not the same.</li>
      </ul>
      <h2>No matches?</h2>
      <ul>
        <li>Keys are case-sensitive. <code>$.Store</code> does not find <code>store</code>.</li>
        <li>Text and numbers never match. <code>[?@.id == 7]</code> does not find <code>"7"</code>.</li>
        <li>A list needs an index or <code>[*]</code>. <code>$.store.books.title</code> looks for a title on the list itself.</li>
      </ul>
      <p>The result shows the full path of each match, which you can copy into code as it is.</p>
    </>
  ),
}
