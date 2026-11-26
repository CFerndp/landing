# Spec Delta

## Purpose

Keeps the whole profile findable and readable by search engines, AI crawlers and link previews, even though the home page is a 3D film. Crawlers that do not run JavaScript get the full story from the served HTML.

## ADDED Requirements

### Requirement: Every chapter in the served HTML

The served HTML of `/` SHALL contain every chapter as a real section, whose id is the chapter id (`camp` … `summit`), with its heading, caption text and all the experience and education entries assigned to it, without running JavaScript.

#### Scenario: Crawler without JavaScript

- **WHEN** a client fetches `/` and reads the HTML without running scripts
- **THEN** the name, role and every chapter's heading and entries are present as text

#### Scenario: Visitor without JavaScript

- **WHEN** a visitor opens `/` with JavaScript disabled
- **THEN** the chapters are shown one after another as a readable page, `/#wall` scrolls to the wall section, and every link works

### Requirement: Page metadata

Every page SHALL have a unique title, a meta description, a self-referencing canonical URL on `https://cferndp.com`, Open Graph and Twitter card tags, and a share image. The home share image SHALL be a still of the film.

#### Scenario: Shared link

- **WHEN** someone shares `https://cferndp.com/` in a chat app
- **THEN** the preview shows the title, the description and the film still

### Requirement: Structured data

`/` and `/cv` SHALL include JSON-LD in the served HTML describing a `ProfilePage` whose main entity is a `Person` (name, job title, employer, alumni of, address locality, `sameAs` links, known-about skills), generated from `src/data`. Each blog post SHALL include `BlogPosting` JSON-LD with headline, dates, author and image.

#### Scenario: Valid profile markup

- **WHEN** the built `/` HTML is checked with the Schema.org validator
- **THEN** it reports a `ProfilePage` with a `Person` and no errors

#### Scenario: Data change flows through

- **WHEN** the current role in `src/data` changes
- **THEN** the JSON-LD `jobTitle` and `worksFor` change on the next build without other edits

### Requirement: Crawl files

The site SHALL publish `sitemap.xml` listing every public page and post, `robots.txt` that allows search and AI crawlers and points to the sitemap, `llms.txt` summarising the site with links, and `/cv.md` with the full profile in markdown. Unlisted lab pages SHALL be excluded and marked `noindex`.

#### Scenario: Sitemap coverage

- **WHEN** the site is built
- **THEN** `sitemap.xml` lists `/`, `/cv`, the blog index and every post, and no lab page

#### Scenario: Markdown CV

- **WHEN** a client fetches `/cv.md`
- **THEN** it receives the same entries as `/cv` in markdown

### Requirement: Title follows the chapter

While the film plays, the document title SHALL name the current chapter.

#### Scenario: Chapter change

- **WHEN** the visitor moves to the summit chapter
- **THEN** the document title starts with the summit chapter's title

### Requirement: SEO score

Lighthouse SEO SHALL score 100 on `/`, `/cv`, the blog index and a blog post.

#### Scenario: Lighthouse run

- **WHEN** Lighthouse runs on those pages
- **THEN** each SEO score is 100
