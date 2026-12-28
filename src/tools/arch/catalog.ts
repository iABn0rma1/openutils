export type Cloud = 'any' | 'aws' | 'gcp' | 'azure'
export const CLOUDS: readonly (readonly [Cloud, string])[] = [['any', 'Plain'], ['aws', 'AWS'], ['gcp', 'Google Cloud'], ['azure', 'Azure']]

export type Family = 'people' | 'network' | 'compute' | 'data' | 'messaging' | 'trust'
/** White drawings sit on these, so each one is dark enough to read. */
export const FAMILIES: Record<Family, { name: string; color: string }> = {
  people: { name: 'People and apps', color: '#33413f' },
  network: { name: 'Network', color: '#0b6e99' },
  compute: { name: 'Compute', color: '#b84300' },
  data: { name: 'Data', color: '#2554c7' },
  messaging: { name: 'Messages', color: '#a81e68' },
  trust: { name: 'Security and watching', color: '#2c7031' },
}

export interface Part {
  family: Family
  /** The plain name, used when no cloud is chosen or a cloud has no close match. */
  any: string
  aws?: string
  gcp?: string
  azure?: string
  /** Drawn on a 24 by 24 grid with a 1.8 line. */
  icon: string
}

const part = (family: Family, any: string, clouds: [string, string, string] | null, icon: string): Part =>
  ({ family, any, icon, ...(clouds && { aws: clouds[0] || undefined, gcp: clouds[1] || undefined, azure: clouds[2] || undefined }) })

const DRUM = 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6'

