# Spec Delta

## Purpose

Gives the home-page film a generated soundscape (fire, night insects, wind, birds) that follows the chapters, starts only with the visitor's consent and is easy to silence.

## ADDED Requirements

### Requirement: Audio starts only on a visitor gesture

No sound SHALL play before the visitor's first deliberate action in the film. Starting the film (turning on the headlamp) SHALL start the soundscape unless the visitor has muted it before.

#### Scenario: Silent landing

- **WHEN** the home page loads
- **THEN** no sound plays

#### Scenario: Sound with the headlamp

- **WHEN** a visitor who has not muted audio turns on the headlamp
- **THEN** the camp soundscape fades in

### Requirement: Soundscape follows the chapter

Each chapter SHALL have its own ambient mix, and changing chapter SHALL cross-fade between mixes.

#### Scenario: From camp to summit

- **WHEN** the visitor moves from the camp chapter to the summit chapter
- **THEN** the fire and insect sounds fade out and high-altitude wind fades in

### Requirement: Mute control that is remembered

A visible mute control SHALL be present in every chapter, and the visitor's choice SHALL persist across reloads and visits on the same browser.

#### Scenario: Mute persists

- **WHEN** a visitor mutes audio and reloads the page
- **THEN** the control shows muted and no sound plays after the next gesture

### Requirement: No downloaded audio

The soundscape SHALL be generated in the browser, and the film SHALL NOT download audio files.

#### Scenario: No audio requests

- **WHEN** the film plays all five chapters with sound on
- **THEN** no audio file is requested over the network

### Requirement: Ambient music under the nature sounds

The soundscape SHALL include generative ambient music (sustained chords and a sparse melody) in addition to the nature layers. Each chapter SHALL define the music's key and intensity, and changing chapter SHALL cross-fade it. The music SHALL be generated in the browser.

#### Scenario: Music plays

- **WHEN** the soundscape is on in any chapter
- **THEN** the music layer is audible together with that chapter's nature layers

#### Scenario: Music follows the climb

- **WHEN** the visitor moves from the valley to the summit
- **THEN** the music changes key and grows in intensity over the transition
