# External Genital Homology & Morphogenesis — Netter Atlas Edition

A completely new procedural 3D biomedical visualization inspired by **Frank H. Netter's *Atlas of Human Anatomy* (Plates 356–366)**, *Langman's Medical Embryology*, and *Guyton & Hall Medical Physiology*.

## Key Features & Anatomical Upgrades

- **Netter-Grade Procedural Sculpting (100% Built From Scratch):**
  - **Natural Male Anatomy:** True trefoil penile cross-section (paired dorsal corpora cavernosa + ventral corpus spongiosum), oblique overhanging **corona glandis** dipping to a ventral frenular V-notch, distinct coronal sulcus, sculpted frenulum, vertical slit external urethral meatus, subtle dorsal superficial vein, and natural gravity-draped flaccid posture transitioning smoothly into a rigid upward erect curve (+52% length, +34% girth).
  - **Natural Female Anatomy:** Sculpted adipose labia majora with anterior/posterior commissures, organically ruffled pliant labia minora bifurcating anteriorly into the **clitoral prepuce (hood)** and **clitoral frenulum** and uniting posteriorly at the **fourchette**, glistening vestibule with urethral papilla, and deep 3D recessed vaginal introitus rimmed by hymenal caruncles.
  - **Separated Intrascrotal Male Testicles, Epididymides & Spermatic Cords:** Independent sculpted Left and Right ovoid testes wrapped in pearlescent bluish-ivory **tunica albuginea** with fine branching capsular vessels, each hugged posterolaterally by a C-shaped lobulated **epididymis** (caput, corpus, cauda) and suspended by an ascending **spermatic cord** (pampiniform venous plexus + cremasteric fibers). Includes natural human **left-lower testicular asymmetry**, embryological descent, and cremasteric elevation during arousal.
  - **Adjustable Scrotal Wall Opacity Control:** Real-time opacity slider (`0%–100%`) with presets (`Opaque 100%`, `Translucent 35%`, `Ghost 12%`, `Cutaway 0%`, keyboard shortcut `O`), Fresnel-weighted anatomical overlay shading, internal median scrotal septum reveal, and opacity-aware raycasting so users can hover/click directly on the internal testicles through the translucent scrotum.
- **Dual Visual Modes:** Warm ivory parchment **Netter Atlas** mode (procedural skin, mucosal, dartos rugae, and vascular PBR textures + pseudo-subsurface scattering) and color-coded **Embryology Clay** mode.
- **Bilingual UI (EN / VI)** & automated headless geometry/containment verification (`tools/verify-anatomy.mjs`).

## Running Locally

```bash
# Run automated anatomical geometry & containment checks
node genitals-edu-netter/tools/verify-anatomy.mjs

# Serve locally without cache
python3 genitals-edu-netter/tools/serve.py 8766
```

Then open `http://127.0.0.1:8766` in a modern browser.
