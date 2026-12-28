import type { Cloud, PartId } from './catalog'
import type { Diagram, Line, Zone } from './model'

type Row = [id: string, part: PartId, name: string, x: number, y: number]
type Link = [from: string, to: string, label?: string, dashed?: boolean]

const make = (title: string, cloud: Cloud, rows: Row[], links: Link[], zones: Omit<Zone, 'id'>[]): Diagram => ({
  title, paper: 'light',
  items: rows.map(([id, part, name, x, y]) => ({ id, part, cloud, name, x, y })),
  lines: links.map(([from, to, label = '', dashed = false], i): Line => ({ id: `l${i + 1}`, from, to, label, dashed })),
  zones: zones.map((z, i) => ({ id: `z${i + 1}`, ...z })),
})

export const STARTERS: Diagram[] = [
  make('Online shop', 'aws', [
    ['shop', 'browser', 'Shop', 0, 130], ['cdn', 'cdn', '', 270, 0], ['files', 'storage', 'Product photos', 540, 0],
    ['door', 'gateway', '', 270, 130], ['orders', 'container', 'Orders', 540, 130], ['pay', 'outside', 'Card payments', 820, 0],
    ['db', 'sql', 'Orders database', 820, 130], ['cache', 'cache', 'Baskets', 540, 250],
    ['queue', 'queue', 'New orders', 820, 250], ['mail', 'function', 'Send receipt', 820, 370], ['signin', 'signin', '', 270, 250],
  ], [
    ['shop', 'cdn'], ['cdn', 'files'], ['shop', 'door'], ['shop', 'signin'], ['door', 'orders'], ['orders', 'pay'], ['orders', 'db'], ['orders', 'cache'], ['orders', 'queue', '', true], ['queue', 'mail', '', true],
  ], [{ name: 'Private network', x: 512, y: 85, w: 546, h: 247 }]),
  make('Ask your documents', 'gcp', [
    ['team', 'user', 'Staff', 0, 170], ['app', 'browser', 'Help desk', 260, 170], ['api', 'container', 'Answers', 540, 170],
    ['search', 'search', 'Find passages', 830, 60], ['model', 'model', 'Write the answer', 830, 170], ['log', 'documents', 'Past questions', 830, 280],
    ['docs', 'storage', 'Company files', 260, 420], ['ingest', 'function', 'Cut into passages', 540, 420], ['embed', 'model', 'Turn into numbers', 830, 420],
  ], [
    ['team', 'app'], ['app', 'api', 'asks'], ['api', 'search'], ['api', 'model'], ['api', 'log', '', true], ['docs', 'ingest', 'new file', true], ['ingest', 'embed'],
  ], [{ name: 'Every question', x: 510, y: 15, w: 546, h: 355 }, { name: 'Once per file', x: 230, y: 385, w: 826, h: 125 }]),
  make('Live delivery tracking', 'azure', [
    ['vans', 'phone', 'Driver app', 0, 60], ['stream', 'stream', 'Van positions', 280, 60], ['work', 'function', 'Match to route', 560, 60],
    ['now', 'cache', 'Where vans are', 850, 60], ['history', 'warehouse', 'History', 850, 190], ['api', 'container', 'Tracking', 560, 320],
    ['page', 'browser', 'Track my parcel', 0, 320], ['door', 'gateway', '', 280, 320], ['alert', 'monitoring', '', 850, 320],
  ], [
    ['vans', 'stream', 'GPS'], ['stream', 'work', '', true], ['work', 'now'], ['work', 'history'], ['page', 'door'], ['door', 'api'], ['api', 'now'], ['api', 'alert', '', true],
  ], []),
  make('Simple website', 'any', [
    ['people', 'user', 'Visitors', 0, 110], ['dns', 'dns', '', 270, 0], ['lb', 'balancer', '', 270, 110], ['a', 'server', 'Server 1', 560, 50], ['b', 'server', 'Server 2', 560, 170], ['db', 'sql', '', 850, 110],
  ], [['people', 'dns', '', true], ['people', 'lb'], ['lb', 'a'], ['lb', 'b'], ['a', 'db'], ['b', 'db']], []),
]
