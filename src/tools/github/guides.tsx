import type { ReactNode } from 'react'

/** Guides for the pages that are about one job. */
export const GUIDES: Record<string, ReactNode> = {
  '/github-profile-widget': (
    <>
      <h2>How to add a stats card to your GitHub profile</h2>
      <ul>
        <li>Type your username above and press "Make my widget".</li>
        <li>Pick the shape and colors, then copy the code.</li>
        <li>Paste it into the README of the repository that has the same name as your username. GitHub shows that file at the top of your profile.</li>
      </ul>
      <p>No such repository yet? Create one, make it public and tick "Add a README file". If your username is ada, the repository is ada/ada.</p>
      <h2>What the picture shows</h2>
      <p>
        Each ring is a year since you joined, wider in years with more new repositories. Each dot is a repository, placed by the month it began, colored by its language and bigger with more stars.
        The card adds your stars, repositories, years and main languages. Forks are not counted, and stars are left out until you have one.
      </p>
      <h2>How often it updates</h2>
      <p>
        About once a day. GitHub also keeps its own copy of every picture in a README, so a new star can take a little longer to show. If GitHub does not answer, the card shows the numbers from
        the day you copied the code, with that date on it, so there is still something to see.
      </p>
      <h2>Light and dark mode</h2>
      <p>
        "Match the reader" gives GitHub two pictures and lets it choose the one that fits the theme each visitor uses. That needs a little HTML, which GitHub allows in a README. Choose Light or Dark
        for a single picture, which also works in places that only accept an image address.
      </p>
      <h2>Is it safe to add?</h2>
      <p>
        Yes. It is only a picture. It reads public numbers, never asks for a token and cannot run anything on your profile. GitHub loads it on behalf of your visitors, so we never see who they are.
        The <a href="https://github.com/iABn0rma1/openutils/blob/main/api/card.ts">code that draws it</a> is open source.
      </p>
      <h2>Can I use it on my own website?</h2>
      <p>Yes. The same code works on any page that allows HTML and pictures from other sites.</p>
    </>
  ),
}
