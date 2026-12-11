# UMRAM room reservations: review and cancel pages

Static pages for the room reservation system of UMRAM's Seminar Room (SC-106) and Meeting Room (SC-105), served by GitHub Pages at https://umram-reservations.github.io/.

- `review.html#r=<ref>&t=<token>`: assistants approve, decline or cancel a request (link in the "New request" email).
- `cancel.html#code=<code>`: requesters cancel their own booking (link in their emails).
- `index.html`: booking and availability links for both rooms.

The reservation system itself is a Google Apps Script web app owned by reservation@umram.bilkent.edu.tr (register sheet, room calendars, request form). These pages hold no data and no secrets: they read the reference, token or code from the part of the address after `#`, which browsers never send to GitHub, and post it to the web app's `/exec` URL (set in `app.js`), which checks it on every request.

They exist because Google refuses to open Apps Script web app pages in a browser signed in to several Google accounts ("Sorry, unable to open the file at this time"); these pages call the web app without Google cookies, so that never happens.

The emails link here when Settings > "Pages URL" in the register sheet is `https://umram-reservations.github.io`. Clear that setting to go back to the web app pages.
