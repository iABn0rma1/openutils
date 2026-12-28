import type { Portfolio } from './model'

/** A made-up person, shown until someone brings their own work. */
export const EXAMPLE: Portfolio = {
  name: 'Mara Lindqvist', role: 'Software engineer who makes maps', place: 'Gothenburg, Sweden', email: 'mara@example.com', photo: '',
  about: 'I build tools for people who work outdoors, where the signal is bad and the gloves stay on.\nBefore software I spent four seasons counting seabirds. It taught me to label things clearly and to save often.',
  links: [{ label: 'GitHub', url: 'https://github.com' }, { label: 'Writing', url: 'https://example.com' }],
  projects: [
    { name: 'Tideline', about: 'Offline tide maps for sea kayakers. The whole west coast fits in 9 MB.', url: 'https://example.com/tideline', tags: ['Rust', 'WebAssembly'], stars: 2140 },
    { name: 'Gloves On', about: 'Form fields big enough for cold hands, used by two rescue teams.', url: 'https://example.com/gloves', tags: ['TypeScript', 'Accessibility'], stars: 612 },
    { name: 'Birdcount', about: 'Turns a voice recording of a survey into a clean spreadsheet.', url: 'https://example.com/birdcount', tags: ['Python'], stars: 388 },
    { name: 'Softedge', about: 'Draws coastlines at any scale without the jagged corners.', url: 'https://example.com/softedge', tags: ['Go', 'Geometry'], stars: 97 },
  ],
  skills: ['Rust', 'TypeScript', 'Python', 'PostGIS', 'WebAssembly', 'Cartography', 'Accessibility'],
  jobs: [
    { title: 'Senior engineer', place: 'Norrsken Charts', when: '2022 to now', about: 'Lead the team behind the chart viewer that 40 harbours use every morning.' },
    { title: 'Engineer', place: 'Fjord Rescue', when: '2019 to 2022', about: 'Built the search planner that splits a coastline between boats.' },
  ],
  theme: 'poster', color: '', credit: false,
}
