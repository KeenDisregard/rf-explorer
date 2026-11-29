# Codebase Assessment

## Current State of the Codebase

The RF Explorer application is a well-structured project using modern build tools (Vite, TypeScript) and maintaining a solid test suite (Vitest for physics, Playwright for E2E). The domain logic (RF physics calculations) is cleanly separated into `src/lib/physics.ts`, which boasts good type definitions and is thoroughly tested. The 3D visualizations are modularized into `antenna3d.ts` and `propagation3d.ts`.

However, the UI and state management layer (`src/app.ts`) is currently written in a monolithic, imperative "vanilla TypeScript" style. It directly manipulates the DOM, manually syncs state with UI elements, and couples 2D canvas rendering with DOM event listeners within a massive `DOMContentLoaded` block (~700 lines).

## Improvement Opportunities

### 1. UI Framework Migration
The most significant opportunity for improvement is migrating the UI from manual DOM manipulation to a declarative UI framework like React, Vue, or Svelte.
* **Why:** Manual DOM updates (`document.getElementById('...').textContent = ...`) and manual class toggling are error-prone and scale poorly as the application grows.
* **Benefit:** A declarative framework would handle state-to-UI synchronization automatically, allow breaking `app.ts` into reusable components (e.g., `AntennaSelector`, `FrequencyStats`, `PropagationCanvas`), and significantly improve long-term maintainability.

### 2. State Management
Currently, state is held in a single local `state` object inside `app.ts`, and updates require manual calls to `updateAntennaUI()`, `updateFrequencyUI()`, etc.
* **Why:** This tightly couples state mutation to side effects (UI rendering).
* **Benefit:** Centralizing state (e.g., using Redux, Zustand, or built-in context/stores of a framework) would make the application flow easier to reason about and test.

### 3. Canvas Rendering Separation
The 2D canvas drawing logic (`drawHero`, `drawAntennaPattern`, `drawFrequencyPropagation`) is mixed with the rest of the app logic in `app.ts`.
* **Why:** Mixing rendering logic with UI control logic reduces readability.
* **Benefit:** Extracting the 2D rendering into its own module (similar to how 3D is handled in `antenna3d.ts` and `propagation3d.ts`) would clean up `app.ts` and make the drawing functions independently testable.

### 4. Removal of Globals
In `main.ts`, modules are attached to the global `window` object (e.g., `window.RFPhysics = RFPhysics`) for historical reasons ("still used by some HTML inline scripts").
* **Why:** Global variables are an anti-pattern that can lead to naming collisions and make dependencies harder to track.
* **Benefit:** Since there are no remaining inline scripts in `index.html` that actually use these globals, they can be safely removed, relying entirely on ES modules.

## Is a Ground-up Rethink Preferable?

**No, a complete ground-up rethink is not recommended.**

The core of the application—the physics engine (`lib/physics.ts`) and the 3D rendering logic (`lib/*3d.ts`)—is solid, well-typed, and well-tested. Throwing this away would be a waste of valuable, working code.

Instead of a rewrite, a **gradual refactoring or UI layer replacement** is preferable:
1.  **Preserve the Core:** Keep `src/lib/` exactly as it is.
2.  **Replace the Shell:** Replace `index.html` and `app.ts` with a modern framework application (e.g., a React app). The components can simply wrap the existing canvas elements and call the existing `lib` functions.
3.  **Iterative Migration:** Since Vite supports adding plugins for React/Vue/Svelte easily, the UI can be migrated iteratively component by component if needed, or entirely replaced in one PR since the app is relatively small.

This approach minimizes risk, retains all the business value of the physics and 3D implementations, and solves the architectural bottlenecks in the UI layer.