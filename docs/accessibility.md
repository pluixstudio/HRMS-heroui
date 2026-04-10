
docs/accessibility.md
WCAG 2.1 AA compliance checklist — run through this before each module is marked complete.

Checklist — Run After Each Module
□ All interactive elements reachable via Tab key
□ Tab order follows visual reading flow (left-right, top-bottom)
□ All focusable elements have visible focus rings (ring-2 ring-blue-500)
□ All inputs have <label> or aria-label
□ All icon-only buttons have aria-label
□ Decorative icons have aria-hidden='true'
□ Images have meaningful alt text (or alt='' if decorative)
□ Error messages are announced via role='alert'
□ Status changes announced via aria-live='polite'
□ Modals trap focus (Tab cycles within modal only)
□ Escape closes modals and dropdowns
□ Color contrast: 4.5:1 minimum for body text
□ Color contrast: 3:1 minimum for large text and UI components
□ Color is NOT the only differentiator (badge has text + color, not color only)
□ Form errors show icon + text + color (not color only)
□ All animations have @media (prefers-reduced-motion: reduce) override
□ Touch targets minimum 44x44px on mobile
□ No keyboard traps (can Tab out of every component)
□ Skip-to-main-content link at top of page (for screen readers)
□ Page title changes on route change (document.title)
□ Heading hierarchy: h1 → h2 → h3 (no skipping levels)
□ Tables have <th> with scope attribute
□ Data tables have <caption> describing their content

Tailwind Utilities to Always Include
// Focus visible ring (add to all interactive elements):
focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2

// Screen reader only text (use for icon-only buttons):
<span className='sr-only'>Close modal</span>

// Skip link (add to root layout at very top):
<a href='#main-content' className='sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 bg-white px-4 py-2 rounded'>
  Skip to main content
</a>
<main id='main-content'>...</main>

// Reduced motion override in globals.css:
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
 
