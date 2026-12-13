import React, { useEffect, useRef, useState } from 'react';
import { DEFAULT_PARTNERS, loadStore, subscribeStore } from '../data/platformStore';
import RevealSection from './RevealSection';

const WAVE_PATH =
  'M 16 180 C 58 164, 90 111, 138 111 C 202 111, 266 261, 330 261 C 395 261, 459 111, 524 111 C 588 111, 652 261, 716 261 C 782 261, 845 175, 908 175';

// 16 equally-spaced tracing dots cycling uniformly through the 4-colour teal palette
const PALETTE_DOTS = [
  '#4A8282',
  '#008083',
  '#79B9B3',
  '#B5DCD6',
  '#4A8282',
  '#008083',
  '#79B9B3',
  '#B5DCD6',
  '#4A8282',
  '#008083',
  '#79B9B3',
  '#B5DCD6',
  '#4A8282',
  '#008083',
  '#79B9B3',
  '#B5DCD6'
];

const LOOP_SECONDS = 14;
const HEADING_DOT_COLORS = ['#60717D', '#28888B', '#79B9B3', '#C3E0D9'];

const COMPANY_NODES = DEFAULT_PARTNERS;

function CompanyLogoGraphic({ company }) {
  if (company.logoType === 'image') {
    return (
      <img
        src={company.logoSrc}
        alt={company.name}
        className="w-full h-full object-contain pointer-events-none select-none"
      />
    );
  }

  return (
    <div className="flex flex-col items-center justify-center w-full h-full pointer-events-none select-none">
      <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#E0F7F4] border border-[#B4EBE4] flex items-center justify-center mb-1">
        <div className="relative w-3.5 h-3.5 sm:w-4 sm:h-4">
          <span className="absolute left-1/2 top-0 -translate-x-1/2 w-1 h-full rounded-sm bg-[#008083]" />
          <span className="absolute top-1/2 left-0 -translate-y-1/2 w-full h-1 rounded-sm bg-[#008083]" />
        </div>
      </div>
      <span className="text-[10px] sm:text-[11px] font-extrabold text-[#1F4A47] tracking-tight leading-none">
        {company.name || 'Medusind'}
      </span>
    </div>
  );
}

