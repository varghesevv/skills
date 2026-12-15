import '../../../core/pin.dart';
import 'label.dart';

/// The signed-in freelancer's own profile (`GET /freelancers/me`).
class FreelancerProfile {
  const FreelancerProfile({
    required this.id,
    required this.fullName,
    required this.email,
    required this.mobileNumber,
    required this.whatsappAvailability,
    required this.nationality,
    required this.primaryLanguage,
    required this.ratePerHour,
    required this.rateCurrency,
    required this.isRateNegotiable,
    required this.labels,
    this.pin,
    this.travelRadiusKm,
    this.businessAddress,
    this.aboutMe,
  });

  factory FreelancerProfile.fromJson(Map<String, Object?> json) =>
      FreelancerProfile(
        id: json['id'] as String,
        fullName: json['full_name'] as String?,
        email: json['email'] as String,
        mobileNumber: json['mobile_number'] as String,
        whatsappAvailability: json['whatsapp_availability'] as bool,
        nationality: json['nationality'] as String?,
        primaryLanguage: json['primary_language'] as String?,
        ratePerHour: _rate(json['rate_per_hour']),
        rateCurrency: json['rate_currency'] as String?,
        isRateNegotiable: json['is_rate_negotiable'] as bool,
        labels: [
          for (final item in (json['labels'] as List? ?? const []))
            ProfileLabel.fromJson(Map<String, Object?>.from(item as Map)),
        ],
        pin: Pin.fromJson(json['pin']),
        travelRadiusKm: json['travel_radius_km'] as int?,
        businessAddress: json['business_address'] as String?,
        aboutMe: json['about_me'] as String?,
      );

  final String id;
  final String? fullName;
  final String email;
  final String mobileNumber;
  final bool whatsappAvailability;
  final String? nationality;
  final String? primaryLanguage;
  final double? ratePerHour;
  final String? rateCurrency;
  final bool isRateNegotiable;
  final List<ProfileLabel> labels;

  /// Where she is based (D-60): seen by her and the church admin only.
  final Pin? pin;
  final int? travelRadiusKm;

  /// Her business address and her own words about herself, which searchers see (D-61, D-62).
  final String? businessAddress;
  final String? aboutMe;
}

/// The API sends the rate as a JSON number; a numeric string is accepted too, so a change of the
/// server's number format cannot break every profile. Anything else is a bad response.
double? _rate(Object? value) => switch (value) {
  null => null,
  num() => value.toDouble(),
  String() => double.parse(value),
  _ => throw const FormatException('rate_per_hour'),
};

/// What the profile form sends (`PUT /freelancers/me`). Empty optional text and an empty rate
/// are sent as `null`, so the API stores nothing. The pin, radius, address and About me are sent
/// only when [place] or [aboutMe] are given: a field left out is kept as it is.
class FreelancerProfileUpdate {
  const FreelancerProfileUpdate({
    required this.fullName,
    required this.mobileNumber,
    required this.whatsappAvailability,
    required this.nationality,
    required this.primaryLanguage,
    required this.ratePerHour,
    required this.rateCurrency,
    required this.isRateNegotiable,
    this.place,
    this.aboutMe,
  });

  final String fullName;
  final String mobileNumber; // already normalised
  final bool whatsappAvailability;
  final String? nationality;
  final String? primaryLanguage;
  final double? ratePerHour;
  final String? rateCurrency;
  final bool isRateNegotiable;
  final ProfilePlace? place;

  /// Sent only when given; an empty text removes it.
  final String? aboutMe;

  Map<String, Object?> toJson() => {
    'full_name': fullName,
    'mobile_number': mobileNumber,
    'whatsapp_availability': whatsappAvailability,
    'nationality': nationality,
    'primary_language': primaryLanguage,
    'rate_per_hour': ratePerHour,
    'rate_currency': rateCurrency,
    'is_rate_negotiable': isRateNegotiable,
    if (place != null) ...{
      'pin': place!.pin?.toJson(),
      'travel_radius_km': place!.travelRadiusKm,
      'business_address': place!.businessAddress,
    },
    if (aboutMe != null)
      'about_me': aboutMe!.trim().isEmpty ? null : aboutMe!.trim(),
  };
}

/// Where a provider works from, saved with her details.
class ProfilePlace {
  const ProfilePlace({
    required this.pin,
    required this.travelRadiusKm,
    required this.businessAddress,
  });

  final Pin? pin;
  final int? travelRadiusKm;
  final String? businessAddress;
}
