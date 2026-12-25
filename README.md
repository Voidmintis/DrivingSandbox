# Driving Sandbox

A 3D driving and flying game that runs in your web browser, on a computer or a phone.

Drive a muscle car, a box truck, the Devel Sixteen, the ThrustSSC and the giant BELAZ 75710. Fly a cargo 777, an F-16, an AH-64 Apache helicopter, the Lockheed CL-1201 and the Space Shuttle, all the way to the Moon. The F-16 and the Apache can lock on to targets and launch missiles. The world never ends, and crashes bend cars, knock down trees and leave craters.

## How to play

The game has to be opened from a web server. Double-clicking `index.html` will not work.

On your own computer, with Python installed:

```
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser. You need to be online, because the game loads two free libraries from the internet.

Press Tab for the menu. The controls are shown on the screen.

## What is in here

| File | What it does |
|---|---|
| `index.html`, `ui.css` | The page, the menus and the main game loop |
| `sim.js` | Car physics, the ground and craters |
| `fly.js`, `ships.js` | Aircraft physics and models |
| `arms.js` | Targets, locking on and missiles |
| `cargo.js`, `walk.js` | Cargo holds and walking around |
| `damage.js`, `crush.js`, `mill.js` | Crash damage and the crushing works |
| `world.js`, `nature.js`, `climate.js` | Land, road, plants, seasons and weather |
| `inventory.js`, `models.js` | The Objects menu and model loading |
| `*-data.js` | The 3D models, pictures and engine sounds |
| `make_engine_sounds.py` | Makes the engine sounds |

## Credits

Made with help from Claude. Other people's work used in the game:

| What | Who made it | License |
|---|---|---|
| Muscle car model and textures (`car-data.js`) | ["70 muscle car"](https://sketchfab.com/3d-models/70-muscle-car-31c9bfbf27d14f96aaec46a0d4d99bd4) by [Wardster](https://sketchfab.com/WardsterSAW) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Moon picture (`earth-data.js`) | [Solar System Scope](https://www.solarsystemscope.com/textures/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Earth picture (`earth-data.js`) | Natural Earth III by Tom Patterson, [www.shadedrelief.com](https://www.shadedrelief.com/natural3/) | Public domain |
| [three.js](https://threejs.org), 3D graphics | three.js authors | MIT |
| [Rapier](https://rapier.rs), physics | Dimforge | Apache 2.0 |

Changes made: the muscle car was cut into parts, repainted and made smaller for the web, and the Earth and Moon pictures were shrunk and edited.

The engine sounds are made by `make_engine_sounds.py`. The other vehicles and objects are original models made for this game. They are not connected with the companies whose vehicles inspired them.
