# Spec Delta

## Purpose

Lets Spanish-speaking visitors watch The Route in Spanish while English stays the default, without hurting search or the no-JavaScript experience.

## ADDED Requirements

### Requirement: Spanish version of the film

The film SHALL be available in Spanish at `/es/`, with every visible string, story beat, entry story, document title and accessible label in Spanish. `/cv` and the blog SHALL stay in English.

#### Scenario: Spanish page

- **WHEN** a visitor opens `/es/`
- **THEN** the film plays with Spanish text, the page language is `es`, and "Read as text" leads to the English `/cv`, labelled as English

### Requirement: Language from the browser

On a first visit to `/`, a visitor whose preferred browser language is Spanish SHALL be taken to `/es/`, keeping the chapter hash. Any other language SHALL stay on the English film.

#### Scenario: Spanish browser

- **WHEN** a visitor whose first browser language is `es-ES` opens `/#trail` for the first time
- **THEN** they land on `/es/#trail`

#### Scenario: Other language

- **WHEN** a visitor whose browser language is `fr-FR` opens `/`
- **THEN** the English film is shown

### Requirement: Manual switch that is remembered

Every film page SHALL show a language switch. A manual choice SHALL be remembered and SHALL override the browser language on later visits.

#### Scenario: Chosen English

- **WHEN** a visitor with a Spanish browser switches to English and later opens `/`
- **THEN** the English film is shown

### Requirement: Search-friendly languages

`/` and `/es/` SHALL each be complete in the served HTML, link to each other with `hreflang` alternates, and set `lang` on the page.

#### Scenario: Alternates

- **WHEN** the built `/` and `/es/` pages are inspected
- **THEN** each declares `hreflang="en"`, `hreflang="es"` and `x-default` alternates pointing to the right URLs
