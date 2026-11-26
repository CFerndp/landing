# Spec Delta

## Purpose

The home page tells Cristian's career as a short, interactive film: an ascent from a night camp to a sunrise summit, in five chapters that the visitor drives.

## ADDED Requirements

### Requirement: Five ordered chapters

The home page SHALL present exactly five chapters in this order: `camp`, `valley`, `trail`, `wall`, `summit`. Each chapter SHALL show its title and a caption drawn from the site data.

#### Scenario: Chapter order

- **WHEN** a visitor advances from the first chapter to the end
- **THEN** they see camp, valley, trail, wall and summit in that order, and no other chapters

#### Scenario: Captions come from site data

- **WHEN** an experience or education entry used by a chapter changes in the site data
- **THEN** that chapter's caption shows the updated text after the next build, with no change to chapter code

### Requirement: Career mapped onto the ascent

Each experience and education entry SHALL appear in exactly one chapter. Entries that are still ongoing alongside the current job (freelance work, university teaching) SHALL be shown as a parallel path that also reaches the summit, not as a single past stop.

#### Scenario: Every entry has a place

- **WHEN** the film is built
- **THEN** every experience and education entry in the site data appears in one chapter, and the build fails if an entry is unassigned

#### Scenario: Parallel ongoing work

- **WHEN** the visitor reaches the summit chapter
- **THEN** freelance work and teaching are shown as ongoing alongside the Staff Engineer role

### Requirement: Night camp opening

The first chapter SHALL open on a dark night camp, with the visitor's name and role already readable. A single visitor action SHALL switch on a headlamp whose light reveals a topographic map with the route drawn on it; the map SHALL then rise into the 3D mountain.

#### Scenario: Name readable before interaction

- **WHEN** the home page first paints, before any 3D content has loaded
- **THEN** the visitor's name, role and a call to start are visible as text

#### Scenario: Headlamp reveal

- **WHEN** the visitor activates "Turn on headlamp" in the camp chapter
- **THEN** a light beam reveals the topographic map, and the map transforms into the mountain before the valley chapter starts

### Requirement: Visitor-steered moments

The film SHALL include at least three moments where the visitor's own input changes what is shown: looking around in the valley, dragging the sun across the sky on the trail, and holding to climb on the wall.

#### Scenario: Dragging the sun

- **WHEN** the visitor drags the sun along its arc in the trail chapter
- **THEN** the light and the shown year change with the drag, and each job's camp lights up as its year is reached

#### Scenario: Hold to climb

- **WHEN** the visitor presses and holds in the wall chapter
- **THEN** the climber ascends while the hold continues, stops when released, and the chapter completes when the top of the wall is reached

#### Scenario: Selecting a milestone

- **WHEN** the visitor selects a milestone marker in the valley or trail chapters
- **THEN** a panel opens with that entry's role, organisation, dates and highlights as text, and it can be closed with Escape

### Requirement: Altimeter continuity

A persistent altimeter SHALL show an altitude in metres and a year throughout the film. Both values SHALL only increase as the visitor moves forward through chapters.

#### Scenario: Altimeter rises

- **WHEN** the visitor advances to a later chapter
- **THEN** the altimeter's altitude and year are higher than in the previous chapter

### Requirement: Summit call to action

The final chapter SHALL offer contact, CV download, LinkedIn, GitHub and blog links as real links.

#### Scenario: Contact from the summit

- **WHEN** the visitor reaches the summit chapter
- **THEN** they can reach the email link, download the CV PDF and open LinkedIn, GitHub and the blog, using mouse, touch or keyboard

### Requirement: Night-mode easter egg

Entering the Konami code on the home page SHALL switch the scene to a night mode with an aurora until the visitor presses Escape or reloads.

#### Scenario: Konami code

- **WHEN** the visitor types the Konami sequence on the home page
- **THEN** the sky turns to night with an aurora, and Escape returns to the previous lighting

### Requirement: Alive before the first click

The opening chapter SHALL show ambient motion (fire, stars, a slowly breathing camera and faint contour lines) without any visitor action, and the opening transition SHALL last no more than 6 seconds and SHALL be skippable.

#### Scenario: Idle visitor

