/// <reference path="../pb_data/types.d.ts" />
// Keep PocketBase (API, admin UI and uploaded files) out of search engines.
// The header works on files too, where a <meta> tag can't.
routerUse((next) => {
  return (c) => {
    c.response().header().set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return next(c);
  };
});
