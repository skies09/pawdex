export type WalkDistanceUnit = "km" | "mi";

const KM_PER_MILE = 1.609344;

export function normalizeWalkDistanceUnit(unit: unknown): WalkDistanceUnit {
	return unit === "mi" ? "mi" : "km";
}

export function walkDistanceUnitLabel(unit: WalkDistanceUnit): string {
	return unit === "mi" ? "miles" : "km";
}

/** Convert a user-entered value in `unit` to kilometres for storage. */
export function toKm(value: number, unit: WalkDistanceUnit): number {
	return unit === "km" ? value : value * KM_PER_MILE;
}

/** Convert a stored kilometre value to the user's preferred unit. */
export function fromKm(km: number, unit: WalkDistanceUnit): number {
	return unit === "km" ? km : km / KM_PER_MILE;
}

export function formatWalkDistanceValue(
	km: number,
	unit: WalkDistanceUnit,
	digits = 1,
): string {
	const value = fromKm(km, unit);
	return Number.isInteger(value) ? String(value) : value.toFixed(digits);
}

export function formatWalkDistance(
	km: number,
	unit: WalkDistanceUnit,
	digits = 1,
): string {
	return `${formatWalkDistanceValue(km, unit, digits)} ${walkDistanceUnitLabel(unit)}`;
}