export const PARTS = {
  user: part('people', 'People', null, 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4 3.6-7 8-7s8 3 8 7'),
  browser: part('people', 'Web app', null, 'M3 5h18v14H3zM3 9.5h18M6 7.2h.01M8.5 7.2h.01'),
  phone: part('people', 'Mobile app', null, 'M7 2.5h10v19H7zM10.5 18.5h3'),
  outside: part('people', 'Outside service', null, 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18'),

  dns: part('network', 'DNS', ['Route 53', 'Cloud DNS', 'Azure DNS'], 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5'),
  cdn: part('network', 'CDN', ['CloudFront', 'Cloud CDN', 'Azure Front Door'], 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4M12 10V3M12 21v-7M10.3 13l-6 3.5M13.7 13l6 3.5M10.3 11l-6-3.5M13.7 11l6-3.5'),
  balancer: part('network', 'Load balancer', ['Elastic Load Balancing', 'Cloud Load Balancing', 'Azure Load Balancer'], 'M3 12h6M9 12c4 0 3-7 8-7h3M9 12h11M9 12c4 0 3 7 8 7h3M18 3l2.5 2L18 7M18 10l2.5 2-2.5 2M18 17l2.5 2-2.5 2'),
  gateway: part('network', 'API gateway', ['API Gateway', 'API Gateway', 'API Management'], 'M4 21V8c0-3 3.600-5 8-5s8 2 8 5v13M9 21v-9h6v9M2.500 21h19'),

  server: part('compute', 'Server', ['EC2', 'Compute Engine', 'Virtual Machines'], 'M4 4h16v7H4zM4 13h16v7H4zM7.500 7.500h.01M7.500 16.500h.01M11 7.500h6M11 16.500h6'),
  container: part('compute', 'Containers', ['ECS', 'Cloud Run', 'Container Apps'], 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9'),
  cluster: part('compute', 'Kubernetes', ['EKS', 'GKE', 'AKS'], 'M12 3l7.500 4.300v9.400L12 21l-7.500-4.300V7.300zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 9V3M9.400 13.500l-4.900 3.200M14.600 13.500l4.900 3.200'),
  function: part('compute', 'Function', ['Lambda', 'Cloud Run functions', 'Azure Functions'], 'M13.500 2.500L5 13.500h6.500L10.500 21.500 19 10.500h-6.500z'),
  workflow: part('compute', 'Workflow', ['Step Functions', 'Workflows', 'Logic Apps'], 'M4 4h6v5H4zM14 15h6v5h-6zM7 9v8.500h7M14 4h6v5h-6zM10 6.500h4'),
  model: part('compute', 'AI model', ['Bedrock', 'Agent Platform', 'Microsoft Foundry'], 'M12 3c.8 5 3.200 7.600 8.500 9-5.300 1.400-7.700 4-8.500 9-.8-5-3.200-7.600-8.500-9C8.800 10.600 11.200 8 12 3'),

  sql: part('data', 'SQL database', ['RDS', 'Cloud SQL', 'Azure SQL Database'], `${DRUM}M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3`),
  documents: part('data', 'Document database', ['DynamoDB', 'Firestore', 'Cosmos DB'], `${DRUM}M9 13.500l-1.500 1.500L9 16.500M15 13.500l1.500 1.500-1.500 1.500`),
  cache: part('data', 'Cache', ['ElastiCache', 'Memorystore', 'Azure Managed Redis'], 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16M12 9v4.500l3 2M9.500 2.500h5'),
  storage: part('data', 'File storage', ['S3', 'Cloud Storage', 'Blob Storage'], 'M3.500 6h17l-2 14h-13zM3.500 6c0-1.700 3.800-3 8.500-3s8.500 1.300 8.500 3M8 11h8'),
  warehouse: part('data', 'Data warehouse', ['Redshift', 'BigQuery', 'Synapse Analytics'], 'M3 21V9l9-5.500L21 9v12M7 21v-5M12 21V11M17 21v-7'),
  search: part('data', 'Search', ['OpenSearch Service', '', 'Azure AI Search'], 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13M15.500 15.500L21 21'),

  queue: part('messaging', 'Queue', ['SQS', 'Pub/Sub', 'Service Bus'], 'M3 7h4.500v10H3zM9.750 7h4.500v10h-4.500zM16.500 7H21v10h-4.500z'),
  events: part('messaging', 'Event bus', ['EventBridge', 'Eventarc', 'Event Grid'], 'M3 12h18M7 12V6M17 12V6M12 12v6M7 6h.01M17 6h.01M12 18h.01M5.500 4.500h3v3h-3zM15.500 4.500h3v3h-3zM10.500 16.500h3v3h-3z'),
  stream: part('messaging', 'Stream', ['Kinesis', 'Pub/Sub', 'Event Hubs'], 'M3 7c3-3 6 3 9 0s6 3 9 0M3 12c3-3 6 3 9 0s6 3 9 0M3 17c3-3 6 3 9 0s6 3 9 0'),
  email: part('messaging', 'Email', ['SES', '', 'Communication Services'], 'M3 5.500h18v13H3zM3 6.500l9 7 9-7'),

  signin: part('trust', 'Sign-in', ['Cognito', 'Identity Platform', 'Entra External ID'], 'M8 11a4.500 4.500 0 1 1 4.200 3L10.500 16H8.500v2H6.500v2.500H3V17zM14.500 8.500h.01'),
  firewall: part('trust', 'Web firewall', ['AWS WAF', 'Cloud Armor', 'Azure WAF'], 'M12 3l8 3v6c0 4.500-3.300 7.700-8 9-4.700-1.300-8-4.500-8-9V6zM8.500 12l2.500 2.500 4.500-5'),
  secrets: part('trust', 'Secrets', ['Secrets Manager', 'Secret Manager', 'Key Vault'], 'M5 10.500h14V21H5zM8 10.500V7a4 4 0 0 1 8 0v3.500M12 14.500v3'),
  monitoring: part('trust', 'Monitoring', ['CloudWatch', 'Cloud Monitoring', 'Azure Monitor'], 'M2.500 12.500H7l2.500-7 5 13 2.500-6h4.500'),
} satisfies Record<string, Part>

export type PartId = keyof typeof PARTS
export const PART_IDS = Object.keys(PARTS) as PartId[]
export const isPart = (v: unknown): v is PartId => typeof v === 'string' && Object.hasOwn(PARTS, v)

/** What a part is called on a cloud. */
export const serviceName = (id: PartId, cloud: Cloud): string => (PARTS[id] as Part)[cloud] ?? PARTS[id].any
/** Parts with cloud names that this cloud has no close match for. */
export const lacks = (id: PartId, cloud: Cloud) => cloud !== 'any' && !!(PARTS[id] as Part).aws && !(PARTS[id] as Part)[cloud]
