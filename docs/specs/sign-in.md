# Sign-in and people

Who can use Accountable, how they sign in and out, and how they are shown. The menu that holds "Sign out" is described in `docs/specs/look.md`.

## Decisions

- **14. One shared Accountable.** Everyone who signs in sees and can change everything. There are no roles or permissions, and no record belongs to one person.
- **15. People are shown by their email.** Records, timelines and the menu show the whole address, such as jane.smith@acme.com. Accountable knows no names, so it doesn't guess them. The menu's button shows the first letter of the address as a capital: J. Where there isn't room for a long address, it is cut with an ellipsis, and pointing at it shows all of it.
- **20. A person's access is checked without asking Supabase each time.** The backend checks each token itself, against the project's public keys. So someone removed in Supabase, or a token copied before signing out, can keep working until that token runs out, which takes up to an hour.

## People

- People are added and removed, and their passwords set, in Supabase's dashboard. Accountable has no sign-up page. Sign-ups and anonymous sign-ins are turned off in Supabase, and passwords need at least 12 characters there.
- Someone who is removed can't sign in again. The records they added stay, and still show their email.

## Signing in

- Signed out, every page address shows the sign-in screen, including a record's page and an address that matches no page. After signing in, the page that was asked for opens.
- The screen asks for an email and a password. Under the form it says "No account, or forgot your password? Ask the person who runs your Accountable."
- An empty field is pointed out next to it. A wrong email or password says "That email and password don't match. Try again." without saying which one is wrong. After too many tries in a short time, Supabase refuses more, and it says "Too many tries. Wait a few minutes, then try again." If the sign-in service can't be reached, it says "Can't reach the sign-in service. Check your connection and try again."
- People stay signed in on that browser, after a refresh and after closing it, until they sign out.
- A token that has run out, such as after the computer slept, is renewed and the request sent again, without the person noticing. It is never sent again if someone else has signed in meanwhile, and a late refusal of it never signs them out.
- If a session ends some other way, the sign-in screen says "You've been signed out. Sign in again." Signing in goes back to the same page.
- If the app can't be reached when a page opens, the page says "Can't reach the sign-in service. Check your connection and try again." with a "Try again" button. It says the same when the person's token has run out and Supabase can't be reached to renew it, after trying for up to half a minute. They are still signed in: the page they asked for opens after "Try again", or by itself within a minute or two, once Supabase can be reached.

## Signing out

- "Sign out" in the menu signs out of that browser, in all its tabs, and shows the sign-in screen. The other tabs also say "You've been signed out. Sign in again." Other devices stay signed in.
- The records the browser had loaded are forgotten, so the next person to sign in there never sees them. The theme is kept.

## Sample teammates

- With `npm run dev`, and in the end-to-end tests, Supabase isn't used. Three made-up teammates can sign in: maya.collins@accountable.example, tom.becker@accountable.example and aisha.khan@accountable.example.
- The sign-in screen is the same, with "Sample teammates" under the form. Choosing one fills in their email and the password they share, so nobody needs a real password to try or test the app.
- In local mode the backend handles password and refresh requests at `/auth/v1/token` and sign-out at `/auth/v1/logout`. A sample teammate stays signed in when the backend restarts.
- The sample teammates can sign in only when the app was started for development or by the tests, and its database is on this computer. An app started with `npm start` or on Render never accepts them.

## API

- **Every route under `/api` refuses a request without a valid token,** with a 401 and "Sign in to continue." That comes before any check of the request itself, and also for a route that doesn't exist.
- A token is valid when it is signed by this Supabase project, hasn't run out, and belongs to a signed-in person with an email. Tokens from another project, anonymous ones and the publishable key itself are refused.
- If the project's public keys can't be read, so that no token can be checked, the answer is a 503 and "Can't check your sign-in. Try again in a minute."
- The person always comes from the token. A request can't say who it is from (see decision 17 in `docs/specs/records.md`).
- Two public addresses outside `/api` are open to everyone, and hold no records: `/health`, which says that the app is running, and `/config.json`, which tells the browser how to sign in. That is the Supabase URL and the publishable key, which are public by design, or the sample teammates.
- The publishable key can only be used to sign in. It gives no access to the tables (see Database in `docs/specs/platform.md`).

| Endpoint | Purpose |
|---|---|
| `GET /me` | The signed-in person's email. |
