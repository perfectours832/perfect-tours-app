# Client content copy deterrence

Published client views discourage ordinary text/image copying through selection styling and scoped handlers for copy, cut, long-press/context menus, dragging and common copy/save/print shortcuts. Printing the protected client view produces an app-viewing notice instead of the itinerary. Hebrew and English are supported.

This is a usability-level deterrent, not DRM, authentication, encryption or a guarantee against copying. It cannot prevent screenshots, photography, developer tools, browser overrides, network inspection or copying documents opened at external providers. Existing document, directions and contact actions remain usable. Server-side Supabase authorization continues to be the actual access boundary.

Protection applies only while the published client page is visible. Agency administration, private agent previews, password pages and editable feedback/request fields keep their normal selection, copy, cut and paste behavior. Zoom, accessibility shortcuts, normal navigation and form submission are not disabled. No clipboard contents are read or replaced.

Integration: load `client-content-guard.css` and `client-content-guard.js`, then call `ClientContentGuard.setEnabled(page, !options.preview)` from the client renderer. Repeated calls are idempotent; passing `false` removes the handlers and protection marker.
