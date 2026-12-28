import type { ReactNode } from 'react'

/** The example on the formatter page: correct, and hard to read. */
export const MESSY = `select c.name,count(distinct o.id) as orders,round(sum(i.quantity*p.price),2) as spent from customers c join orders o on o.customer_id=c.id join order_items i on i.order_id=o.id join products p on p.id=i.product_id where o.status<>'cancelled' group by c.id,c.name order by spent desc limit 5;`

/** The example on the converter page, written for SQL Server. */
export const ODD = `SELECT TOP 5 [name], ISNULL([city], 'Unknown') AS [city], LEN([name]) AS [letters]
FROM [customers]
WHERE [signed_up] < GETDATE()
ORDER BY [name];`

/** Guides for the pages that are about one job. */
export const GUIDES: Record<string, ReactNode> = {
  '/sql-formatter': (
    <>
      <h2>How to format a SQL query</h2>
      <ul>
        <li>Paste the query. One long line from a log is fine.</li>
        <li>Under "Written for", choose the database it belongs to.</li>
        <li>Press Format, then copy the result.</li>
      </ul>
      <p>Only the layout changes. Names, values and comments stay as they are. Turn off "Upper-case keywords" if you like them small.</p>
      <h2>Is it a SQL validator too?</h2>
      <p>
        Partly. Pretty print fails if the formatter cannot read the query, and the Explain tab points out common mistakes. A beautifier cannot know your tables, so only your database can say
        whether a column exists.
      </p>
      <h2>Why the database matters</h2>
      <p>
        The same symbol can mean different things. A backtick is a quoted name in MySQL and an error in PostgreSQL. Square brackets are names in SQL Server and lists in PostgreSQL. If a
        query does not format, this setting is the first thing to check.
      </p>
      <h2>Reading a query you did not write</h2>
      <p>The Explain tab goes through the query in the order the database thinks about it, not the order it is written in:</p>
      <ul>
        <li><code>FROM</code> and <code>JOIN</code> collect the rows.</li>
        <li><code>WHERE</code> throws rows away.</li>
        <li><code>GROUP BY</code> folds the rest into groups, and <code>HAVING</code> throws groups away.</li>
        <li><code>SELECT</code> works out the columns.</li>
        <li><code>ORDER BY</code> and <code>LIMIT</code> come last.</li>
      </ul>
      <p>That order explains a common error: in most databases <code>WHERE</code> cannot use a name you made up in <code>SELECT</code>, because it does not exist yet.</p>
      <h2>Is it safe to paste a work query here?</h2>
      <p>The query is formatted in your browser and is not sent anywhere. A share link does contain the query, so check it for customer data before you send one.</p>
    </>
  ),
  '/sql-converter': (
    <>
      <h2>How to convert a query</h2>
      <ul>
        <li>Paste it, and under "Written for" choose the database it comes from.</li>
        <li>Choose the database you are moving to.</li>
        <li>Read both lists: what was changed, and what is left for you.</li>
      </ul>
      <h2>The same thing in four databases</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead><tr><th className="py-2 pr-5">Job</th><th className="py-2 pr-5">PostgreSQL</th><th className="py-2 pr-5">MySQL</th><th className="py-2 pr-5">SQL Server</th><th className="py-2">SQLite</th></tr></thead>
          <tbody>
            {[
              ['First 5 rows', 'LIMIT 5', 'LIMIT 5', 'TOP 5', 'LIMIT 5'],
              ['Quote a name', '"name"', '`name`', '[name]', '"name"'],
              ['Replace a NULL', 'COALESCE(a, b)', 'COALESCE(a, b)', 'COALESCE(a, b)', 'COALESCE(a, b)'],
              ['Length of text', 'LENGTH(a)', 'CHAR_LENGTH(a)', 'LEN(a)', 'LENGTH(a)'],
              ['Time now', 'CURRENT_TIMESTAMP', 'CURRENT_TIMESTAMP', 'CURRENT_TIMESTAMP', 'CURRENT_TIMESTAMP'],
              ['Join text', 'a || b', 'CONCAT(a, b)', 'CONCAT(a, b)', 'a || b'],
              ['List in one cell', "STRING_AGG(a, ',')", 'GROUP_CONCAT(a)', "STRING_AGG(a, ',')", 'GROUP_CONCAT(a)'],
            ].map(([job, ...cells]) => (
              <tr key={job} className="border-t border-line"><th className="py-2 pr-5 font-medium">{job}</th>{cells.map((c, i) => <td key={i} className="py-2 pr-5"><code>{c}</code></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Not a word-for-word translator</h2>
      <p>
        Each database speaks its own dialect. SQL Server's is called T-SQL, or tsql in many tools. Going from T-SQL to MySQL, the usual changes are <code>TOP</code> to
        {' '}<code>LIMIT</code>, square brackets to backticks and <code>GETDATE()</code> to <code>NOW()</code>.
      </p>
      <h2>What it will not guess</h2>
      <p>
        Date arithmetic, upserts, casts, JSON operators and automatic IDs work differently in each database. A tool that rewrites them silently gives you a query that runs and returns the
        wrong rows. Here they are listed with a hint, and you decide.
      </p>
      <h2>Differences that survive a correct conversion</h2>
      <ul>
        <li><strong>Upper and lower case.</strong> <code>'Ada' = 'ada'</code> is usually true in MySQL and SQL Server, and false in PostgreSQL and SQLite.</li>
        <li><strong>Dividing whole numbers.</strong> <code>5 / 2</code> is 2.5 in MySQL and 2 in the other three.</li>
        <li><strong>Where NULL sorts.</strong> PostgreSQL puts it last in ascending order. The other three put it first.</li>
        <li><strong>Trailing spaces.</strong> SQL Server's <code>LEN</code> does not count them. The others do.</li>
      </ul>
      <p>Run the old and the new query on the same data and compare the results before you rely on it.</p>
    </>
  ),
}
