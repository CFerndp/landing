# Spec Delta

## Purpose

Defines how visitors move through the home-page film with mouse, touch or keyboard, how chapters are addressable by URL, and how they leave the film for the text version.

## ADDED Requirements

### Requirement: Advance without scrolling

Moving between chapters SHALL be triggered by explicit actions (a Next control, click or tap on the scene, swipe, or keyboard), not by page scroll position. Mouse-wheel input SHALL NOT change chapter on its own.

#### Scenario: Next control

- **WHEN** the visitor activates the Next control
- **THEN** the film moves to the following chapter

#### Scenario: Wheel does not skip chapters

- **WHEN** the visitor spins the mouse wheel inside a chapter
- **THEN** the current chapter stays the same

### Requirement: Keyboard control

The film SHALL be fully operable by keyboard: Right Arrow or Space goes forward, Left Arrow goes back, digits 1–5 jump to a chapter, and Escape closes an open panel. Any hold interaction SHALL have a keyboard equivalent.

#### Scenario: Keyboard navigation

- **WHEN** the visitor presses Right Arrow, then Left Arrow, then 4
- **THEN** the film moves forward one chapter, back one chapter, then to the wall chapter

#### Scenario: Hold by keyboard

- **WHEN** the visitor focuses the climb control in the wall chapter and holds Space or Enter
- **THEN** the climber ascends exactly as with a pointer hold

### Requirement: Touch control

On touch devices, swiping left or right SHALL go forward or back, and tapping the scene SHALL act like the Next control, except on interactive elements.

#### Scenario: Swipe

- **WHEN** a touch visitor swipes left in a chapter with no active interaction
- **THEN** the film moves to the next chapter

### Requirement: Chapter URLs and history

Each chapter SHALL have its own URL hash (`#camp`, `#valley`, `#trail`, `#wall`, `#summit`). Entering a chapter SHALL add a history entry, and the browser back and forward buttons SHALL move between chapters.

#### Scenario: Deep link

- **WHEN** a visitor opens `/#wall`
- **THEN** the film starts in the wall chapter with the altimeter showing that chapter's values

#### Scenario: Back button

- **WHEN** the visitor goes from valley to trail and then presses the browser back button
- **THEN** the film returns to the valley chapter

### Requirement: Always-available text version

Every chapter SHALL show a visible "Read as text" link to `/cv`, and the CV PDF download SHALL be reachable in at most one action from any chapter.

#### Scenario: Skip to text

- **WHEN** a visitor activates "Read as text" in any chapter
- **THEN** they land on `/cv`, which shows the full profile

### Requirement: Legacy anchor redirects

Old home-page anchors (`#hero`, `#about`, `#experience`, `#education`, `#skills`, `#contact`) SHALL redirect to the matching section of `/cv`.

#### Scenario: Old link

- **WHEN** a visitor opens `/#experience`
- **THEN** they are taken to `/cv#experience`

### Requirement: Chapter progress indicator

The film SHALL show which chapter is current and how many remain, and each chapter in the indicator SHALL be selectable.

#### Scenario: Progress

- **WHEN** the visitor is in the trail chapter
- **THEN** the indicator marks chapter 3 of 5 as current, and selecting chapter 5 jumps to the summit
