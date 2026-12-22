# Privacy notes for clubs

This page explains what CrewDash does with rowers' information, so a club volunteer or a parent can decide whether it fits their club. Most rowers are minors, so it matters.

It describes what the code does, checked against the code in December 2026. It isn't a privacy policy and it isn't legal advice. Each club runs its own copy of CrewDash and is responsible for how it uses it. If your club needs a formal policy or has legal questions, ask someone qualified.

## The short version

Each club runs its own copy, on its own Netlify account. Nobody else, including the people who wrote CrewDash, can see your club's data.

Every page sits behind a login. Search engines are asked not to list any page.

CrewDash works from results CrewTimer already publishes, plus what your coaches and admins type in: a roster of names and squads, lineups, notes and announcements. It never asks for birthdates, photos, erg scores, addresses, emails or phone numbers. It has no chat and no personal accounts.

Some things can't yet be deleted from inside CrewDash. They are listed under [Gaps we know about](#gaps-we-know-about).

## Who can get in

There are three shared passwords, set by whoever runs the club's copy:

- **Club password:** for families. Opens every page except the coach and admin pages.
- **Coach password:** optional. Adds the coach pages for the roster, lineups, notes, announcements and club events.
- **Admin password:** for the one or two people who add regattas and change settings.

These are shared passwords, not personal accounts. CrewDash doesn't know who anyone is, only which password they used. Announcements show as from "coach" or "admin", never a person.

Any logged-in family member can make an **invite link** from **Invite a parent**. Anyone who opens it is logged in as a family member, with no password. Invite links work for 14 days and can be passed on, so treat them like the password. They can't be cancelled one at a time (see [Changing who has access](#changing-who-has-access)).

A login lasts 30 days on that phone or browser.

After 10 wrong passwords from one internet address in 15 minutes, that address has to wait. To count the attempts, CrewDash stores a scrambled (salted hash) form of the address, never the address itself. A successful login clears the count. If that count can't be read, logins are let through rather than locking the club out.

Every page tells search engines not to list it. Pages behind the login also tell browsers and other caches not to keep a copy. No other website can show CrewDash pages inside its own.

## What CrewDash stores

Everything is kept in Netlify Blobs, the storage that comes with the club's own Netlify site. Test copies (deploy previews and branch deploys) get their own empty storage, so testing can't touch the real data.

- **Regatta results.** Copied from CrewTimer's public results for each regatta an admin adds. CrewTimer publishes every crew in an event, so the stored copy includes other clubs' crew names, each boat's stroke name as CrewTimer lists it, and the crew's average age where the regatta uses age handicaps. CrewDash shows stroke names only for your own club's boats. In the full field it shows other clubs' crew names and times, never their rowers' names.
- **The roster.** Each rower's name, a squad label such as "Boys Novice", whether they row or cox, and which seasons they're on. Each rower also gets an id made from their name when first added. The id appears in the address of their rower page and doesn't change if the name is edited later.
- **Lineups.** Who sat in which seat of each boat at each regatta, as entered by a coach, and whether they were a sub.
- **Coach notes.** Free text on a regatta or an event. The whole club can read them.
- **Announcements.** Free text from a coach or admin, shown as a banner until it expires (4 hours to 3 days). Expired ones are cleared the next time someone posts.
- **The alert log.** A copy of each notification sent, kept for 14 days and at most 300 entries.
- **Club events and campaigns.** Dates, titles and links to sign-up or donation pages. CrewDash stores no names for these. Sign-ups and payments happen on the sites they link to.
- **Club settings, venues, blades and weather.** Club details, places with course notes, blade designs and cached weather. None of these are about individual rowers.
- **Alert subscriptions.** For each phone that turns on alerts: the address its phone maker's push service gives it, the keys needed to send to it, which events it follows, which kinds of club news it wants, and when it signed up. No name and no phone number.
- **Failed login counts.** As described above, keyed by a scrambled address.

On the coach page there's a spreadsheet download of the club's results for a season. It includes stroke names, so only coaches and admins can get it.

## What stays on each phone

Following a rower (the star on the **Following** page) and starring an event on the race-day card are saved in that phone's browser only. They aren't sent to the server. Clearing the browser's data removes them.

