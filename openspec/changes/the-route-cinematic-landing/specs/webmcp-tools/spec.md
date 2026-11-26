# Spec Delta

## Purpose

Lets AI agents in the visitor's browser use the site through WebMCP tools instead of scraping it: read the profile, experience, skills and blog, open a post and move the film. The tools only exist where the browser supports WebMCP.

## ADDED Requirements

### Requirement: Read-only profile tools on every page

Every page SHALL register `get_profile`, `get_experience`, `get_skills` and `list_blog_posts` with `document.modelContext.registerTool`, each with a title, a description, a JSON input schema and `readOnlyHint: true`. The filters are `company`, `year` or `technology` for experience, `category` for skills, and `category` or `tag` for posts, all optional.

#### Scenario: Profile

- **WHEN** an agent calls `get_profile`
- **THEN** it receives the summary, current role, location, education, contact links and the URLs of `/cv` and the CV PDF

#### Scenario: Blog list

- **WHEN** an agent calls `list_blog_posts` with a tag
- **THEN** it receives the matching posts with title, date, URL and tags

#### Scenario: Filtered experience

- **WHEN** an agent calls `get_experience` with `{ "company": "GoodHabitz" }`
- **THEN** it receives only the GoodHabitz entry with role and dates

#### Scenario: No match

- **WHEN** an agent calls `get_experience` with a company that does not exist
- **THEN** it receives an empty list and a message naming the available companies

### Requirement: Navigation tools

Every page SHALL register `open_blog_post`, which takes a post slug and navigates to it. The home page SHALL also register `go_to_chapter`, which takes a chapter id, moves the film there through the same controller as visitor input, and resolves after the transition ends. Navigation tools SHALL NOT set `readOnlyHint`.

#### Scenario: Agent moves the film

- **WHEN** an agent calls `go_to_chapter` with `{ "chapter": "wall" }`
- **THEN** the film plays the transition to the wall chapter, the URL hash updates and the call resolves with the chapter title

#### Scenario: Unknown chapter

- **WHEN** an agent calls `go_to_chapter` with an id that does not exist
- **THEN** the call fails with an error listing the valid chapter ids and the film does not move

### Requirement: Single data source

Tool results SHALL come from `src/data`, the same source as `/cv` and the JSON-LD.

#### Scenario: Parity

- **WHEN** the tool parity test runs
- **THEN** every experience, education and skill entry on `/cv` is returned by the tools, and nothing else

### Requirement: Feature detection

The site SHALL register tools only when `document.modelContext` exists, SHALL do nothing otherwise, and SHALL NOT load the WebMCP module on browsers without support.

#### Scenario: Unsupported browser

- **WHEN** a browser without WebMCP opens any page
- **THEN** no error is logged and no WebMCP code beyond the feature check runs

### Requirement: Origin-trial token

When `PUBLIC_WEBMCP_OT_TOKEN` is set at build time, every page SHALL include it as an origin-trial meta tag. When it is not set, no tag is emitted.

#### Scenario: Build without token

- **WHEN** the site is built without the env var
- **THEN** no origin-trial meta tag is present and the site works as before
