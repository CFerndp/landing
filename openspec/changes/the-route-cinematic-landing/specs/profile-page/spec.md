# Spec Delta

## Purpose

A conventional, text-first page at `/cv` holds the complete profile, so search engines, assistive technology and visitors in a hurry get every fact without the film.

## ADDED Requirements

### Requirement: Complete profile at /cv

The `/cv` page SHALL show the about text, all experience entries, all education entries, skills and contact links, all rendered from the site data.

#### Scenario: Full content

- **WHEN** a visitor opens `/cv`
- **THEN** every experience, education and skill entry in the site data is present as text, in the same order as the data

#### Scenario: Entry without highlights

- **WHEN** an experience entry has no highlight bullets
- **THEN** its role, company and dates are shown and no empty list is rendered

### Requirement: Climbing-wall backdrop

The `/cv` page SHALL show a decorative climbing wall behind the content, with one hold per experience entry, that never covers or replaces the text and adapts to the screen width.

#### Scenario: Wide screen

- **WHEN** the viewport is at least 1240 px wide and there is room beside the text column
- **THEN** the wall shows on the right, the hold of the card in view glows, and selecting a hold scrolls to its card

#### Scenario: Phone or tablet

- **WHEN** the viewport is narrower than that
- **THEN** the wall is an ambient backdrop under a dark veil, with no tags or clickable holds, and the page has no horizontal scroll

#### Scenario: No WebGL

- **WHEN** WebGL2 is unavailable or the scene fails to start
- **THEN** the page shows its plain background and all content as normal

### Requirement: Works without JavaScript

The `/cv` page SHALL be fully readable with JavaScript disabled.

#### Scenario: Scripts disabled

- **WHEN** a visitor opens `/cv` with JavaScript disabled
- **THEN** all sections are visible and all links work

### Requirement: Section anchors

Each section on `/cv` SHALL have a stable anchor (`#about`, `#experience`, `#education`, `#skills`, `#contact`).

#### Scenario: Anchor link

- **WHEN** a visitor opens `/cv#skills`
- **THEN** the page scrolls to the skills section

### Requirement: Link back to the film

The `/cv` page SHALL link back to the film on the home page and SHALL offer the CV PDF download.

#### Scenario: Return to film

- **WHEN** a visitor on `/cv` activates "Watch The Route"
- **THEN** they land on the home page at the first chapter
