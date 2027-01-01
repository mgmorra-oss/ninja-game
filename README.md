# Moonlit Shadow — Level 1
Original Three.js stealth-ninja browser game. Play: https://mgmorra-oss.github.io/ninja-game/

Buildings, dogs, missions, and most animation are original work in this repository.

## Environment textures

Street paving, plaster, wood siding, floor planks, bark, grass, stone, tatami, and roof tile color maps come from [ambientCG](https://ambientcg.com/), released as CC0. They are compressed for the browser and live under `assets/tex/`.

## Stealth

The ninja can crouch-sneak, crawl under an engawa, hug a wall and lean around a corner, shimmy a ledge, hide in grass, breathe through a reed in water, or crouch on a porch beam. Whistle or toss a coin to lure a guard, and snuff a nearby lantern. Deathblows work from behind, from above, from a ledge, and from a corner. The light gem and noise line on the HUD show how exposed you are. Surface underfoot changes footstep noise.

## Character models

The playable ninja uses the CC0 **Black Ninja Character** by Mint ([black-ninja-character](https://mint.gg/free-3d-models/black-ninja-character)). The mesh is CC0. It was fitted to the shared 17-bone skeleton and driven with CC0 motions. Idle, walk, jog, stealth run, bow, ledge hang, climb, and the rope hang come from Mesh2Motion. Crouch, cautious walk, sprint, jump, land, and the sword strike come from the CC0 [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html), because those Mesh2Motion clips folded the shorter Mint torso or missed the planted-foot timing. Both libraries are authored on a T-pose skeleton. They were retargeted onto the ninja A-pose by matching each limb's direction from the child joints, because the Mint bones themselves all point up and cannot take a raw bone-matrix copy. Locomotion stays in place, and playback speed follows the planted-foot stride. Catch, pull, swing, and ledge grabs use the two-hand ledge hang, so both hands stay on the rope or lip. Roof mantles play the wall-climb cycle while the body rises outside the lip and steps onto the roof. Crouch sneak is paced to the planted-foot stride so the feet stay put. The rigged file lives at `assets/chars/ninja.glb`.

Armored guards use the CC0 **Samurai Warrior Character** by Mint ([mintdotgg/free-animated-3d-characters](https://github.com/mintdotgg/free-animated-3d-characters)). The mesh is CC0. The idle, walk, and jog motions ship with the character. Sprint and cautious-walk are Quaternius Universal Animation Library clips retargeted the same way as the ninja, and both are CC0. The file lives at `assets/chars/samurai.glb`. Spears, bows, and hand lanterns are original meshes parented to those rigs.

Until a rigged file finishes loading, the older procedural bodies in `ninja.js` and `models.js` stay visible. Costume layers, faces, and cloth weave maps for that fallback are generated in code.
