# Prostaffino — Platform Features Log

This document maintains a complete record of every feature, visual system decision, layout component, and interactive capability implemented in **Prostaffino**.

---

## 1. Brand Colour System
Strict teal-and-mint visual identity with zero unrelated accent colours:
- **Primary Brand Colour (Dark Teal):** `#008080` — primary CTAs, highlighted typography (`opportunities`), active states, and icons.
- **Secondary Colour (Mint):** `#E0F7F4` — translucent hero panels, subtle icon surfaces, and soft decorative washes.
- **Deep Teal:** `#004D4D` — lower hero notification card, employer accent blocks, and final CTA container.
- **Primary Text:** `#102E2C` — high-contrast headings and body copy (`#486865` for secondary copy).
- **Page Background:** `#F5FBFA` — calm off-white mint canvas alternating with `#FFFFFF` sections.
- **Card Surfaces:** `#FFFFFF` — crisp surface separation with thin `#D1EAE6` borders and `8–16px` corner rounding.

---

## 2. Hero Background & Motion System
- **Ambient Breathing Gradient (`src/components/AmbientHeroBackground.jsx`, `src/index.css`)**:
  - Predominantly off-white/light mint on the left side for `#102E2C` text readability.
  - Deeper `#004D4D`, `#008080`, and muted turquoise (`#2A9D8F`) concentrated on the right side via blurred radial gradients with organic edge blending.
  - Continuous slow CSS keyframe loops (`14s`, `16s`, `19s`) animating scale, opacity, and position like softly breathing ambient light, paired with a primary top-right constellation network and a subtle, low-opacity bottom-left edge network accent that preserves clean text legibility.
- **Restrained Card & Scroll Motion (`src/components/RevealSection.jsx`, `src/index.css`)**:
  - Independent floating animations (`6s`, `7s`, `8s`) on the 3 hero conceptual cards, capped at `5–7px` vertical travel.
  - Subtle staggered entrance animations on hero left-column content and minimal IntersectionObserver scroll reveals on lower sections.
  - Full `@media (prefers-reduced-motion: reduce)` support disabling all ambient, floating, and reveal transitions.

---

## 3. Brand Logo, Taskbar Icon & Hero Composition
- **Official Brand Logo & Taskbar Icon (`public/images/prostaffino-logo.png`, `public/favicon.png`, `index.html`)**:
  - Replaced header, footer, and authentication modal wordmarks with the official transparent `ProStaffino` logo featuring the teal 4-pointed sparkle dot.
  - Added cropped high-DPI `ProStaffino` `P✦` taskbar/browser tab icons (`favicon-32.png`, `favicon-64.png`, `favicon.png`, and `apple-touch-icon`).
- **Minimal Navigation Bar (`src/components/Header.jsx`)**:
  - **Left:** Official `ProStaffino` logo.
  - **Centre:** `Find Jobs`, `Find Talent`, `How It Works`, `About Us`.
  - **Right:** `Log In` and `Start Hiring` buttons with refined `8px` (`rounded-lg`) corners and mobile drawer.
- **Asymmetrical Two-Column Hero (`src/components/Hero.jsx`)**:
  - **Left Column:** Shared full-width left alignment (`w-full px-6 sm:px-10 lg:px-16` aligned flush with the header `ProStaffino` logo), enlarged stacked headline (`"Connections that matter. Opportunities that last."` up to `74px` with `Opportunities` highlighted in `#008080`), supporting value copy, **`Find a Job`** primary CTA, and **`Start Hiring`** secondary CTA.
  - **Right Column (3 Overlapping Custom HTML/CSS Conceptual Cards):**
    - *Main Card:* Translucent mint glass surface (`rgba(224, 247, 244, 0.72)`) showing candidate title, skills (`INVENTORY OPS | DISPATCH | TEAM COORDINATION`), experience, location, and availability.
    - *Upper-Right Card:* White `#FFFFFF` surface with `"Profile verified"` checkmark indicator.
    - *Lower-Left Notification Card:* Deep teal `#004D4D` surface with white `"Interview scheduled"` status text.
- **Industries Panel Below Hero (`src/components/IndustryConnectionsSection.jsx`)**:
  - Wide `#F0F8F5` **Our Industry Connections** showcase featuring a clean wave curve continuously traced at 60fps (`requestAnimationFrame` + `getPointAtLength`) by 12 equally-spaced palette dots (`#4A8282`, `#008083`, `#79B9B3`, `#B5DCD6`) linking IKS Health, Data Marshall, Medicine, and interactive **+ More connections**.
  - Interactive company logo cards stretch smoothly horizontally only (`64–90px` fixed height, expanding in width up to `430px` on hover/focus/tap), keeping the company logo clearly visible on the left while revealing the company name, sector badge, and description on the right.

---

## 4. Homepage Sections (`#FFFFFF` / `#F5FBFA` Alternating Rhythm)
1. **Browse Jobs by Category (`src/components/CategoriesSection.jsx`)**:
   - 8 structured role categories (*Sales & Business Development, Retail & Store Operations, Logistics & Delivery, Customer Support, Back Office & Administration, Technology & Engineering, Finance & Accounting, Skilled Trades & Field Tech*). Clicking any card scrolls smoothly to Featured Job Opportunities filtered by that industry.
2. **Featured Job Opportunities (`src/components/FeaturedJobsSection.jsx`)**:
   - Stable, responsive job discovery grid with live text search (by title, city, or skill) and industry filter tabs (`All`, `Sales`, `Retail`, `Logistics`, `Customer Support`, `Back Office`, `Technology`).
   - Each job card displays industry tag, work type, location, experience, compensation range, skills, and **`Apply Now`** button.
3. **How It Works (`src/components/HowItWorksSection.jsx`)**:
   - Clean 3-step explanation: *Create your profile or post a role*, *Connect directly with verified matches*, and *Schedule interviews and hire with confidence*.
4. **Separate Sections for Job Seekers & Employers (`src/components/AudienceSections.jsx`)**:
   - Dedicated **For Job Seekers** block with **`Find a Job`** CTA and **For Employers** block with **`Start Hiring`** CTA.
5. **Platform Benefits (`src/components/PlatformBenefits.jsx`)**:
   - 4-column overview covering *Verified Identities*, *Local City Discovery*, *Direct Scheduling*, and *Clear Expectations*.
6. **Frequently Asked Questions (`src/components/FAQ.jsx`)**:
   - Single-open accessible accordion answering 6 key candidate and employer questions.
7. **Final Call-to-Action & Footer (`src/components/FinalCTA.jsx`, `src/components/Footer.jsx`)**:
   - High-contrast Deep Teal CTA banner with **`Find a Job`** and **`Start Hiring`** buttons, followed by a clean 4-column footer.

---

## 5. Interactive Modals
- **Log In Modal (`src/components/AuthModal.jsx`):** Job Seeker / Employer toggle with 10-digit mobile number verification request.
- **Job Application Modal (`src/components/ApplyModal.jsx`):** Pre-filled with selected role metadata, capturing applicant name, mobile number, city, experience, and availability.
- **Start Hiring Modal (`src/components/StartHiringModal.jsx`):** Employer role posting modal capturing job title, industry, city, company name, salary range, and contact details.
