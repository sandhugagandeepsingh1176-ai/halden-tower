# Halden Tower

An interactive 3D site for a fictional office tower. Scroll through 42 floors of the tower in a hazy city, open any floor to see the fitted office from above, then take a guided walkthrough or walk freely with W A S D.

Built with [three.js](https://threejs.org) (vendored in `vendor/`, no build step). The tower is modelled on drone footage of a Bengaluru high-rise, and the office on an indoor fly-through.

## Run locally

```
python serve.py        # http://localhost:5173
```

On Windows you can double-click `start-site.bat`. The site needs a web server: opening `index.html` directly from disk won't load the 3D files.

## Layout

- `js/main.js`: loading, lighting, camera, modes and UI
- `js/tower.js`: the tower
- `js/city.js`: the surrounding city
- `js/office.js`: the fitted office floor
- `assets/`: sky HDRI, textures, 3D models and reference photos

Deployed on Render as a static site from `render.yaml`.

## Credits

- Sky, textures and most furniture: [Poly Haven](https://polyhaven.com) (CC0)
- "GlamVelvetSofa" and "SheenChair" by Wayfair, from the [Khronos glTF sample assets](https://github.com/KhronosGroup/glTF-Sample-Assets) (CC BY 4.0)
- Reference photos: [Unsplash](https://unsplash.com)
- three.js (MIT)
