import type { ReactNode } from 'react'

/** Guides for the pages that are about one job. */
export const GUIDES: Record<string, ReactNode> = {
  '/color-palette-generator': (
    <>
      <h2>How to make a palette from one color</h2>
      <ul>
        <li>Type a hex code, or pick a color. RGB, HSL and OKLCH values work too.</li>
        <li>Choose how the second color relates to it.</li>
        <li>Click any step to copy it, or open "Get the code" for the whole palette.</li>
      </ul>
      <p>You get 11 steps, from 50 to 950, the same numbers Tailwind uses. Your exact color is always one of them, because a brand color that is nearly right is wrong.</p>
      <h2>Color shades and color schemes</h2>
      <p>
        The 11 steps are shades of your one color, from nearly white to nearly black. Add the matching second color and the neutrals and you have a color scheme for a whole site:
        one color for actions, one for accents and the neutrals for everything else.
      </p>
      <h2>Which step to use where</h2>
      <ul>
        <li><strong>50 and 100</strong> for page backgrounds and selected rows.</li>
        <li><strong>200 and 300</strong> for borders and dividers.</li>
        <li><strong>500 and 600</strong> for buttons and other things to click.</li>
        <li><strong>700 to 950</strong> for text on a light background.</li>
      </ul>
      <p>Treat this as a starting point. Check text with the <a href="/contrast-checker">contrast checker</a> before you ship it.</p>
      <h2>Using it in Tailwind</h2>
      <p>
        Choose "Tailwind 4" under "Get the code" and paste the result below <code>@import 'tailwindcss'</code> in your CSS file. Classes such as <code>bg-brand-500</code> and
        {' '}<code>text-brand-900</code> work from then on. There is no config file to edit.
      </p>
      <h2>Why OKLCH</h2>
      <p>
        In HSL, a yellow and a blue with the same lightness look nothing alike: one glows and the other is almost black. OKLCH is built around how bright colors look to people,
        so step 500 of your blue and step 500 of your green carry the same weight on the page.
      </p>
    </>
  ),
  '/css-gradient-generator': (
    <>
      <h2>How to make a CSS gradient</h2>
      <ul>
        <li>Drag the stops along the bar. Up to five fit.</li>
        <li>Select a stop to change its color.</li>
        <li>Choose a shape and an angle, then copy the CSS.</li>
      </ul>
      <h2>Linear, radial or conic</h2>
      <ul>
        <li><strong>Linear</strong> runs in a straight line. At 0 degrees it goes up, at 90 it goes right and at 180 it goes down.</li>
        <li><strong>Radial</strong> spreads out from the middle. Good for a glow behind something.</li>
        <li><strong>Conic</strong> sweeps around a point like the hand of a clock. Good for dials and color wheels.</li>
      </ul>
      <h2>Why gradients turn gray in the middle</h2>
      <p>
        Blue and yellow are opposites. Halfway between them, a normal CSS gradient has equal parts of everything, which is gray. "Vivid" mixes in OKLCH and goes around the color
        wheel instead, through green. "Even" takes the straight path with balanced brightness. "Classic" is what browsers do if you say nothing.
      </p>
      <h2>Does it work in older browsers?</h2>
      <p>
        The copied code has two lines. The first is a plain gradient that every browser reads. The second adds <code>in oklch</code>, and a browser that does not know it skips
        that line and keeps the first.
      </p>
      <h2>Using the gradient in Tailwind</h2>
      <p>
        Put the copied value in square brackets, with an underscore for each space:
        {' '}<code>bg-[linear-gradient(90deg,#2563eb,#db2777)]</code>. For a gradient you use often, keep it in your own CSS class instead.
      </p>
      <h2>Text on a gradient</h2>
      <p>
        Contrast changes along the gradient, so test your text against the lightest and the darkest part it touches. The <a href="/contrast-checker">contrast checker</a> does one pair
        at a time.
      </p>
    </>
  ),
  '/contrast-checker': (
    <>
      <h2>What contrast ratio do I need?</h2>
      <ul>
        <li><strong>4.5 to 1</strong> for body text. This is WCAG level AA.</li>
        <li><strong>3 to 1</strong> for large text, which means 24 px, or 19 px in bold. Also for icons, input borders and other controls.</li>
        <li><strong>7 to 1</strong> for body text at level AAA, the strictest one.</li>
      </ul>
      <p>The scale runs from 1, two equal colors, to 21, black on white. AA is the level that most accessibility laws and company policies ask for.</p>
      <h2>What to do when it fails</h2>
      <p>
        Below the results is the smallest change that passes, for the text and for the background. It keeps the hue and moves only as far as it has to, so your blue is still your
        blue. Click one to use it.
      </p>
      <h2>How the contrast ratio is calculated</h2>
      <p>
        The calculator works out how much light each color gives off, from 0 for black to 1 for white, counting green the most and blue the least. Then it divides:
        {' '}<code>(lighter + 0.05) / (darker + 0.05)</code>. Swapping text and background gives the same answer.
      </p>
      <h2>Is 4.49 a pass?</h2>
      <p>No. WCAG does not round up, so neither does this page. A ratio of 4.499 shows as 4.49 and fails.</p>
      <h2>What the number does not tell you</h2>
      <ul>
        <li>Thin and small type is harder to read than the ratio suggests. Go higher for it.</li>
        <li>Placeholder text and links inside a paragraph count too, and they are often forgotten.</li>
        <li>Color alone should not carry meaning. A red border needs a message next to it.</li>
        <li>Disabled controls and logos are exempt.</li>
      </ul>
    </>
  ),
  '/box-shadow-generator': (
    <>
      <h2>How to make a box shadow</h2>
      <ul>
        <li>Drag the lamp around the card. The shadow falls on the other side.</li>
        <li>Use the sliders for exact numbers.</li>
        <li>Copy the CSS and paste it into your own rule.</li>
      </ul>
      <h2>What the numbers in box-shadow mean</h2>
      <p>
        In <code>box-shadow: 0 8px 24px -4px rgb(0 0 0 / 0.2)</code>, the shadow does not move sideways, falls 8 px down, is softened over 24 px and is 4 px smaller than the box on
        every side. The last part is black at 20 percent. Add <code>inset</code> to put the shadow inside the box.
      </p>
      <h2>Why layered shadows look real</h2>
      <p>
        Near an object, a shadow is dark and sharp. Further away it is pale and soft. One CSS shadow can only be one of those, which is why it often looks like a gray smudge.
        Stacking a few, each larger and softer than the last, gets close to the real thing. The Layers slider does that sum for you.
      </p>
      <h2>Using the shadow in Tailwind</h2>
      <p>
        In Tailwind 4, add it to your theme as <code>--shadow-card: 0 8px 24px -4px rgb(0 0 0 / 0.2);</code> and use the class <code>shadow-card</code>. Layers go in the same line,
        separated by commas.
      </p>
      <h2>Three habits that help</h2>
      <ul>
        <li>Keep the light in one place. If one card is lit from the top left, all of them are.</li>
        <li>Tint the shadow with the color of the page. Pure black looks dirty on a colored background.</li>
        <li>Use a bigger shadow for things that float higher. A menu sits above a card.</li>
      </ul>
      <p>Animating a large shadow can make scrolling stutter. Fade the opacity of a second layer that already has the shadow instead.</p>
    </>
  ),
  '/border-radius-generator': (
    <>
      <h2>How to shape the corners</h2>
      <ul>
        <li><strong>All the same</strong> gives one radius for the whole box.</li>
        <li><strong>Each one</strong> sets four corners separately. Good for tabs, chat bubbles and sheets that rise from the bottom.</li>
        <li><strong>Blob</strong> makes a soft, organic shape for photos and backgrounds.</li>
      </ul>
      <h2>How a blob works</h2>
      <p>
        A corner has two radii, one across and one down, and CSS lets you set both. In <code>border-radius: 60% 40% 30% 70% / 60% 30% 70% 40%</code>, the four numbers before the
        slash go across and the four after it go down. When the two radii on every edge add up to 100 percent, no straight line is left and the box becomes a blob.
      </p>
      <h2>What is a squircle?</h2>
      <p>
        A normal rounded corner goes from a straight line to a circle all at once, and the eye can feel the join. A squircle eases into the curve, like the app icons on a phone.
        CSS has <code>corner-shape: squircle</code> for this. Browsers that do not know it yet ignore it and show the plain rounded corner, so it is safe to add.
      </p>
      <h2>Rounded boxes inside rounded boxes</h2>
      <p>
        If the inner and the outer box have the same radius, the gap looks thick at the corners. Subtract the padding: a card with a 20 px radius and 8 px of padding wants 12 px on the
        picture inside it.
      </p>
      <h2>How to make a circle or a pill</h2>
      <p>Use <code>50%</code> on a square for a circle. For a pill, use a radius larger than half the height, such as <code>999px</code>.</p>
    </>
  ),
  '/svg-optimizer': (
    <>
      <h2>How to make an SVG smaller</h2>
      <ul>
        <li>Drop the file on the page, open it, or paste the code.</li>
        <li>Slide across the picture to compare before and after.</li>
        <li>Download the result, copy the code, or copy it as a background for CSS.</li>
      </ul>
      <h2>How an SVG minifier reduces the file size</h2>
      <p>
        Drawing programs save a lot that browsers never use: editor settings, layer names, comments, hidden shapes and coordinates with ten decimals. A clean SVG keeps the shapes and drops the rest. The work is done by
        {' '}<a href="https://svgo.dev">SVGO</a>, the same tool many build systems use.
      </p>
      <h2>How do I know the picture did not change?</h2>
      <p>
        The page draws both versions and compares them pixel by pixel, then tells you the result. If something moved, raise "Decimals kept". Animations and hover effects are not part of
        that check, so test those yourself.
      </p>
      <h2>Which options to choose</h2>
      <ul>
        <li><strong>Keep IDs</strong> if your CSS or JavaScript refers to parts of the drawing.</li>
        <li><strong>Remove fixed width and height</strong> if the picture should fill the space it is given. It needs a <code>viewBox</code> to scale.</li>
        <li><strong>Remove scripts</strong> for any file you did not make. An SVG can contain JavaScript.</li>
      </ul>
      <h2>Is my file uploaded?</h2>
      <p>No. It is read and shrunk inside this browser tab. The limit is 3 MB. A larger SVG usually has a photo inside it, and a JPEG or WebP would serve it better.</p>
    </>
  ),
}
