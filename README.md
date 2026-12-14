# StreamBid

StreamBid is a marketplace where streamers and advertisers arrange advertising placements on live streams. Streamers list what they offer, and advertisers choose a channel, propose an ad position and negotiate the terms directly with its owner.

The main idea is to agree on a specific part of the stream layout for a specific time. An advertiser draws a rectangle, attaches a creative and sends an offer. The streamer can accept it, decline it or suggest different terms.

## How it works

1. A streamer creates a profile, connects a Twitch channel and adds advertising placements with prices and available hours.
2. An advertiser finds the channel in the public catalog and chooses a placement.
3. The advertiser uploads a creative, draws its position on the layout and proposes a price, duration and start time.
4. Both sides review the offer. Changes create a new revision, keeping the previous terms in the history.
5. Accepting the latest offer creates a booking for the agreed time and area. Conflicting bookings are rejected.
6. Either party can cancel before the booking starts, with a mandatory reason recorded in its history.

Streamers can restrict advertising to a particular zone. If no zone is set, the advertiser can propose any area on the layout. The streamer still decides whether to accept the offer.

## For streamers

- Edit a public profile with a display name, description and square profile photo with cropping.
- Connect a Twitch channel through OAuth.
- List advertising placements, available hours, categories, prices and durations.
- Set an optional allowed area for advertisements.
- Receive offers, review creatives and negotiate placement terms.
- Browse published campaigns, apply with a connected channel and respond to invitations.
- View bookings, offer revisions and request history.

## For advertisers

- Browse streamers and published campaigns without signing in.
- View channel profiles, available placements and audience statistics where available.
- Upload ad creatives and preview them before sending an offer.
- Draw an ad area and check existing reservations for the proposed interval.
- Send offers and respond to counteroffers.
- Publish campaigns, invite streamers and manage incoming applications.
- Track agreed bookings and cancel upcoming ones with a reason.

## Offers, campaigns and bookings

Offers contain the creative, price, currency, category, duration, start time and ad rectangle. Each negotiated revision preserves its own terms. Only the recipient of the current proposal can accept it.

Campaigns are a way to find partners. An advertiser publishes a campaign, then invites streamers or receives applications. Accepting an application or invitation agrees participation; it does not reserve advertising space. The actual area, time and commercial terms are agreed through an offer.

Bookings are created when a scheduled offer is accepted. Availability checks cover both placement capacity and overlapping areas across the same channel, including areas associated with different placements. Two rectangles can share an edge, and one booking can start when another ends.

The agreed booking terms remain attached to the accepted revision. Cancellation releases the reservation while preserving the original agreement and the cancellation reason.

## Integrations and storage

Twitch accounts are connected through OAuth, so streamers authorize StreamBid on Twitch rather than entering their Twitch password into the application. Twitch is the current channel integration; YouTube and Kick support are planned for later.

Channel statistics include current viewer information and estimates based on collected audience samples. The estimated 30-day average is not an official historical average supplied by Twitch.

Ad creatives use S3-compatible storage. Private creative previews are available to the relevant parties, and abandoned uploads have a retryable cleanup process.

Ad display is currently handled by the streamer. Automatic delivery and OBS integration are outside the current booking workflow.

## Tech stack

- React, TypeScript, Vite, and Tailwind CSS for the frontend
- Java 21, Spring Boot, and Spring Security for the backend
- PostgreSQL, jOOQ, and Flyway for data storage and migrations
- Twitch OAuth for connecting channels and S3-compatible storage for ad creatives
- Docker Compose for running PostgreSQL and the backend locally
- JUnit and Testcontainers for backend tests; Vitest and Testing Library for frontend tests

## Project structure

```text
backend/       Spring Boot API, database migrations and backend tests
frontend/      React application and frontend tests
docs/          Backend roadmap and project notes
compose.yml    Local PostgreSQL and optional backend container
```

The frontend talks to the backend through `/api`. During development, Vite proxies these requests to the local backend on port `8080`.

## Checks

Frontend tests and production build:

```sh
cd frontend
npm ci
npm test
npm run build
```

Backend tests require Java 21 and Docker for Testcontainers. From the `backend` directory, run `./mvnw test`, or `mvnw.cmd test` on Windows.

The tests cover access boundaries, offer revisions, concurrent decisions, booking conflicts, cancellations and frontend interactions. Passing tests does not replace checking the complete flow with real accounts and external services before deployment.

## Status

StreamBid is still in development.
