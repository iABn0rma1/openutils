export type StyleId = 'press' | 'readme' | 'blueprint' | 'night'

export const STYLES: { id: StyleId; name: string; note: string; swatch: string; families: string[]; diagram: Record<string, string> }[] = [
  {
    id: 'press', name: 'Press', note: 'A printed essay, set in Newsreader', swatch: 'linear-gradient(135deg, #0b1d3d 50%, #fdfdfe 50%)', families: ['Newsreader Variable', 'Commit Mono'],
    diagram: { fontFamily: 'Newsreader Variable, Georgia, serif', primaryColor: '#e4effc', primaryBorderColor: '#0062c4', primaryTextColor: '#14202f', lineColor: '#45566b', secondaryColor: '#f1f5f9', tertiaryColor: '#f7f9fb', background: '#fdfdfe' },
  },
  {
    id: 'readme', name: 'README', note: 'The way GitHub shows it', swatch: 'linear-gradient(135deg, #cfdae6 50%, #ffffff 50%)', families: [],
    diagram: { fontFamily: 'system-ui, sans-serif', primaryColor: '#f0f3f6', primaryBorderColor: '#818b98', primaryTextColor: '#1f2328', lineColor: '#59636e', secondaryColor: '#e9eef4', tertiaryColor: '#f6f8fa', background: '#ffffff' },
  },
  {
    id: 'blueprint', name: 'Blueprint', note: 'White lines on drafting blue', swatch: 'linear-gradient(135deg, #03204f 50%, #0b52b5 50%)', families: ['Commit Mono'],
    diagram: { fontFamily: 'Commit Mono, monospace', primaryColor: '#0b52b5', primaryBorderColor: '#cfe4ff', primaryTextColor: '#ffffff', lineColor: '#cfe4ff', secondaryColor: '#0a48a0', tertiaryColor: '#0d5cc9', textColor: '#ffffff', background: '#0b52b5' },
  },
  {
    id: 'night', name: 'Night', note: 'Easy on the eyes after dark', swatch: 'linear-gradient(135deg, #05080e 50%, #1a2434 50%)', families: ['Schibsted Grotesk Variable', 'Commit Mono'],
    diagram: { fontFamily: 'Schibsted Grotesk Variable, sans-serif', primaryColor: '#1f3350', primaryBorderColor: '#5fb4ff', primaryTextColor: '#e6edf6', lineColor: '#9dadc1', secondaryColor: '#22303f', tertiaryColor: '#1a2434', textColor: '#e6edf6', background: '#131b28' },
  },
]
export const isStyle = (s?: string | null): s is StyleId => STYLES.some((x) => x.id === s)
