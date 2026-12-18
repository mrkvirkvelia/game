# Integration validation (17 December 2026)

- Production build and TypeScript compilation passed.
- Browser: desktop 1440 × 1000 and phone 390 × 844.
- Main map: 519 located public CRM objects; disabling rent reduced the route
  to 207; hiding all produced the empty state.
- Price-filtered rent map: 190 located objects; pause/next advanced to 2/190.
  Switching back to 2D selected the corresponding listing o15904.
- Desktop catalog: 192 results / 190 located objects under price <= $1000;
  searching Sandro Euli reduced both list and Flight route to 2.
- Listing o16206: embedded 3D route contains exactly 1 object.
- No JavaScript errors observed in these checks. Mobile compact map styling
  was tightened after visual inspection to avoid card/control overlap.
- Existing SEO/server routes, metadata, structured data, robots and sitemap
  source files are unchanged. No backend, CRM schema or deployment code changed.

## Shared map filter controls

- Glass filter button opens the existing FilterSheet from main, catalog and listing maps.
- Listing map: rent <= $1000 and two bedrooms yields 57 public listings,
  56 located; 2D DOM markers and Flight route both contain 56 objects.
- Main map at 390 × 844 (a real 390px iframe viewport): price <= $1000 and
  two bedrooms yields 59 listings, 58 located; Flight contains 58 objects.
- Catalog map filter button opens the normal catalog sheet with current price filter.
- Filter dialog z-index checked above map controls and selected listing cards.
- Production build and TypeScript compilation passed after these changes.
