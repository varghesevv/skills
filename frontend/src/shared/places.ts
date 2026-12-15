import { t } from '../i18n'

/**
 * How many more people a home group can take (docs/verification.md, "Home group leaders",
 * step 6): `null` when it has no limit. A full group (0) cannot be chosen.
 */
export function placesLeft(places: number | null | undefined): string {
  if (places === null || places === undefined) return t('groups.noLimit')
  return places === 1 ? t('groups.placeLeft') : t('groups.placesLeft', { count: places })
}

export function isFull(group: { places_left?: number | null }): boolean {
  return group.places_left === 0
}

/** A group as a choice in a list: its name and the places left; a full group is disabled. */
export function groupOption(group: { id: string; name: string; places_left?: number | null }) {
  return {
    value: group.id,
    label:
      group.places_left === null || group.places_left === undefined
        ? group.name
        : `${group.name} · ${placesLeft(group.places_left)}`,
    disabled: isFull(group),
  }
}
