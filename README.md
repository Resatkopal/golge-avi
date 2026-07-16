# Blackout

**You saw it. It's gone. Take the shot.**

A physics-based reflex game: an object (apple, banana, stone, balloon, bird...) is launched across the screen under realistic physics — and you only see it for an instant. Then the lights go out, but the object keeps flying with gravity, air drag and angular momentum. Picture its speed, angle and weight in your head, then tap at the right moment to shoot.

**Play it live:** https://resatkopal.github.io/blackout/

## Gameplay

- Every object flies differently: stones drop fast, balloons drift, leaves flutter, bananas spin, birds flap.
- Perfect hit = 100, close = 80, graze = 50 — consecutive hits build a combo multiplier up to ×4.
- Miss and you'll see exactly why: the full trajectory, the object's real position, the distance in cm, and whether you fired too early or too late.
- 3 lives. As you progress, objects get smaller and faster, the glimpse gets shorter, and walls start bouncing.

## Tech

- Pure HTML5 / Canvas / JavaScript — no external libraries or CDN dependencies.
- All sound is synthesized with WebAudio; there are no asset files.
- Works on mobile and desktop, played with a single finger/click.

## Run locally

Serve the folder with any static server, e.g.:

```
python3 -m http.server 8000
```
