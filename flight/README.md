# Homes in Georgia Flight

Adapted from the existing Sites project `appgprj_6b2374c081908191aa15ff6219561865`
(version 7, source commit `5f0af3ca11328aa2dcc688adc924237b7562fa4f`).

The original terrain/satellite/3D renderer and local DEM are retained. `bridge.js`
and `FlightMode.tsx` connect it to the host's filtered public CRM items. The iframe
accepts data only from its same-origin parent. No copied feed or fallback listings
are shipped. Parent refresh runs every minute while 3D is open. Each host keeps its
Leaflet instance mounted, preserving 2D functionality and viewport. Language,
currency and selected listing are passed with the filtered rows.

Maps: MapApp, CatalogMap and ListingParts.LocationMap. 2D remains the default.
Flight assets load only after 3D is chosen. Map mode never changes the page URL,
metadata, server content, sitemap or robots configuration. The embedded document
itself is marked noindex. External map credits and library licenses are retained.
