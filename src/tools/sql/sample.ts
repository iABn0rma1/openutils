/** A small shop. Generated from fixed rules, so everyone sees the same data. */
export function sampleSql(): string {
  const customers = ['Amara Obi|Lagos|NG', 'Jonas Weber|Berlin|DE', 'Priya Nair|Kochi|IN', 'Lucía Torres|Madrid|ES', 'Tom Hughes|Leeds|GB', 'Mei Tanaka|Osaka|JP', 'Sofia Rossi|Turin|IT', 'Noah Tremblay|Montréal|CA', 'Aisha Khan|Lahore|PK', 'Erik Lind|Malmö|SE']
  const products = ['Notebook, A5|Stationery|6.5', 'Fountain pen|Stationery|24', 'Desk lamp|Home|39.9', 'Ceramic mug|Kitchen|12', 'Pour-over dripper|Kitchen|18.5', 'Canvas tote|Bags|16', 'Travel backpack|Bags|89', 'Wall calendar|Stationery|14']
  const statuses = ['delivered', 'delivered', 'delivered', 'shipped', 'pending', 'cancelled']
  const q = (s: string) => `'${s.replaceAll("'", "''")}'`
  const day = (n: number) => new Date(Date.UTC(2026, 0, 3) + n * 86_400_000).toISOString().slice(0, 10)
  const orders: string[] = []
  const items: string[] = []
  for (let i = 1; i <= 60; i++) {
    // Customers 9 and 10 never order, so outer joins have something to show.
    const customer = ((i * 7) % 8) + 1
    orders.push(`(${i},${customer},${q(day(i * 5))},${q(statuses[(i * 5) % statuses.length])})`)
    for (let k = 0; k <= i % 3; k++) items.push(`(${i},${((i + k * 3) % products.length) + 1},${((i + k) % 4) + 1})`)
  }
  return `
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT, country TEXT);
CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT, price REAL);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(id), ordered_on TEXT, status TEXT);
CREATE TABLE order_items (order_id INTEGER REFERENCES orders(id), product_id INTEGER REFERENCES products(id), quantity INTEGER, PRIMARY KEY (order_id, product_id));
INSERT INTO customers VALUES ${customers.map((c, i) => `(${i + 1},${c.split('|').map(q).join(',')})`).join(',')};
INSERT INTO products VALUES ${products.map((p, i) => { const [n, c, price] = p.split('|'); return `(${i + 1},${q(n)},${q(c)},${price})` }).join(',')};
INSERT INTO orders VALUES ${orders.join(',')};
INSERT INTO order_items VALUES ${items.join(',')};`
}

export const QUERIES: [string, string][] = [
  ['Best customers', `SELECT c.name, COUNT(DISTINCT o.id) AS orders, ROUND(SUM(i.quantity * p.price), 2) AS spent
FROM customers c
JOIN orders o ON o.customer_id = c.id
JOIN order_items i ON i.order_id = o.id
JOIN products p ON p.id = i.product_id
WHERE o.status <> 'cancelled'
GROUP BY c.id, c.name
ORDER BY spent DESC
LIMIT 5;`],
  ['Customers with no orders', `SELECT c.name, c.city
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL;`],
  ['Monthly sales, running total', `WITH monthly AS (
  SELECT strftime('%Y-%m', o.ordered_on) AS month, SUM(i.quantity * p.price) AS sales
  FROM orders o
  JOIN order_items i ON i.order_id = o.id
  JOIN products p ON p.id = i.product_id
  GROUP BY month
)
SELECT month, ROUND(sales, 2) AS sales, ROUND(SUM(sales) OVER (ORDER BY month), 2) AS running_total
FROM monthly
ORDER BY month;`],
  ['Best seller in each category', `SELECT category, name, sold
FROM (
  SELECT p.category, p.name, SUM(i.quantity) AS sold,
    ROW_NUMBER() OVER (PARTITION BY p.category ORDER BY SUM(i.quantity) DESC) AS place
  FROM products p
  JOIN order_items i ON i.product_id = p.id
  GROUP BY p.id
) AS ranked
WHERE place = 1
ORDER BY sold DESC;`],
]