export default function IndustryConnectionsSection({ onExploreMore }) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [partners, setPartners] = useState(() => loadStore().partners || COMPANY_NODES);
  const wavePathRef = useRef(null);
  const dotRefs = useRef([]);

  useEffect(() => {
    return subscribeStore((next) => {
      if (next.partners) setPartners(next.partners);
    });
  }, []);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Continuous 60fps requestAnimationFrame loop tracing equally spaced dots along the curve
  useEffect(() => {
    const path = wavePathRef.current;
    if (!path) return;

    const totalLength = path.getTotalLength();
    if (!totalLength) return;

    if (reducedMotion) {
      dotRefs.current.forEach((node, idx) => {
        if (!node) return;
        const dist = ((idx + 0.5) / PALETTE_DOTS.length) * totalLength;
        const pt = path.getPointAtLength(dist);
        node.setAttribute('transform', `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`);
        node.setAttribute('opacity', '0.82');
      });
      return;
    }

    let rafId = 0;
    let startTime = null;
    const speed = totalLength / (LOOP_SECONDS * 1000);

    const tick = (now) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;

      dotRefs.current.forEach((node, idx) => {
        if (!node) return;
        const spacingOffset = (idx / PALETTE_DOTS.length) * totalLength;
        const dist = (elapsed * speed + spacingOffset) % totalLength;
        const pt = path.getPointAtLength(dist);

        const ratio = dist / totalLength;
        let opacity = 0.85;
        if (ratio < 0.04) opacity = (ratio / 0.04) * 0.85;
        else if (ratio > 0.94) opacity = ((1 - ratio) / 0.06) * 0.85;

        node.setAttribute('transform', `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`);
        node.setAttribute('opacity', opacity.toFixed(3));
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  return (
    <section
      id="industry-connections"
      className="relative isolate bg-[#F0F8F5] border-t border-[#D3E7E3]/70 pt-10 sm:pt-14 pb-10 sm:pb-12"
    >
      <div className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-10 sm:opacity-[0.13] mix-blend-multiply [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)]">
        <img
          src="/images/industry-connections-background.webp"
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full scale-[1.04] object-cover object-[70%_center]"
        />
      </div>
      <div className="relative max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">
        <RevealSection>
          <div className="mb-11 sm:mb-8 md:mb-5 flex items-center justify-between">
            <h2 className="flex items-center gap-3 sm:gap-5 text-lg sm:text-xl lg:text-2xl font-extrabold text-[#17344b] tracking-tight">
              <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-1.5 sm:gap-2">
                {HEADING_DOT_COLORS.map((color, index) => (
                  <span
                    key={color}
                    className="industry-heading-dot size-2.5 sm:size-3 rounded-full"
                    style={{ backgroundColor: color, animationDelay: `${index * 180}ms` }}
                  />
                ))}
              </span>
              Our Industry Connections
            </h2>
            <span className="hidden sm:inline-block text-xs font-medium text-[#486865]">
              Hover over a company card to read more
            </span>
          </div>

          <div className="relative w-full">
            <svg
              viewBox="0 0 1024 395"
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Our Industry Connections: IKS Health, Data Marshall, Medusind, Transcom, and More connections"
            >
              {/* Main clean soft sage-mint wave path */}
              <path
                ref={wavePathRef}
                id="industry-wave-path"
                d={WAVE_PATH}
                fill="none"
                stroke="#BFD9D4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Dashed continuation tail extending right */}
              <path
                d="M 944 185 C 972 199, 992 220, 1014 234"
                fill="none"
                stroke="#9EC7C0"
                strokeWidth="2"
                strokeDasharray="6 8"
                strokeLinecap="round"
                className="animate-industry-tail"
              />

              {/* Equally spaced colour-palette dots continuously tracing the wave */}
              {PALETTE_DOTS.map((color, idx) => (
                <g
                  key={idx}
                  ref={(el) => {
                    dotRefs.current[idx] = el;
                  }}
                  opacity="0"
                >
                  <circle cx="0" cy="0" r="4.5" fill={color} />
                </g>
              ))}

              {/* Static wave node anchor circles */}
              <circle cx="138" cy="111" r="8.5" fill="#4A8282" />
              <circle cx="330" cy="261" r="8.5" fill="#008083" />
              <circle cx="524" cy="111" r="8.5" fill="#79B9B3" />
              <circle cx="716" cy="261" r="8.5" fill="#4A8282" />

              {/* Node 5: + More connections */}
              <g
                role="button"
                tabIndex={0}
                onClick={onExploreMore}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onExploreMore?.();
                  }
                }}
                className="cursor-pointer group focus:outline-none"
                aria-label="Explore more industry connections"
              >
                <circle
                  cx="908"
                  cy="175"
                  r="42"
                  fill="#EAF4F0"
                  stroke="#DCEBE7"
                  strokeWidth="2"
                  className="transition-transform duration-200 origin-[908px_175px] group-hover:scale-105"
                />
                <circle
                  cx="908"
                  cy="175"
                  r="21"
                  fill="#F0F8F5"
                  stroke="#008083"
                  strokeWidth="2.2"
                />
                <line
                  x1="908"
                  y1="165"
                  x2="908"
                  y2="185"
                  stroke="#008083"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <line
                  x1="898"
                  y1="175"
                  x2="918"
                  y2="175"
                  stroke="#008083"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <text
                  x="908"
                  y="238"
                  textAnchor="middle"
                  fill="#008083"
                  fontSize="21"
                  fontWeight="500"
                >
                  <tspan x="908" dy="0">
                    More
                  </tspan>
                  <tspan x="908" dy="24">
                    connections
                  </tspan>
                </text>
              </g>

              {/* Bottom hairline */}
              <line
                x1="16"
                y1="386"
                x2="1008"
                y2="386"
                stroke="#D4E7E3"
                strokeWidth="1.5"
              />
            </svg>

            {/* Interactive Company Logo Cards (stretch ONLY horizontally on hover; logo stays fixed on the left) */}
            {partners.map((company) => {
              const isExpanded = hoveredId === company.id;
              return (
                <div
                  key={company.id}
                  style={company.anchorStyle}
                  onMouseEnter={() => setHoveredId(company.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(company.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={() => setHoveredId(isExpanded ? null : company.id)}
                  tabIndex={0}
                  role="button"
                  aria-expanded={isExpanded}
                  aria-label={`${company.name} — ${company.sector}`}
                  className={`absolute cursor-pointer rounded-[14px] bg-white overflow-hidden h-[64px] sm:h-[78px] lg:h-[90px] p-1.5 sm:p-2 flex items-center transition-[width,border-color,box-shadow] duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008080] ${
                    isExpanded
                      ? `z-40 w-[290px] sm:w-[355px] lg:w-[430px] gap-2.5 sm:gap-3.5 border-2 border-[#008080] shadow-elevated ${
                          company.id === 'transcom'
                            ? 'max-xl:!left-auto max-xl:right-2'
                            : company.id === 'medusind' || company.id === 'medicine'
                            ? 'max-sm:!left-auto max-sm:right-2'
                            : ''
                        }`
                      : 'z-20 w-[64px] sm:w-[78px] lg:w-[90px] gap-0 border border-[#D1EAE6] hover:border-[#008080]/70 shadow-subtle'
                  }`}
                >
                  {/* Company Logo Tile (Locked square on the left side) */}
                  <div
                    className={`shrink-0 h-full aspect-square flex items-center justify-center transition-colors duration-300 ${
                      isExpanded
                        ? 'rounded-lg bg-[#F5FBFA] border border-[#D1EAE6] p-1.5'
                        : 'p-0.5'
                    }`}
                  >
                    <CompanyLogoGraphic company={company} />
                  </div>

                  {/* Company Details (Revealed horizontally to the right of the logo) */}
                  {isExpanded && (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onExploreMore?.();
                      }}
                      className="flex-1 min-w-0 pr-1.5 text-left animate-fadeIn flex flex-col justify-center"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs sm:text-sm font-extrabold text-[#102E2C] truncate">
                          {company.name}
                        </h3>
                        <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#E0F7F4] text-[#004D4D] text-[9.5px] font-bold shrink-0">
                          {company.sector}
                        </span>
                      </div>
                      <p className="text-[10px] sm:text-[11.5px] text-[#486865] leading-snug line-clamp-2 mt-0.5 sm:mt-1">
                        {company.description}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
