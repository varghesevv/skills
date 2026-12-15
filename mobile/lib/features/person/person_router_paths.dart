/// The home of a person of the church trust model. Until the older accounts go (roadmap S5) the
/// person screens have their own addresses next to the older ones.
const personHome = '/member';
const personVouches = '/member/vouches';
const personNotifications = '/member/notifications';

/// A vouch link opens here. The token is handed over in the route's in-memory `extra`, so it is
/// never part of an address that a router log or observer could record.
const vouchLinkPath = '/vouch';

/// Offer to lead or to host a home group (decision D-57); an applicant may offer a home.
const personVolunteer = '/member/volunteer';
const personMoves = '/member/moves';

/// A provider's own pages (a PROVIDER or above); they keep the older screens and paths of the API.
const personProfile = '/member/profile';
const personSkills = '/member/skills';
const personAvailability = '/member/availability';
const personRatings = '/member/ratings';

/// Finding providers, for a SEARCHER or above.
const personSearch = '/member/search';

/// One provider's page: `/member/providers/<id>`.
const personProviders = '/member/providers';

/// The ratings the person gave (a SEARCHER or above), and their own account page (everyone but
/// the revoked).
const personRatingsGiven = '/member/ratings-given';
const personAccount = '/member/account';

/// Version, update hint, privacy and log out, for everyone but the revoked.
const personSettings = '/member/settings';
