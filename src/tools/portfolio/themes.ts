import type { ThemeId } from './model'

export interface Theme { id: ThemeId; name: string; hint: string; color: string; paper: string; families: string[]; css: string }

const BASE = `
*, ::before, ::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
body { margin: 0; background: var(--paper); color: var(--ink); overflow-wrap: break-word; -webkit-font-smoothing: antialiased; }
h1, h2, h3, p, ul, ol, dl, dd { margin: 0; padding: 0; }
h1, h2, h3 { text-wrap: balance; } ul, ol { list-style: none; } img { display: block; max-width: 100%; height: auto; }
a { color: inherit; } :focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { *, ::before, ::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; } }
`

/** Every theme styles the same page, so changing the look never changes the words. */
export const THEMES: Theme[] = [
  {
    id: 'poster', name: 'Poster', hint: 'Loud and simple', color: '#ff5a1f', paper: '#ffffff', families: ['Bricolage Grotesque Variable'],
    css: `
body { font: 500 1.125rem/1.55 'Bricolage Grotesque Variable', system-ui, sans-serif; }
header { position: relative; display: grid; align-content: space-between; gap: 3rem; min-height: min(92vh, 52rem); padding: clamp(1.25rem, 4vw, 3.5rem); background: var(--accent); color: var(--on); overflow: hidden; }
h1 { font-size: min(var(--fit) * 1vw, 24rem); line-height: .82; font-weight: 800; font-stretch: 75%; letter-spacing: -.02em; margin-left: -.04em; overflow-wrap: anywhere; order: 2; }
h1 span { display: block; }
.intro { order: 1; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 1.5rem; font-size: clamp(1.15rem, 2.2vw, 1.7rem); line-height: 1.25; font-weight: 600; }
.intro > div { max-width: 24ch; }
.photo { width: clamp(7rem, 20vw, 15rem); aspect-ratio: 1; object-fit: cover; rotate: 5deg; border: .5rem solid var(--on); }
.links { order: 3; display: flex; flex-wrap: wrap; gap: .4rem 1.75rem; font-weight: 700; } .links a { text-underline-offset: .25em; text-decoration-thickness: 2px; }
section { padding: clamp(3rem, 8vw, 7rem) clamp(1.25rem, 4vw, 3.5rem) 0; }
h2 { font-size: clamp(2.2rem, 6vw, 4.5rem); line-height: .95; font-weight: 800; font-stretch: 75%; letter-spacing: -.012em; margin-bottom: 2rem; }
.about p { max-width: 34ch; font-size: clamp(1.5rem, 3.2vw, 2.5rem); line-height: 1.22; letter-spacing: -.015em; } .about p + p { margin-top: 1em; } .about h2 { display: none; }
.work ol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 1rem; }
.work li.project { display: flex; flex-direction: column; min-height: 17rem; padding: 1.5rem; background: var(--ink); color: var(--paper); transition: background .2s, color .2s; }
.work li.project:first-child { grid-column: 1 / -1; min-height: 22rem; background: var(--accent); color: var(--on); }
.work li.project:hover { background: var(--accent); color: var(--on); } .work li.project:first-child:hover { background: var(--ink); color: var(--paper); }
h3 { font-size: clamp(1.9rem, 4vw, 3rem); line-height: 1; font-weight: 800; font-stretch: 80%; letter-spacing: -.012em; } h3 a { text-decoration: none; }
.project:first-child h3 { font-size: clamp(2.6rem, 9vw, 7rem); } .project p { margin-top: .9rem; max-width: 46ch; }
.tags { display: flex; flex-wrap: wrap; gap: .3rem 1.1rem; margin-top: auto; padding-top: 1.5rem; font-size: 1rem; font-weight: 700; } .stars { font-weight: 700; }
.skills ul { display: flex; flex-wrap: wrap; gap: .1em .6em; font-size: clamp(1.6rem, 4.4vw, 3.4rem); line-height: 1.12; font-weight: 700; font-stretch: 85%; letter-spacing: -.02em; }
.skills li:nth-child(3n+1) { color: var(--link); }
.job { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); gap: .5rem 2rem; padding: 1.5rem 0; border-top: 4px solid var(--ink); } .job h3 { font-size: 1.6rem; }
footer { margin-top: clamp(3rem, 8vw, 7rem); padding: clamp(2.5rem, 7vw, 6rem) clamp(1.25rem, 4vw, 3.5rem); background: var(--accent); color: var(--on); }
.mail { display: inline-block; font-size: clamp(1.3rem, 5.2vw, 4.4rem); line-height: 1.1; font-weight: 800; font-stretch: 80%; letter-spacing: -.03em; text-underline-offset: .12em; text-decoration-thickness: .06em; } .credit { margin-top: 2rem; font-size: 1rem; }`,
  },
  {
    id: 'journal', name: 'Journal', hint: 'Quiet, for reading', color: '#1f4fd8', paper: '#ffffff', families: ['Newsreader Variable'],
    css: `
body { font: 400 1.25rem/1.6 'Newsreader Variable', Georgia, serif; }
header, section, footer { width: min(100% - 2.5rem, 62rem); margin-inline: auto; }
header { display: grid; grid-template-columns: 1fr auto; gap: 1rem 3rem; align-items: end; padding: clamp(3rem, 11vw, 8rem) 0 2.5rem; }
h1 { grid-column: 1; font-size: clamp(3.2rem, 9.5vw, 7rem); line-height: .95; font-weight: 400; letter-spacing: -.035em; } h1 span { display: block; }
.intro { display: contents; } .intro > div { grid-column: 1; font-size: 1.45rem; line-height: 1.4; color: var(--soft); }
.photo { grid-column: 2; grid-row: 1 / span 2; width: clamp(6.5rem, 21vw, 14rem); aspect-ratio: 4 / 5; object-fit: cover; filter: grayscale(1) contrast(1.05); }
.links { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: .25rem 1.6rem; margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid var(--ink); }
a { color: var(--link); text-decoration-thickness: 1px; text-underline-offset: .2em; }
section { padding-top: clamp(2.5rem, 7vw, 5rem); display: grid; grid-template-columns: 13rem 1fr; gap: 1rem 2.5rem; align-items: start; }
h2 { font-size: 1.25rem; font-weight: 600; line-height: 1.6; }
.about .body { max-width: 34em; font-size: 1.45rem; line-height: 1.5; } .about p + p { margin-top: .8em; }
.about p:first-child::first-letter { float: left; font-size: 4.1em; line-height: .78; padding: .06em .08em 0 0; color: var(--link); }
.project { padding-bottom: 2rem; margin-bottom: 2rem; border-bottom: 1px solid var(--line); } .project:last-child { border: 0; margin: 0; }
h3 { font-size: 2.1rem; line-height: 1.15; font-weight: 500; letter-spacing: -.015em; } h3 a { text-decoration: none; } h3 a:hover { text-decoration: underline; }
.project p { margin-top: .35rem; max-width: 36em; } .tags { display: flex; flex-wrap: wrap; gap: 0 1.1rem; margin-top: .5rem; font-size: 1.05rem; color: var(--soft); }
.skills ul { display: block; font-size: 1.45rem; line-height: 1.5; } .skills li { display: inline; } .skills li:not(:last-child)::after { content: ', '; } .skills li:last-child::after { content: '.'; }
.job { margin-bottom: 2rem; } .job h3 { font-size: 1.55rem; } .job .when { color: var(--soft); }
footer { margin-top: clamp(3rem, 8vw, 6rem); padding: 1.5rem 0 5rem; border-top: 1px solid var(--ink); } footer h2 { font-size: 1.45rem; font-weight: 400; } .mail { font-size: clamp(1.5rem, 4.6vw, 2.8rem); letter-spacing: -.02em; } .credit { margin-top: 2rem; font-size: 1.05rem; color: var(--soft); }
@media (max-width: 44rem) { section { grid-template-columns: 1fr; gap: .75rem; } header { grid-template-columns: 1fr; } .photo { grid-column: 1; grid-row: auto; order: -1; } }`,
  },
  {
    id: 'console', name: 'Console', hint: 'For terminal people', color: '#ffd23f', paper: '#101418', families: ['Commit Mono'],
    css: `
body { font: 400 .98rem/1.7 'Commit Mono', ui-monospace, Menlo, monospace; }
header, section, footer { width: min(100% - 2.5rem, 68rem); margin-inline: auto; }
header { padding: clamp(2.5rem, 8vw, 6rem) 0 0; }
h1 { font-size: clamp(2.1rem, 7.4vw, 5.2rem); line-height: 1.05; font-weight: 700; letter-spacing: -.06em; color: var(--accent); } h1 span { display: inline; }
h1::after { content: ''; display: inline-block; width: .55em; height: .86em; margin-left: .18em; vertical-align: -.08em; background: var(--accent); animation: blink 1.1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }
.intro { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1.5rem; margin-top: 1.5rem; font-size: 1.15rem; } .photo { width: 8rem; aspect-ratio: 1; object-fit: cover; border: 1px solid var(--line); order: 2; }
.links { display: flex; flex-wrap: wrap; gap: .3rem 1.5rem; margin-top: 1.5rem; } a { text-decoration-color: var(--accent); text-underline-offset: .3em; } a:hover { background: var(--accent); color: var(--on); text-decoration: none; }
section, footer { margin-top: clamp(2.5rem, 6vw, 4.5rem); border: 1px solid var(--line); padding: 0 1.25rem 1.5rem; }
h2 { display: table; margin: -.95em 0 1.1rem -.5rem; padding: 0 .5rem; background: var(--paper); color: var(--accent); font-size: 1.05rem; line-height: 1.8; font-weight: 700; }
.about p { max-width: 70ch; } .about p + p { margin-top: 1em; }
.project { display: grid; grid-template-columns: minmax(12rem, 18rem) 1fr; gap: .1rem 2rem; padding: .95rem 0; } .project + .project, .job + .job { border-top: 1px dashed var(--line); }
h3 { font-size: 1rem; font-weight: 700; line-height: 1.7; } .project > p, .tags { grid-column: 2; } .project h3 { grid-row: span 2; }
.tags { display: flex; flex-wrap: wrap; gap: 0 1.2rem; color: var(--soft); }
.skills ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: .1rem 1.5rem; } .skills li::before { content: '+ '; color: var(--accent); }
.job { padding: .95rem 0; } .when { color: var(--soft); } .mail { font-size: clamp(1rem, 3.4vw, 1.7rem); font-weight: 700; } footer { margin-bottom: 4rem; } .credit { margin-top: 1rem; color: var(--soft); }
@media (max-width: 44rem) { .project { grid-template-columns: 1fr; } .project > p, .tags { grid-column: 1; } }`,
  },
  {
    id: 'index', name: 'Index', hint: 'Everything in reach', color: '#00a870', paper: '#eef1f0', families: ['Schibsted Grotesk Variable'],
    css: `
body { font: 400 1.05rem/1.55 'Schibsted Grotesk Variable', system-ui, sans-serif; }
main { display: grid; grid-template-columns: clamp(14.5rem, 28vw, 23rem) 1fr; min-height: 100vh; }
header { grid-row: 1 / span 9; padding: 2.25rem clamp(1.25rem, 2.4vw, 2.25rem); background: var(--ink); color: var(--paper); } .side { position: sticky; top: 2.25rem; }
.photo { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: .6rem; margin-bottom: 1.5rem; } h1 { font-size: clamp(2.3rem, 3.6vw, 3.1rem); line-height: 1; font-weight: 800; letter-spacing: -.035em; } h1 span { display: block; }
.intro { display: flex; flex-direction: column; margin-top: 1rem; color: color-mix(in srgb, var(--paper) 78%, var(--ink)); } .intro .photo { display: none; }
.links { display: grid; margin-top: 2rem; font-weight: 600; } .links a { padding: .6rem 0; border-top: 1px solid color-mix(in srgb, var(--paper) 25%, var(--ink)); text-decoration: none; } .links a:hover { color: var(--accent); }
section, footer { grid-column: 2; padding: 2.25rem clamp(1.25rem, 4vw, 3.5rem) 0; }
h2 { font-size: 1.05rem; font-weight: 700; padding-bottom: .7rem; border-bottom: 2px solid var(--ink); }
.about h2 { display: none; } .about p { max-width: 30em; font-size: clamp(1.3rem, 2.3vw, 1.75rem); line-height: 1.35; font-weight: 500; letter-spacing: -.015em; } .about p + p { margin-top: .8em; }
.project { position: relative; display: grid; grid-template-columns: minmax(9rem, 1fr) 2fr minmax(7rem, .8fr); gap: .25rem 1.75rem; padding: 1.1rem .75rem; margin-inline: -.75rem; border-bottom: 1px solid var(--line); transition: background .15s, color .15s; }
.project:has(a):hover { background: var(--accent); color: var(--on); } .project:has(a):hover .tags { color: inherit; }
h3 { font-size: 1.2rem; line-height: 1.3; font-weight: 700; letter-spacing: -.01em; } .project h3 a { text-decoration: none; } .project h3 a::after { content: ''; position: absolute; inset: 0; }
.project p { grid-column: 2; } .tags { grid-column: 3; color: var(--soft); font-size: .95rem; }
.skills ul { display: flex; flex-wrap: wrap; gap: .5rem; padding-top: 1rem; } .skills li { padding: .3rem .8rem; background: var(--paper); border: 1px solid var(--ink); border-radius: .4rem; font-weight: 600; }
.job { display: grid; grid-template-columns: minmax(9rem, 1fr) 2.8fr; gap: .1rem 1.75rem; padding: 1.1rem 0; border-bottom: 1px solid var(--line); } .job .when { grid-column: 1; grid-row: 1; color: var(--soft); } .job > div { grid-column: 2; }
footer { padding-bottom: 4rem; } footer h2 { margin-bottom: 1rem; } .mail { font-size: clamp(1.25rem, 3vw, 2.1rem); font-weight: 700; letter-spacing: -.02em; color: var(--link); } .credit { margin-top: 1.5rem; color: var(--soft); }
@media (max-width: 68rem) { .project { grid-template-columns: minmax(8rem, 1fr) 2.2fr; } .tags { grid-column: 2; display: flex; flex-wrap: wrap; gap: 0 1rem; } }
@media (max-width: 46rem) { main { display: block; } .side { position: static; } .photo { width: 7rem; } .links { display: flex; flex-wrap: wrap; gap: 0 1.5rem; } .links a { border: 0; } }
@media (max-width: 40rem) { .project, .job { grid-template-columns: 1fr; } .project p, .tags, .job > div { grid-column: 1; } }`,
  },
]

export const themeOf = (id: ThemeId) => THEMES.find((t) => t.id === id)!
export const baseCss = BASE
