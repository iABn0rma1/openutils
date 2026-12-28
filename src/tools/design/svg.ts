import { optimize, type Config } from 'svgo/browser'

export interface SvgOptions { precision: number; keepIds: boolean; fluid: boolean; noScripts: boolean }
export interface SvgResult { svg: string; notes: string[] }
export const SVG_DEFAULTS: SvgOptions = { precision: 3, keepIds: false, fluid: false, noScripts: false }

export class SvgError extends Error {}

export function shrink(input: string, o: SvgOptions): SvgResult {
  const at = input.search(/<svg[\s>]/i)
  if (at < 0) throw new SvgError('There is no <svg> tag in this. Paste the whole file, from <svg to </svg>.')
  const notes: string[] = []
  let source = input
  const tag = /<svg\b(?:"[^"]*"|'[^']*'|[^>"'])*>/i.exec(input.slice(at))?.[0] ?? ''
  if (!/\sxmlns\s*=/.test(tag)) {
    source = `${input.slice(0, at)}<svg xmlns="http://www.w3.org/2000/svg"${input.slice(at + 4)}`
    notes.push('Added the missing xmlns attribute. Without it, the file does not open as a picture.')
  }
  const plugins: Config['plugins'] = [
    { name: 'preset-default', params: { overrides: o.keepIds ? { cleanupIds: false } : {} } },
  ]
  if (o.fluid) plugins.push('removeDimensions')
  if (o.noScripts) plugins.push('removeScripts')
  let svg: string
  try {
    svg = optimize(source, { multipass: true, floatPrecision: o.precision, plugins }).data
  } catch (e) {
    const m = /(?:^|:)(\d+):(\d+): ([^\n]+)/.exec((e as Error).message)
    throw new SvgError(m ? `Line ${m[1]}, column ${m[2]}: ${m[3].replace(/\.?$/, '.')}` : 'This SVG could not be read. Check that every tag is closed.')
  }
  if (!o.noScripts && /<script[\s>]|\son\w+\s*=/i.test(svg)) notes.push('This file contains a script. Remove it unless you put it there.')
  if (/<text[\s>]/i.test(svg)) notes.push('This file contains live text. It looks different where its font is not installed.')
  return { svg, notes }
}

/** Shorter than base64, and readable in a stylesheet. */
export const dataUri = (svg: string) =>
  `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/\s+/g, ' ')}")`
