# Joined

A place to gather online. People walk around a riverside park, visit stalls, react, dance, and watch a show that a host controls. The first event is New Year's Eve 2027.

The site name lives in `src/brand.ts`. Change it there.

## Run it

```bash
npm install
npm run dev
```

`npm run build` type-checks and writes the site to `dist/`. Vercel detects Vite and needs no extra settings: import the repository and deploy.

`npm run build:preview` packs the whole site into one HTML file, `dist-preview/index.html`. YouTube needs a real web address, so the playlist may not play from that file.

## What works now (phase 1)

- Walk with a thumb stick, or WASD and arrow keys. Drag to look, pinch or scroll to zoom.
- Pick a name, coat, skin tone and hair.
- Six stalls: chai and cocoa, sparklers, party hats, glow sticks, rockets, and a wishing wall whose notes fall with the confetti at midnight.
- Eight reactions that pop up over your head, six emotes and dances, and a jump.
- Host desk: countdown city, midnight rehearsal, fireworks, music, city lights, announcements.
- Five pieces of music played live by a small synth. Four are original; Auld Lang Syne is traditional and in the public domain.
- YouTube playlist: the host pastes video links and they play one by one in YouTube's own player. Videos that can't be embedded are skipped with a reason. Tapping the beat sets the tempo for lights and dancing. A song pauses 10 seconds before midnight and resumes after the show. The list is part of the shared event state and is saved on the device.
- Fireworks with launch, burst, echo and crackle sounds, all generated in the browser.

Everyone else in the park is scenery. They have no names and can be switched off from the host desk.

## The midnight sequence

It is a cue sheet in `src/events/newYear.ts`, timed in seconds from zero. At -10 the city goes dark and the giant wheel counts down. At zero the fireworks go up and the camera rises over the park for 8 seconds. From 2.4 seconds the lights come back block by block on the beat, ending with the wheel and the bridge. Moving or tapping gives the camera back early. With reduced motion turned on, the camera stays put and the numbers show on screen instead. **Rehearse midnight** on the host desk plays all of it.

## How it is laid out

| Folder | What is in it |
| --- | --- |
| `src/events` | One file per event: text, times, colours, stalls, set list and the midnight cue sheet |
| `src/core` | Session state and host commands, the player record, input |
| `src/world` | Sky, river, city, bridge, wheel, park |
| `src/people` | Drawing people, and the scenery crowd |
| `src/show` | Fireworks, the midnight camera move, confetti, wishes, reactions |
| `src/audio` | Tracks as data, the synth that plays them, firework sounds, and the YouTube player |
| `src/ui` | Join screen, buttons, host desk |

## Next phases

**Phase 2, many people at once.** Every host control is a `HostCommand` sent through a `Transport` (`src/core/session.ts`). Today that is a loopback. Replace it with one that talks to a server, send each visitor's `PlayerState` (`src/core/player.ts`) the same way, and add the arrivals to the `people` map in `src/main.ts`. The crowd is drawn with instancing, up to 72 people (`CAP` in `src/people/crowd.ts`). Host permission also has to be checked on that server: for now every visitor sees the host desk.

**Phase 3, more events and themes.** Add a file beside `src/events/newYear.ts` that fits the `EventTheme` type, and choose between them where `src/main.ts` sets `theme`.
