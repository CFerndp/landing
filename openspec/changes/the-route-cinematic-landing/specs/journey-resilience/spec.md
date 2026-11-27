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

The film SHALL start phones, tablets and machines with 4 or fewer cores at medium quality, SHALL keep measuring its frame rate while running, and SHALL lower its rendering cost one notch (pixel ratio, then post-processing) whenever the median frame time stays above 40 ms (under 25 fps; a healthy device capped at 30 Hz is left alone), before handing over to the wall version.

#### Scenario: Slow device

- **WHEN** the median frame time over about 2 seconds, measured while the page is visible and focused, is above 40 ms
- **THEN** the scene lowers its pixel ratio, or drops post-processing if the ratio is already 1, and keeps running

#### Scenario: Nothing left to lower

- **WHEN** the median frame time is above 50 ms
- **THEN** the scene drops every notch at once and, if it is still above 50 ms in the next sample, the visitor is moved to the wall version, and the next visits start there

### Requirement: Reduced motion

When the visitor prefers reduced motion, the site SHALL give them `/cv` with the climbing wall instead of the film, with no easing, pointer parallax or drifting dust. A visitor who still asks for the film SHALL get short cross-fades instead of camera flights.

#### Scenario: Reduced motion preference

- **WHEN** the operating system reports a reduced-motion preference and the visitor opens `/`
- **THEN** they land on `/cv` with the climbing wall, in a single redirect

#### Scenario: Film chosen anyway

- **WHEN** a reduced-motion visitor follows "Watch The Route" and changes chapter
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
