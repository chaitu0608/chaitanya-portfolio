# Lanyard card

`LanyardCard` is a React component using the project's existing Framer Motion dependency; no additional packages are required. The About section already renders it.

```tsx
<LanyardCard name="chaitanya dhamdhere" tagline="engineer · builder · freelancer · student · business · explorer" college="KJ Somaiya College Of Engineering" identifier="chaitu0608" photo="/images/portrait.jpg" strapText="KJ Somaiya College Of Engineering" accent="#6ee7b7" size={220} motionEnabled />
```

All props are optional. `size` is the card width in pixels; `accent` sets the accent color. `motionEnabled={false}` disables dragging, and reduced motion is respected automatically. The card still flips when selected. If the image fails, the card retains its dark background and readable text. The default portrait uses the provided remote URL; place an authorized image in `public/` and change `photo` to use a local asset.

The referenced Framer source was unavailable for inspection. This is an original CSS and Framer Motion interpretation: it uses spring-based dragging and a two-sided flip rather than the reference's 3D physics simulation.
