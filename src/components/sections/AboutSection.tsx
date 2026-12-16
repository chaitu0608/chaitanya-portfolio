

import { ButtonLink } from "@/components/fabricui/button";
import { Tabs } from "@/components/fabricui/tabs";
import {

  aboutMeta,
  contactInfo,

} from "@/data/portfolio";
import { MEET_URL } from "@/data/links";
import { getResumePath } from "@/lib/resume";

const social = [
  ["github", contactInfo.githubUrl],
  ["linkedin", contactInfo.linkedinUrl],
  ["x", contactInfo.twitterUrl],
  ["resume.pdf", getResumePath()],
  ["book a call", MEET_URL],
] as const;

const channels = [
  ...social,
  [contactInfo.email, "mailto:" + contactInfo.email],
  ["whatsapp", "https://wa.me/" + contactInfo.phone.replace(/\D/g, "")],
];

export function SocialLinks() {
  return (
    <div className="social">
      {social.map(
        ([label, url]) =>
          url && (
            <a key={label} href={url}>
              {label}
            </a>
          ),
      )}
    </div>
  );
}

const details = {
  Role: aboutMeta.role,
  Location: aboutMeta.location,
  Education: aboutMeta.school,
  Availability: aboutMeta.status,
};

function Profile() {
  return (
    <dl className="profile">
      {Object.entries(details).map(([key, value]) => (
        <div key={key}><dt>{key}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

const items = [
  { value: "spec", label: "Profile", content: <Profile /> },
  {
    value: "Links",
    label: "Links",
    content: (
      <div className="Links">
        {channels.map(
          ([label, url]) =>
            url && (
              <ButtonLink key={label} href={url}>
                {label} ↗
              </ButtonLink>
            ),
        )}
      </div>
    ),
  },
];

export function AboutSection() {
  return (
    <section id="about" className="chapter mx-auto max-w-6xl" data-place="city">
      <header>
        <h2>01 // about</h2>
        <small>mumbai · kjsce '27</small>
      </header>
      <div className="about-grid">
        <div className="story">
          <h3>Between the keyboard<br />and the <em>fruit market.</em></h3>
          <p>I’m Chaitanya, a computer engineering student at KJ Somaiya in Mumbai.
            I like building tools that answer a question I can test. With Verifyr,
            that question was whether an agent could use an Android app and check
            its results against the web version.</p>
          <p>At home, I help with our family’s fruit business. A crate of
            strawberries has a short shelf life. Buying the right quantity,
            tracking waste and getting it to a buyer on time all affect our margin.</p>
          <p>At KJSCE CodeCell, I found another way to learn. I started explaining
            what I knew in front of a room full of people.</p>
          <a href="#beyond">See the photos ↘</a>
        </div>
        <div className="profile-panel">
          <figure>
            <img loading="lazy" decoding="async" src="/studio/portrait.jpg" alt="Chaitanya at ETHGlobal New Delhi" />
            <figcaption>ETHGlobal<br />New Delhi</figcaption>
          </figure>
          <Tabs items={items} label="Profile" />
        </div>
      </div>
    </section>
  );
}
