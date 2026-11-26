/** Schema.org JSON-LD built from `src/data` (via profileQuery), for `/`, `/es/`, `/cv` and blog posts. */
import { contact } from "../data/contact";
import { skills } from "../data/skills";
import { getProfile, SITE } from "./profileQuery";

const PERSON_ID = `${SITE}/#person`;

export function person() {
    const p = getProfile();
    const [city, country] = p.location.split(",").map((s) => s.trim());
    return {
        "@type": "Person",
        "@id": PERSON_ID,
        name: p.name,
        jobTitle: p.currentRole.role,
        worksFor: { "@type": "Organization", name: p.currentRole.company },
        alumniOf: [...new Set(p.education.map((e) => e.school))].map((name) => ({ "@type": "CollegeOrUniversity", name })),
        address: { "@type": "PostalAddress", addressLocality: city, addressCountry: country },
        email: contact.find((c) => c.label === "Email")?.value,
        url: SITE,
        sameAs: contact.filter((c) => c.isExternal).map((c) => c.value),
        knowsAbout: skills.flatMap((c) => c.tags.map((t) => t.label)),
        description: p.headline,
    };
}

/** A profile page (`/`, `/es/`, `/cv`): the page is about the person. */
export function profilePage(url: string, name: string, inLanguage = "en") {
    return {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        "@id": url,
        url,
        name,
        inLanguage,
        mainEntity: person(),
    };
}

export interface PostData {
    url: string;
    title: string;
    description: string;
    published: Date;
    image: string;
    tags: string[];
}

export function blogPosting(post: PostData) {
    return {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "@id": post.url,
        url: post.url,
        mainEntityOfPage: post.url,
        headline: post.title,
        description: post.description,
        datePublished: post.published.toISOString(),
        dateModified: post.published.toISOString(),
        image: post.image,
        keywords: post.tags.join(", "),
        inLanguage: "en",
        author: { "@type": "Person", "@id": PERSON_ID, name: getProfile().name, url: SITE },
    };
}

/** Safe to inline in a `<script type="application/ld+json">`: no `</script>` breakout. */
export const jsonLd = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");
