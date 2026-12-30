# Joined

A place to gather online. People walk around a riverside park, visit stalls, react, dance, and watch a show that a host controls. The first event is New Year's Eve 2027.

The site name lives in `src/brand.ts`. Change it there.

## Run it

```bash
npm install
npm run dev
```

`npm run build` type-checks and writes the site to `dist/`. Vercel detects Vite and needs no extra settings: import the repository and deploy.

`npm run build:preview` packs the whole site into one HTML file, `dist-preview/index.html`.

## What works now (phase 1)

- Walk with a thumb stick, or WASD and arrow keys. Drag to look, pinch or scroll to zoom.
- Pick a name, coat, skin tone and hair.
- Six stalls: chai and cocoa, sparklers, party hats, glow sticks, rockets, and a wishing wall whose notes fall with the confetti at midnight.
- Eight reactions that pop up over your head, twelve emotes and dances, and a jump. Q or the button on the right puts down whatever you are holding.
- Ten skateboards and electric scooters are left around the park, some of them tucked away (`src/world/rides.ts`). They steer and roll rather than strafe, stay where you leave them, and are plain data with a `rider`, ready to share in phase 2.
- The dance floor (`src/show/party.ts`) has a mirror ball, moving beams and a net of balloons that drops at midnight. The Party Table hands out confetti poppers and horns (R uses what you hold), and ten seconds after midnight everyone is offered a glass for a toast.
- The Drop: the host's button thins the music out for a few beats, then smoke jets fire and the whole crowd jumps (`src/show/drop.ts`). Works with any song.
- Dance challenge on the ringed spot: copy the DJ's moves on the beat with four big buttons or the arrow keys. Rules are in `src/game/dance.ts`; the best score is `SessionState.champion` and wears the crown.
- Conga line (`src/people/conga.ts`): start one from the dance menu, or join one that passes. It is an ordered list of ids, ready to share in phase 2.
- Photo booth with 2027 glasses, a gold frame, hats and poses, and wristbands on everyone that change colour together with the music.
- People in the park carry things from the stalls and stop by to pick up more. Empty hands fill with sparklers and glow sticks as midnight gets close.
- The sky lawn (`src/world/lawn.ts`): blankets in a dark corner where people lie down together. Lying back brings out faint stars and the odd shooting star. `PlayerState.rest` says which spot someone is on, so real guests can share the blankets in phase 2.
- Host desk: countdown city, midnight rehearsal, fireworks, music, city lights, announcements.
- Five pieces of music played live by a small synth. Four are original; Auld Lang Syne is traditional and in the public domain.
- Your songs: the host picks MP3 files from their own device and they play one by one, with reorder, skip, pause and remove. The files stay in that browser's storage and are never uploaded. The app finds the beat of each song (`src/audio/beats.ts`), and the lights and dancers follow it. A song pauses 10 seconds before midnight and resumes after the show.
- Music plays from the party stage: full on the dance floor, faint and muffled across the park. At midnight the whole park hears it. Each visitor has their own sliders for music, park sounds and everything, behind the sound button.
- Recorded fireworks, a cheering crowd at midnight, and a park background of people talking, water, wind and footsteps with its own volume. Every recording is CC0: see `src/audio/samples/SOURCES.md`.

Everyone else in the park is scenery. They have no names and can be switched off from the host desk.

## The midnight sequence

It is a cue sheet in `src/events/newYear.ts`, timed in seconds from zero. At -10 the city goes dark and the giant wheel counts down. At zero the fireworks go up and the camera rises over the park for about 5 seconds. From 1.3 seconds the lights come back block by block on the beat, ending with the wheel. Moving or tapping gives the camera back early. Anyone who can't see the wheel, because they face away from the city, gets the numbers on screen instead. With reduced motion turned on, the camera stays put. **Rehearse midnight** on the host desk plays all of it.

## How it is laid out

| Folder | What is in it |
| --- | --- |
| `src/events` | One file per event: text, times, colours, stalls, set list and the midnight cue sheet |
| `src/core` | Session state and host commands, the player record, input |
| `src/world` | Sky, river, city, wheel, park |
| `src/people` | Drawing people, and the scenery crowd |
| `src/show` | Fireworks, the midnight camera move, confetti, wishes, reactions |
| `src/audio` | Tracks as data, the synth that plays them, recorded sounds, and the player for the host's songs |
| `src/ui` | Join screen, buttons, host desk |

## Next phases

**Phase 2, many people at once.** Every host control is a `HostCommand` sent through a `Transport` (`src/core/session.ts`). Today that is a loopback. Replace it with one that talks to a server, send each visitor's `PlayerState` (`src/core/player.ts`) the same way, and add the arrivals to the `people` map in `src/main.ts`. The crowd is drawn with instancing, up to 72 people (`CAP` in `src/people/crowd.ts`). Host permission also has to be checked on that server: for now every visitor sees the host desk.

The host's song files also need uploading somewhere guests can stream them from: shared state holds only each song's key and title.

**Phase 3, more events and themes.** Add a file beside `src/events/newYear.ts` that fits the `EventTheme` type, and choose between them where `src/main.ts` sets `theme`.
