import type { ReactNode } from 'react'

/** Guides for the pages that are about one job. */
export const GUIDES: Record<string, ReactNode> = {
  '/github-profile-widget': (
    <>
      <h2>How to add a stats card to your GitHub profile</h2>
      <ul>
        <li>Type your username above and press "Make my widget".</li>
        <li>Pick a design and colors, then copy the code. One is suggested to suit your account.</li>
        <li>Paste it into the README of the repository that has the same name as your username. GitHub shows that file at the top of your profile.</li>
      </ul>
      <p>No such repository yet? Create one, make it public and tick "Add a README file". If your username is ada, the repository is ada/ada.</p>
      <h2>What makes a good profile README</h2>
      <p>
        This is not a profile README generator that fills the page with badges. It gives you one animated card, and the words around it are yours. Say what you build in one line, link to two or three
        projects people can open, then add the card and a way to reach you.
      </p>
      <h2>Which design suits your profile?</h2>
      <ul>
        <li><strong>Garden</strong>, for a first year. Every repository is a flower, so a few already look good. With no repositories yet, there is a sprout.</li>
        <li><strong>Constellation</strong>, for a handful of projects. Each is a star in the order you made them, bigger if others starred it.</li>
        <li><strong>Skyline</strong>, once you build regularly. Each building is a few months or a year, and each repository adds a floor.</li>
        <li><strong>Languages</strong>, for any stage. It shows what you build with and leaves out stars and years.</li>
        <li><strong>Tree rings</strong>, for a long history. Each ring is a year since you joined, and each dot is a repository.</li>
      </ul>
      <p>
        Colors stand for languages. Forks are not counted, and stars are left out until you have one. Garden has room for 26 flowers and Constellation for 22 stars. After that they show your best-known
        repositories. To change design later, copy the new code, or change the word after "look=" in the old one.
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
      <h2>Can I turn the movement off?</h2>
      <p>
        Yes. Choose "Still" under Motion, or add "still=1" to the address of the picture. Visitors who have asked their device for less motion see a still picture either way.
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
