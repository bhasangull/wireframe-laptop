# Wireframe Laptop

A folding SVG laptop built with Svelte. Each key moves independently. A held key stays down while its neighbors move slightly, and typing replaces the animated sunset with a small text display.

## Controls

- Tap a key or focus the laptop with Tab and start typing. Text stays in memory on the page.
- Press Enter on an empty line to explore the simulated terminal. Tap any command to run its animation. No system commands are executed.
- Press Esc to clear the display and return to the landscape.
- Click the lid to toggle it or drag it vertically to adjust the angle.
- Drag the trackpad horizontally to rotate the laptop. Click it to reset the view.
- Use the left and right arrows to rotate and the up and down arrows to open and close.
- Toggle the speaker to mute key clicks. Idle animation is silent.

## Run locally

Use Node.js 22.18 or later.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Append `?lang=tr` for Turkish accessibility labels.

Run `npm test` to check the projection, keyboard layout and display wrapping. Run `npm run build` to produce a static site in `dist/`.