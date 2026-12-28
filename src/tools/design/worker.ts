import { serve } from '../../lib/timedWorker'
import { shrink, SvgError, type SvgOptions, type SvgResult } from './svg'

export type SvgReply = SvgResult | { problem: string }
serve(({ svg, options }: { svg: string; options: SvgOptions }): SvgReply => {
  try {
    return shrink(svg, options)
  } catch (e) {
    if (e instanceof SvgError) return { problem: e.message }
    throw e
  }
})
