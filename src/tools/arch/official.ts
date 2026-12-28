import type { Cloud, PartId } from './catalog'

// Only AWS has published its icons under a licence that lets a site like this one host them.
// Google states no terms for its set. Microsoft allows its set in diagrams and documentation, and says nothing about tools.
const files = import.meta.glob<string>('./aws/*.png', { eager: true, query: '?no-inline', import: 'default' })

const AWS: Partial<Record<PartId, string>> = {
  dns: 'Route53', cdn: 'CloudFront', balancer: 'ElasticLoadBalancing', gateway: 'APIGateway',
  server: 'EC2', container: 'ElasticContainerService', cluster: 'ElasticKubernetesService', function: 'Lambda', workflow: 'StepFunctions', model: 'Bedrock',
  sql: 'RDS', documents: 'DynamoDB', cache: 'ElastiCache', storage: 'SimpleStorageService', warehouse: 'Redshift', search: 'OpenSearchService',
  queue: 'SimpleQueueService', events: 'EventBridge', stream: 'Kinesis', email: 'SimpleEmailService',
  signin: 'Cognito', firewall: 'WAF', secrets: 'SecretsManager', monitoring: 'CloudWatch',
}

/** The address of the provider's own icon, if this site may show it. The files must stay as they are: no cropping, no new colours. */
export const official = (part: PartId, cloud: Cloud): string | undefined => (cloud === 'aws' ? files[`./aws/${AWS[part]}.png`] : undefined)

export const LICENCE = 'https://creativecommons.org/licenses/by-nd/2.0/'
export const SOURCE = 'https://github.com/awslabs/aws-icons-for-plantuml'
export const CREDIT = `AWS Architecture Icons (c) Amazon Web Services, Inc. or its affiliates, CC BY-ND 2.0, ${LICENCE}, from ${SOURCE}`
