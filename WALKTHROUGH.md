# Walkthrough notes (interview)

## What to show
- Add two or three risk factors with different weights.
- Evaluate a project and point out the total score (0–100).
- Show the per-factor breakdown table and the calculation details expander.
- Clear factors and show the empty state.

## Decisions made
- Chose weight scale **1–5** and value scale **0–10** for simple UX.
- Normalized weights internally to keep the final score understandable and comparable.
- Used an in-memory store for speed and minimal setup.
- Kept the UI single-page with three clear sections for learnability.
