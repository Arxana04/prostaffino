import React from 'react';

export default function AmbientHeroBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0" aria-hidden="true">
      {/* Base predominantly light mint / off-white left canvas */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(108deg, #F5FBFA 0%, #F5FBFA 50%, #E4F6F3 78%, #BEE8E2 100%)'
        }}
      />

      {/* Slow continuous right-side teal wash pulse */}
      <div
        className="absolute inset-y-0 right-0 w-[56%] origin-right animate-ambient-wash"
        style={{
          background: 'radial-gradient(ellipse at 88% 45%, rgba(0, 128, 128, 0.25) 0%, rgba(42, 157, 143, 0.16) 44%, rgba(224, 247, 244, 0) 78%)'
        }}
      />

      {/* Concentrated Deep Teal gradient glow on the right side (slowly pulsing) */}
      <div
        className="absolute -top-[18%] -right-[12%] w-[56vw] h-[78vh] rounded-full blur-[100px] animate-ambient-primary"
        style={{
          background: 'radial-gradient(circle at 65% 42%, rgba(0, 77, 77, 0.46) 0%, rgba(0, 128, 128, 0.30) 45%, rgba(224, 247, 244, 0) 76%)'
        }}
      />

      {/* Secondary Dark Teal & Muted Turquoise lower-right ambient sweep */}
      <div
        className="absolute -bottom-[24%] right-[0%] w-[52vw] h-[68vh] rounded-full blur-[95px] animate-ambient-secondary"
        style={{
          background: 'radial-gradient(circle at 55% 55%, rgba(0, 128, 128, 0.38) 0%, rgba(42, 157, 143, 0.24) 45%, rgba(224, 247, 244, 0) 75%)'
        }}
      />

      {/* Mid-right soft mint & turquoise bridge to eliminate any sharp edges */}
      <div
        className="absolute top-[16%] right-[16%] w-[36vw] h-[54vh] rounded-full blur-[85px] animate-ambient-accent"
        style={{
          background: 'radial-gradient(circle at center, rgba(42, 157, 143, 0.24) 0%, rgba(154, 217, 210, 0.18) 50%, rgba(245, 251, 250, 0) 78%)'
        }}
      />

      {/* Left-side readability protection veil ensuring #102E2C text contrast */}
      <div
        className="absolute inset-y-0 left-0 w-[68%]"
        style={{
          background: 'linear-gradient(90deg, rgba(245, 251, 250, 0.96) 0%, rgba(245, 251, 250, 0.78) 58%, rgba(245, 251, 250, 0) 100%)'
        }}
      />

      <div
        className="absolute inset-x-0 top-0 h-72 sm:h-96"
        style={{
          background: 'linear-gradient(to bottom, rgba(187, 233, 199, 0.58) 0%, rgba(205, 240, 216, 0.30) 55%, rgba(205, 240, 216, 0) 100%)'
        }}
      />

      {/* Top-Right Constellation Network Pattern (replacing previous wave motif) */}
      <div
        className="absolute top-0 right-0 w-full sm:w-[88%] lg:w-[74%] h-full mix-blend-multiply opacity-75"
        style={{
          maskImage:
            'radial-gradient(ellipse 82% 85% at 90% 10%, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.72) 38%, rgba(0,0,0,0.28) 68%, rgba(0,0,0,0) 94%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 82% 85% at 90% 10%, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.72) 38%, rgba(0,0,0,0.28) 68%, rgba(0,0,0,0) 94%)'
        }}
      >
        {/* Softly blurred glow layer behind the network */}
        <svg
          viewBox="0 0 900 600"
          preserveAspectRatio="xMaxYMin slice"
          className="absolute inset-0 w-full h-full blur-[5px] opacity-40"
        >
          <defs>
            <linearGradient id="netGlowGrad" x1="100%" y1="0%" x2="15%" y2="85%">
              <stop offset="0%" stopColor="#004D4D" stopOpacity="0.9" />
              <stop offset="50%" stopColor="#008080" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#9AD9D2" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <g stroke="url(#netGlowGrad)" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="875" y1="68" x2="770" y2="24" strokeWidth="5" />
            <line x1="770" y1="24" x2="670" y2="112" strokeWidth="5.5" />
            <line x1="875" y1="68" x2="792" y2="178" strokeWidth="5" />
            <line x1="770" y1="24" x2="792" y2="178" strokeWidth="5" />
            <line x1="670" y1="112" x2="792" y2="178" strokeWidth="5.5" />
            <line x1="670" y1="112" x2="552" y2="62" strokeWidth="4.5" />
            <line x1="670" y1="112" x2="540" y2="190" strokeWidth="6" />
            <line x1="670" y1="112" x2="668" y2="262" strokeWidth="5.5" />
            <line x1="792" y1="178" x2="668" y2="262" strokeWidth="5" />
            <line x1="540" y1="190" x2="668" y2="262" strokeWidth="5.5" />
            <line x1="540" y1="190" x2="552" y2="62" strokeWidth="4" />
            <line x1="540" y1="190" x2="538" y2="338" strokeWidth="4.5" />
            <line x1="668" y1="262" x2="538" y2="338" strokeWidth="5" />
            <line x1="552" y1="62" x2="646" y2="14" strokeWidth="3.5" />
            <line x1="552" y1="62" x2="465" y2="34" strokeWidth="2.5" />
            <line x1="540" y1="190" x2="444" y2="132" strokeWidth="4" />
            <line x1="540" y1="190" x2="428" y2="246" strokeWidth="3.5" />
          </g>
        </svg>

        {/* Main crisp-yet-softly-blurred constellation network radiating from top-right */}
        <svg
          viewBox="0 0 900 600"
          preserveAspectRatio="xMaxYMin slice"
          className="relative w-full h-full blur-[0.6px] opacity-45"
        >
          <defs>
            <linearGradient id="netLineGrad" x1="100%" y1="0%" x2="15%" y2="85%">
              <stop offset="0%" stopColor="#004D4D" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#008080" stopOpacity="0.8" />
              <stop offset="80%" stopColor="#2A9D8F" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#9AD9D2" stopOpacity="0.15" />
            </linearGradient>
          </defs>

          {/* Connected Edges (thick near top-right hub, tapering down-left) */}
          <g stroke="url(#netLineGrad)" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {/* Upper-right primary cluster */}
            <line x1="910" y1="92" x2="875" y2="68" strokeWidth="3" />
            <line x1="875" y1="68" x2="770" y2="24" strokeWidth="3.2" />
            <line x1="875" y1="68" x2="792" y2="178" strokeWidth="3.2" />
            <line x1="770" y1="24" x2="792" y2="178" strokeWidth="3" />
            <line x1="770" y1="24" x2="670" y2="112" strokeWidth="3.4" />
            <line x1="670" y1="112" x2="792" y2="178" strokeWidth="3.5" />
            <line x1="792" y1="178" x2="884" y2="226" strokeWidth="2.4" />
            <line x1="792" y1="178" x2="862" y2="296" strokeWidth="2.2" />
            <line x1="792" y1="178" x2="772" y2="328" strokeWidth="2.2" />

            {/* Core hub triangles */}
            <line x1="670" y1="112" x2="646" y2="14" strokeWidth="2.6" />
            <line x1="670" y1="112" x2="552" y2="62" strokeWidth="3" />
            <line x1="552" y1="62" x2="646" y2="14" strokeWidth="2.4" />
            <line x1="552" y1="62" x2="538" y2="-10" strokeWidth="2.8" />
            <line x1="646" y1="14" x2="538" y2="-10" strokeWidth="2" />

            <line x1="670" y1="112" x2="540" y2="190" strokeWidth="3.6" />
            <line x1="670" y1="112" x2="668" y2="262" strokeWidth="3.4" />
            <line x1="792" y1="178" x2="668" y2="262" strokeWidth="3.2" />
            <line x1="540" y1="190" x2="668" y2="262" strokeWidth="3.4" />
            <line x1="552" y1="62" x2="540" y2="190" strokeWidth="2.6" />

            {/* Spokes extending left & down from hub */}
            <line x1="552" y1="62" x2="465" y2="34" strokeWidth="2" />
            <line x1="465" y1="34" x2="432" y2="-12" strokeWidth="1.6" />
            <line x1="540" y1="190" x2="444" y2="132" strokeWidth="2.8" />
            <line x1="540" y1="190" x2="428" y2="246" strokeWidth="2.4" />
            <line x1="428" y1="246" x2="342" y2="278" strokeWidth="1.6" />
            <line x1="668" y1="262" x2="656" y2="394" strokeWidth="2.4" />

            {/* Lower-left trailing branch & elbow */}
            <line x1="540" y1="190" x2="538" y2="338" strokeWidth="2.8" />
            <line x1="668" y1="262" x2="538" y2="338" strokeWidth="3.2" />
            <line x1="538" y1="338" x2="414" y2="390" strokeWidth="2.2" />
            <line x1="538" y1="338" x2="528" y2="468" strokeWidth="2" />
            <line x1="414" y1="390" x2="528" y2="468" strokeWidth="1.6" />
            <line x1="414" y1="390" x2="412" y2="510" strokeWidth="1.4" />
            <line x1="528" y1="468" x2="412" y2="510" strokeWidth="1.8" />
            <line x1="528" y1="468" x2="526" y2="570" strokeWidth="1.8" />
            <line x1="412" y1="510" x2="318" y2="538" strokeWidth="1.3" />
            <polyline points="414,390 326,412 246,326" strokeWidth="1.3" />
            <line x1="258" y1="214" x2="162" y2="256" strokeWidth="1.4" />
          </g>

          {/* Constellation Nodes & Scattered Peripheral Dots */}
          <g fill="url(#netLineGrad)">
            {/* Primary hub nodes */}
            <circle cx="875" cy="68" r="10.5" />
            <circle cx="770" cy="24" r="10" />
            <circle cx="670" cy="112" r="11" />
            <circle cx="792" cy="178" r="11.5" />
            <circle cx="552" cy="62" r="10" />
            <circle cx="540" cy="190" r="12" />
            <circle cx="668" cy="262" r="11" />
            <circle cx="538" cy="338" r="9.5" />

            {/* Secondary & terminal nodes */}
            <circle cx="646" cy="14" r="7.5" />
            <circle cx="465" cy="34" r="6" />
            <circle cx="444" cy="132" r="8.5" />
            <circle cx="428" cy="246" r="7.5" />
            <circle cx="342" cy="278" r="2.8" />
            <circle cx="884" cy="226" r="6.5" />
            <circle cx="862" cy="296" r="6" />
            <circle cx="772" cy="328" r="6.5" />
            <circle cx="656" cy="394" r="7" />
            <circle cx="414" cy="390" r="7" />
            <circle cx="528" cy="468" r="6.5" />
            <circle cx="412" cy="510" r="4.5" />
            <circle cx="318" cy="538" r="3" />
            <circle cx="326" cy="412" r="2.6" />
            <circle cx="246" cy="326" r="2.8" />
            <circle cx="258" cy="214" r="2.8" />
            <circle cx="162" cy="256" r="2.8" />

            {/* Floating ambient dots */}
            <circle cx="842" cy="382" r="3" />
            <circle cx="744" cy="472" r="3" />
            <circle cx="630" cy="508" r="3.2" />
            <circle cx="728" cy="554" r="2.6" />
            <circle cx="212" cy="464" r="2.8" />
            <circle cx="136" cy="368" r="2.5" />
            <circle cx="358" cy="112" r="2.8" />
            <circle cx="364" cy="18" r="3.5" />
            <circle cx="298" cy="64" r="2.4" />
            <circle cx="198" cy="38" r="3.2" />
          </g>
        </svg>
      </div>

      {/* Subtle Left-Side Constellation Pattern (delicate edge accent, balanced area & opacity) */}
      <div
        className="absolute bottom-0 left-0 w-[85%] sm:w-[64%] lg:w-[54%] h-[88%] pointer-events-none"
        style={{
          maskImage:
            'radial-gradient(ellipse 88% 88% at 10% 82%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.62) 48%, rgba(0,0,0,0.18) 72%, rgba(0,0,0,0) 92%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 88% 88% at 10% 82%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.62) 48%, rgba(0,0,0,0.18) 72%, rgba(0,0,0,0) 92%)'
        }}
      >
        <svg
          viewBox="0 0 560 520"
          preserveAspectRatio="xMinYMax slice"
          className="w-full h-full blur-[0.5px] opacity-[0.32]"
        >
          <defs>
            <linearGradient id="leftNetGrad" x1="0%" y1="100%" x2="90%" y2="10%">
              <stop offset="0%" stopColor="#004D4D" stopOpacity="0.92" />
              <stop offset="48%" stopColor="#008080" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#2A9D8F" stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Sparse, delicate geometric edges */}
          <g stroke="url(#leftNetGrad)" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="-10" y1="475" x2="78" y2="420" strokeWidth="2.4" />
            <line x1="78" y1="420" x2="158" y2="478" strokeWidth="2.4" />
            <line x1="78" y1="420" x2="102" y2="322" strokeWidth="2.2" />
            <line x1="102" y1="322" x2="22" y2="342" strokeWidth="2" />
            <line x1="22" y1="342" x2="-12" y2="282" strokeWidth="1.8" />
            <line x1="102" y1="322" x2="198" y2="366" strokeWidth="2" />
            <line x1="198" y1="366" x2="158" y2="478" strokeWidth="1.8" />
            <line x1="198" y1="366" x2="274" y2="424" strokeWidth="1.6" />
            <line x1="158" y1="478" x2="262" y2="514" strokeWidth="1.6" />
            <line x1="102" y1="322" x2="142" y2="228" strokeWidth="1.6" />
            <line x1="142" y1="228" x2="62" y2="184" strokeWidth="1.5" />
            <line x1="142" y1="228" x2="238" y2="264" strokeWidth="1.4" />
            <line x1="22" y1="342" x2="78" y2="420" strokeWidth="2" />
            <polyline points="22,216 62,184 98,118" strokeWidth="1.3" />
            <line x1="274" y1="424" x2="352" y2="388" strokeWidth="1.3" />
            <line x1="284" y1="308" x2="356" y2="276" strokeWidth="1.2" />
          </g>

          {/* Nodes & small scattered dots */}
          <g fill="url(#leftNetGrad)">
            <circle cx="78" cy="420" r="8" />
            <circle cx="102" cy="322" r="7" />
            <circle cx="22" cy="342" r="6" />
            <circle cx="158" cy="478" r="6.5" />
            <circle cx="198" cy="366" r="5.5" />
            <circle cx="142" cy="228" r="4.5" />
            <circle cx="62" cy="184" r="4" />
            <circle cx="274" cy="424" r="3.8" />
            <circle cx="262" cy="514" r="3.4" />
            <circle cx="238" cy="264" r="3" />
            <circle cx="98" cy="118" r="3" />
            <circle cx="22" cy="216" r="2.8" />
            <circle cx="352" cy="388" r="2.6" />
            <circle cx="284" cy="308" r="2.6" />
            <circle cx="356" cy="276" r="2.6" />
            <circle cx="34" cy="492" r="2.8" />
            <circle cx="210" cy="168" r="2.5" />
            <circle cx="316" cy="468" r="2.6" />
            <circle cx="48" cy="94" r="2.4" />
          </g>
        </svg>
      </div>

      {/* Seamless fade at the very bottom into #F5FBFA page background */}
      <div
        className="absolute bottom-0 left-0 right-0 h-20"
        style={{
          background: 'linear-gradient(to bottom, rgba(245, 251, 250, 0) 0%, rgba(245, 251, 250, 0.85) 100%)'
        }}
      />
    </div>
  );
}