- **WHEN** a visitor lands on the camp chapter and does nothing
- **THEN** the scene keeps moving and the start control stays visible

#### Scenario: Skip the opening

- **WHEN** the visitor presses a key or clicks while the opening plays
- **THEN** the film jumps to the end of the opening and shows the valley chapter

### Requirement: Story beats in the scene

On arriving at each chapter, a one-line story beat for that chapter SHALL appear large over the scene within 3 seconds, before the detailed card. Each experience and education entry SHALL have a headline and a story paragraph, shown in its milestone panel.

#### Scenario: Beat on arrival

- **WHEN** the camera lands on the trail chapter
- **THEN** the trail's story beat appears over the scene, and then the chapter card

#### Scenario: Entry story

- **WHEN** the visitor opens the milestone panel for an entry
- **THEN** the panel shows the entry's headline, its story paragraph and its highlights

### Requirement: Interactions reveal the story

Each visitor-steered moment SHALL reveal entry content as it progresses: lighting a trail camp SHALL show that entry's headline, and each pitch of the wall SHALL reveal the headline of one wall entry.

#### Scenario: Camp lights up

- **WHEN** dragging the sun reaches the start year of an entry
- **THEN** its camp lights up and its headline appears next to it

### Requirement: The climber carries the journey

A glowing climber SHALL travel one continuous route from the tent to the summit flag across all chapters: through the valley cairns, past the trail camps, up El Yelmo and along the ridge to the top. The whole route SHALL be drawn on the terrain from the start, and the part already travelled SHALL be highlighted. Between chapters the climber SHALL travel its stretch while the camera follows; inside the trail and wall chapters the visitor's interaction SHALL move it.

#### Scenario: Travel between chapters

- **WHEN** the visitor moves from the wall chapter to the summit chapter
- **THEN** the climber travels from the top of the wall along the ridge to the summit flag, and the travelled route behind it is highlighted

#### Scenario: Going back

- **WHEN** the visitor goes back a chapter
- **THEN** the climber returns along the route to that chapter's position

### Requirement: Ongoing work travels along

Each ongoing entry (freelance work, teaching) SHALL appear as a smaller companion light that joins the climber when the route reaches its start year and travels with it to the summit.

#### Scenario: Freelance joins on the trail

- **WHEN** dragging the sun on the trail passes 2019
- **THEN** a companion light joins the climber and stays with it for the rest of the route

#### Scenario: Teaching joins on the wall

- **WHEN** the climb passes the teaching entry's pitch
- **THEN** a second companion light joins, and both reach the summit with the climber

### Requirement: The summit is not the end

The summit chapter SHALL show the route continuing beyond the summit towards higher peaks rising out of the clouds, with a call to talk about the next one that opens the contact email. Its words SHALL say this is not the last summit.

#### Scenario: Next summit

- **WHEN** the visitor reaches the summit chapter
- **THEN** higher peaks and a dashed route towards the tallest are visible, with a "Next summit? Let's talk" link to the email

### Requirement: Logos of the places

Every experience and education entry SHALL show its organisation's logo in the film (card, scene marker and milestone panel) and on `/cv`, or a monogram when no logo is available. Each logo's source and terms SHALL be recorded.

#### Scenario: Entry with a logo

- **WHEN** the visitor opens the milestone panel for TaxDown
- **THEN** the TaxDown logo heads the panel

#### Scenario: Entry without a logo

- **WHEN** an entry has no logo file
- **THEN** a monogram of its name is shown in the same place

### Requirement: Where the route is

The film SHALL say where it takes place: a place indicator next to the altimeter (La Pedriza, El Yelmo on the wall, Peñalara on the summit) that links to an encyclopedia page about that place in the film's language, and labels with the real name and elevation of the named peaks in view (El Yelmo, Siete Picos, La Maliciosa, Peñalara).

#### Scenario: Place indicator

- **WHEN** the visitor reaches a chapter
- **THEN** the place next to the altimeter names where that chapter stands, and selecting it opens a page about the place in a new tab

#### Scenario: Peak labels

- **WHEN** a named peak is in view and not under the chapter text or the top bar
- **THEN** its name and elevation float over its summit; on the summit, where the other peaks lie under the cloud sea, no peak is labelled

