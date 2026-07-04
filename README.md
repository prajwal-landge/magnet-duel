# Magnet Duel 🧲

**Magnet Duel** is a fast-paced, high-stakes 1v1 physics arcade game played between a player and an adaptive bot. Each side controls a powerful electromagnetic generator fixed at opposite ends of a circular arena. Loose, high-energy metal orbs spawn in the middle of the field. Your goal is to use magnetic force beams to drag these orbs to your scoring zone before the arena’s outer field collapses inward, shrinking the play space and forcing riskier, close-quarters fights over the remaining orbs.

Whoever captures more orbs (or reaches the target score limit first) wins the match instantly.

---

## 🎮 Core Features

*   **Custom Vector Physics**: Real-time rigid-body collisions, circular boundary bounces, and magnetic attraction/repulsion fields.
*   **Special Orbs**: Five distinct metal orb types, each introducing unique weight, bounciness, and collision mechanics.
*   **"Magnetic Singularity" (Hyper Charge)**: Build up energy to unleash a wide, triple-strength golden magnetic beam for clutch, last-second steals.
*   **Adaptive Bot Opponent**: An AI bot that reacts with dynamic HUD tags representing emotions like `TAUNTING 😏`, `STEALING ⚡`, `PANIC! 😱`, and `SAD 😭`.
*   **Sudden-Death Overtime**: Tiebreakers trigger a cinematic shift: a dark vignette overlay, camera zoom, letterbox bars, and snapping lightning arcs across the arena.
*   **Aesthetic Customization**: Choose from four visual themes (**Space Void**, **Cyber Grid**, **Molten Core**, **Ice Field**) and multiple magnet core skins.
*   **Zero-Configuration Deployment**: Optimized for Vercel with zero database dependencies—all settings are persisted locally in the browser.

---

## 🕹️ How to Play (Tutorial)

### 🎯 The Objective
Drag floating metal orbs into your **Goal Zone**:
*   **Player Goal Zone**: The blue glowing sector at the **bottom** of the arena circle.
*   **Bot Goal Zone**: The red glowing sector at the **top** of the arena circle.
*   Every standard orb captured earns **1 point**.
*   The first to reach the target score wins. If the timer runs out, the arena collapses rapidly. If a tie occurs, you enter **Sudden Death Overtime** where the first capture wins!

---

### ⌨️ Controls

#### Desktop (Keyboard & Mouse)
*   **Aim**: Move your cursor around the canvas to aim your magnet's directional pointer.
*   **PULL (Attract)**: **Hold Left Click** to emit an attraction beam, pulling orbs in your aim cone toward your magnet.
*   **REPEL (Push)**: **Hold Spacebar** to emit a repulsion beam, pushing orbs away (ideal for blocking the bot).
*   **HYPER PULL (Singularity)**: Press **Shift** or **E** when the radial charge ring around your magnet is fully charged (100% gold glow) to activate the supercharged pull.

#### Mobile & Touch Devices
*   **Aim**: Drag your finger on the canvas to rotate the aim pointer.
*   **PULL (Attract)**: Touch the screen to pull orbs.
*   **REPEL (Push)**: Hold the virtual **REPEL** button on the bottom left of the controls pad.
*   **HYPER PULL (Singularity)**: Tap the virtual **HYPER PULL** button when charged.

---

## 🔮 The Orb Registry

To master the duel, you must learn to identify and handle different orbs:

| Orb Type | Appearance | Mass & Friction | Point Value & Behavior |
| :--- | :--- | :--- | :--- |
| **Standard Orb** | Cyan/Green | Standard Mass | **1 Point**. Reliable and predictable trajectory. |
| **Supercharged** | Gold double-ring | Standard Mass | **2 Points**. Extremely bouncy; flies off walls and other orbs. |
| **Heavy Lead** | Violet thick shell | **$3.2\times$ Mass** | **1 Point**. Slides with low friction, but slow to attract. |
| **Repulsive** | Pulsing neon pink | Standard Mass | **1 Point**. Emits a repulsion shockwave pushing nearby orbs away on impact. |
| **Volatility** | Red dashed circle | Standard Mass | **1 Point**. Explodes on capture, shoving remaining active orbs away from the goal. |

---

## 💡 Tactical Tips & Strategies

1.  **Denial and Blocking**: If the bot is pulling a high-value **Supercharged Orb** near its top goal, aim at the orb and hold **Spacebar (Repel)**. You will blast the orb back into the center, denying the bot and setting up a counter-attack.
2.  **Volatile Shockwaves**: Scoring a **Volatility Orb** triggers a massive blast. Use this blast to push other orbs close to the bot's goal away, or blast them into your own corner.
3.  **Singularity Management**: Keep pulling or repelling to charge your singularity meter. Don't waste it on standard orbs; save your **Hyper Pull** for heavy lead orbs or to steal a gold orb right out of the bot's grasp!
4.  **Bot Psychology**: Watch the Bot's reactive status. When the bot shows `PANIC! 😱`, it will play aggressively and target orbs closer to your goal. Anticipate its movements and defend your line!

