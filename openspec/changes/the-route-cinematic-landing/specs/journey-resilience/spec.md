# Spec Delta

## Purpose

Keeps the home-page film usable and respectful of the visitor's device and preferences: fast first paint, graceful fallback without 3D, adaptive quality, reduced motion and no wasted work in background tabs.

## ADDED Requirements

### Requirement: Content first, 3D later

The home page SHALL render its text layer without waiting for the 3D engine: the name, role, controls, the "Read as text" link and every chapter's content in the served HTML (spec `search-discoverability`), with only the current chapter shown while the film runs. It SHALL show a lit element in the camp scene before the 3D scene is ready.

#### Scenario: Slow connection

- **WHEN** the 3D engine has not finished loading
- **THEN** the visitor sees the name, role, the start control and a glowing camp element, never a blank or solid-colour screen

### Requirement: Fallback without 3D support

When the browser cannot run the 3D scene, or it fails to start, the film SHALL still work as an illustrated 2D version with the same chapters, captions and controls.

#### Scenario: No WebGL

- **WHEN** a visitor's browser supports neither WebGPU nor WebGL2
- **THEN** the chapters play over a flat topographic map illustration, and every control and caption works

#### Scenario: GPU device lost

- **WHEN** the WebGPU device is lost while the film runs or starts
- **THEN** the film restarts on WebGL2 without a visible error, and later loads in the same session start on WebGL2

#### Scenario: Startup error

- **WHEN** the 3D scene throws during startup
- **THEN** the page switches to the 2D version without a visible error and logs the failure to the console

### Requirement: Adaptive quality

The film SHALL measure frame rate while running and SHALL lower its rendering quality when it stays below 30 frames per second.

#### Scenario: Slow device

- **WHEN** the frame rate stays below 30 fps for 3 seconds
- **THEN** the scene switches to a lower quality tier and keeps running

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
