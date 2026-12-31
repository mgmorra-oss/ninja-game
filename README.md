# Moonlit Shadow — Level 1
Original Three.js stealth-ninja browser game. Play: https://mgmorra-oss.github.io/ninja-game/

Buildings, dogs, missions, and most animation are original work in this repository.

## Character models

The playable ninja uses the CC0 **Black Ninja Character** by Mint ([black-ninja-character](https://mint.gg/free-3d-models/black-ninja-character)). The mesh is CC0. It was fitted to the shared 17-bone skeleton and driven with CC0 idle, walk, jog, jump, flip, and strike motions from Mesh2Motion. The rigged file lives at `assets/chars/ninja.glb`.

Armored guards use the CC0 **Samurai Warrior Character** by Mint ([mintdotgg/free-animated-3d-characters](https://github.com/mintdotgg/free-animated-3d-characters)). The mesh is CC0. The idle, walk, and jog motions are from Mesh2Motion and are also CC0. The file lives at `assets/chars/samurai.glb`. Spears, bows, and hand lanterns are original meshes parented to those rigs.

Until a rigged file finishes loading, the older procedural bodies in `ninja.js` and `models.js` stay visible. Costume layers, faces, and cloth weave maps for that fallback are generated in code.