## What goes to other services

- **CrewTimer.** CrewDash downloads results from CrewTimer's public results feed. It sends nothing about your club or rowers to CrewTimer.
- **Open-Meteo.** For weather, the server sends a venue's map position and the racing dates. Nothing about rowers.
- **Push services.** Notifications travel through the push service of the phone's maker (Apple, Google, Mozilla and others), like any web notification. CrewDash only sends to known push services.
- **GoatCounter.** Visit counts are off unless an admin turns them on. When on, the browser sends GoatCounter the page's path (never the part after `?`, which holds rower ids and invite codes), the screen width, and the name of certain taps, such as a club link or a kind of alert. It never sends page titles, because a rower's page is titled with their name. Like any website, GoatCounter sees the visitor's internet address when the browser contacts it. Its own privacy policy covers what it does with that.
- **Netlify.** The club's site runs on Netlify, which handles every request and keeps its own logs, as any web host does.

## What CrewDash never collects

- Birthdates or ages (beyond the crew average some regattas publish).
- Photos.
- Erg scores or other training data.
- Contact details for rowers or families.
- Messages between adults and rowers. There's no chat of any kind, which also keeps clubs clear of SafeSport's rules on electronic messages with minors.

## Notifications and shared images

Notifications show on lock screens, so they never name a rower. A result alert names the event, the bow number, the place and the time.

Announcements are the exception to watch. They're free text and can go to every phone as a notification. Coaches should leave rowers' names out of them.

The weekend recap and season Wrapped pages can save an image to post on social media. These images show events and places, never names.

## Removing a rower

A coach can take a rower off a season on the **Roster** page. That stops them showing for that season. It doesn't erase them:

- Their name, squad and id stay on the roster with no seasons.
- Their seats in past lineups stay, so their rower page and past races still show to logged-in families.
- If they were stroke, CrewTimer's results still list their name, and so does CrewDash's stored copy.

To take a name off the pages, a coach can clear that rower's seat in each past lineup. To remove the roster entry itself there's no button yet. A developer can delete or edit it directly with Netlify's tools for Blobs. Names in CrewTimer's results are the regatta's to change, not the club's.

## Changing who has access

- **New club password.** Change `CLUB_PASSWORD` in Netlify and redeploy. New logins need the new password. Phones already logged in stay logged in until their 30 days run out, and invite links keep working.
- **Lock everyone out.** Change `SESSION_SECRET` in Netlify and redeploy. Every phone is logged out and every invite link stops working, including the admin's. Then share the new password or new invite links. This is the only way to cancel an invite link early.
- **A coach or admin leaves.** Change that password, then change `SESSION_SECRET` so their logged-in phone loses access too.

## Gaps we know about

These are honest limits of the current code, not promises of future work:

- There's no time limit on stored data. Results, the roster, lineups and notes stay until someone removes them.
- A rower can't be fully deleted from inside CrewDash, and neither can a regatta.
- Invite links can't be cancelled one at a time.
- Failed login counts aren't cleaned up after the 15 minutes pass. They stop counting, but the scrambled entry stays stored.
- Shared passwords mean there's no record of which coach or admin made a change.

## What your club should check

CrewDash can't decide these for you. Each club should look at:

- **Your own policy.** Whether your club has rules on publishing athlete information, and whether CrewDash fits them.
- **Who should have the password.** Families and coaches only, and whether invite links should be shared in group chats.
- **School rules.** If a school or district runs the team, its rules on student data may apply. FERPA, the US law on student records, may be one of them.
- **Younger rowers.** COPPA, the US law on children's information online, covers children under 13. Ask whether it applies if you have middle-school or learn-to-row programs.
- **Outside the US.** Clubs elsewhere should check their own laws, such as GDPR in the UK and EU.
- **How long to keep things.** Decide when to clear old rosters and lineups, since CrewDash won't do it for you.
- **Who runs the Netlify account.** Whoever controls it can see and change all of the club's data.

## Reporting a problem

If you find a way someone could see rowers' information they shouldn't, please report it privately, as [SECURITY.md](../SECURITY.md) explains.
