import { Section } from "../components";

export function SearchSocialSection() {
  return (
    <Section title="Coming next" hint="This page is being built. Here's what it will show.">
      <ul className="mkt-roadmap">
        <li>
          <strong>Searches for BlckBx on Google</strong>
          <span>How many times people searched for “BlckBx” (including misspellings), and which searches brought people to the website. From Google Search Console.</span>
        </li>
        <li>
          <strong>LinkedIn</strong>
          <span>
            Followers and how they changed, engagement rate, post impressions, page visitors and the most popular post. LinkedIn must approve access first, so to
            start you'll be able to upload LinkedIn's monthly export here.
          </span>
        </li>
        <li>
          <strong>Google rankings</strong>
          <span>Where our main pages rank on Google, from OpenSEO.</span>
        </li>
      </ul>
    </Section>
  );
}

export function BlogSection() {
  return (
    <Section title="Blog writer is moving here" hint="The AI blog writer from the growth dashboard is being moved into BlckBx Tools.">
      <ul className="mkt-roadmap">
        <li>
          <strong>Write a draft</strong>
          <span>Give it a topic and who it's for. It writes a full post using what people search for on Google, with an optional cover image.</span>
        </li>
        <li>
          <strong>Find ideas</strong>
          <span>Suggests blog topics people are already searching for.</span>
        </li>
        <li>
          <strong>Send to the website for review</strong>
          <span>Drafts go into the website's editor as unpublished pages. A person always reviews and publishes them.</span>
        </li>
      </ul>
    </Section>
  );
}
