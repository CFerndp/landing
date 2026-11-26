# Spec Delta

## Purpose

Keeps the home-page film usable and respectful of the visitor's device and preferences: fast first paint, a lighter version for devices that cannot run it, reduced motion and no wasted work in background tabs.

## ADDED Requirements

### Requirement: Content first, 3D later

The home page SHALL render its text layer without waiting for the 3D engine: the name, role, controls, the "Read as text" link and every chapter's content in the served HTML (spec `search-discoverability`), with only the current chapter shown while the film runs. It SHALL show a lit element in the camp scene before the 3D scene is ready.

#### Scenario: Slow connection

- **WHEN** the 3D engine has not finished loading
- **THEN** the visitor sees the name, role, the start control and a glowing camp element, never a blank or solid-colour screen

### Requirement: Three versions chosen by the device

The site SHALL give each visitor one of three versions, chosen from the device's resources without delaying first paint: the film on `/`, `/cv` with the climbing-wall backdrop, or `/cv` as plain text. The choice SHALL take at most one redirect, SHALL never download three.js for the plain-text version nor the film for the wall, and SHALL be remembered for later visits for a limited time.

#### Scenario: Capable device

- **WHEN** a visitor with a usable GPU and no low-resource signals opens `/`
- **THEN** the film plays, with no redirect

#### Scenario: Modest device

- **WHEN** the browser reports a 3G connection, under 4 GB of memory or fewer than 4 CPU cores
- **THEN** the visitor lands on `/cv` with the climbing wall, in a single redirect, before the film is downloaded

#### Scenario: Constrained device

- **WHEN** the browser asks to save data, reports a 2G connection or under 2 GB of memory, has no WebGL, or only renders in software
- **THEN** the visitor lands on `/cv` as plain text and no three.js file is requested

#### Scenario: Missing signals

- **WHEN** the browser does not expose memory, cores or connection type
- **THEN** that signal is ignored, never treated as low

#### Scenario: The film is too slow

- **WHEN** the running film's median frame time after warming up is over 50 ms (under 20 fps)
- **THEN** the visitor is moved to the wall version, and the next visits start there (see Adaptive quality for the tiers tried first)

#### Scenario: GPU device lost

- **WHEN** the WebGPU device is lost while the film runs or starts
- **THEN** the film restarts on WebGL2 without a visible error, and later loads in the same session start on WebGL2

#### Scenario: Startup error

- **WHEN** the 3D scene fails to start on both WebGPU and WebGL2
- **THEN** the visitor is moved to the plain-text version without a visible error, and the failure is logged to the console

#### Scenario: A choice by hand

- **WHEN** the visitor follows "Watch The Route" or opens a URL with `?view=film`, `?view=wall` or `?view=text`
- **THEN** that version is used and kept on later visits, whatever the device signals say, until `?view=auto`

#### Scenario: Crawlers

- **WHEN** a search engine or link-preview bot opens `/`
- **THEN** it is never redirected and reads every chapter in the served HTML

### Requirement: Adaptive quality

The film SHALL measure frame rate while running and SHALL lower its rendering quality when it stays below 30 frames per second, before handing over to the wall version.

#### Scenario: Slow device

- **WHEN** the frame rate stays below 30 fps for 3 seconds
- **THEN** the scene switches to a lower quality tier and keeps running

#### Scenario: Lowest tier still too slow

- **WHEN** the scene is already on the lowest tier and its median frame time is over 50 ms
- **THEN** the visitor is moved to the wall version

### Requirement: Reduced motion

When the visitor prefers reduced motion, camera flights SHALL be replaced by short cross-fades, and ambient motion (particles, swaying vegetation, drifting clouds) SHALL stop.

#### Scenario: Reduced motion preference

- **WHEN** the operating system reports a reduced-motion preference and the visitor changes chapter
- **THEN** the view cross-fades to the next chapter without a camera flight

### Requirement: Pause when hidden

Rendering and audio SHALL pause while the page is hidden and resume when it is visible again.

#### Scenario: Background tab

- **WHEN** the visitor switches to another tab
- **THEN** the film stops rendering and the audio is silent until they come back

### Requirement: Weight budget

Opening the home page SHALL download no more than 400 KB of compressed script beyond the site baseline, and SHALL download no image, 3D model or audio files for the film. The `/cv` page and the blog SHALL NOT download the 3D engine.

#### Scenario: Blog stays light

- **WHEN** a visitor opens any blog page
- **THEN** no 3D engine script is requested
