import type { Offer } from '../OffersPage'

export const offerFixture: Offer = {
  id: 'offer-one', placementId: 'placement-one', channelId: 'channel-one', channelName: 'Demo channel',
  placementTitle: 'Lower banner', version: 3, revision: 2, status: 'PENDING', recipient: true,
  advertiser: false, bookingId: null, campaignId: null,
  terms: { creativeId: 'creative-one', mode: 'SCHEDULED', price: 125.5, currency: 'USD',
    startsAt: '2027-01-15T12:00:00.123456Z', durationSeconds: 60, advertisingCategory: 'gaming',
    rectangle: { x: 1000, y: 1000, width: 2000, height: 1000 } },
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}
