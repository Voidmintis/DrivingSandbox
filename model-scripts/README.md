# Model scripts

These Python scripts build the original vehicles and objects in the game with [Blender](https://www.blender.org)'s Python module (`bpy`). The game does not need them to run.

- `kit.py` has the shared helpers and materials. `crusher.py`, `person.py`, `plane.py`, `props.py` and the scripts named after vehicles each build one thing.
- `clin.py` and `clcargo.py` build the inside of the regular and cargo CL-1201.
- `arms.py` builds the three missiles.
- `pack.py` turns the finished models into the `*-data.js` files the game loads.
- `thumbs.py`, `thumbs2.py`, `thumbs3.py`, `view.py` and `studio.js` make preview pictures.

The folder paths inside the scripts point at the computer they were written on, so change them before running anything.

The muscle car is not built here. See the credits in the main README.
