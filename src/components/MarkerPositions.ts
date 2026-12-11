import { ListAttributeValue, ObjectItem } from "mendix";

type CoordinateValue = Big.Big | string | undefined;

function parseCoordinate(value: CoordinateValue, limit: number): number | undefined {
    if (value === undefined || value === null || (typeof value === "string" && !value.trim())) {
        return undefined;
    }
    const coordinate = Number(value);
    return Number.isFinite(coordinate) && Math.abs(coordinate) <= limit ? coordinate : undefined;
}

export function getValidMarkerPositions(
    items: ObjectItem[],
    latAttr?: ListAttributeValue<Big.Big | string>,
    lngAttr?: ListAttributeValue<Big.Big | string>
): {
    markers: Array<{ object: ObjectItem; lat: number; lng: number }>;
    invalidLatitudeCount: number;
    invalidLongitudeCount: number;
    invalidMarkerCount: number;
} {
    const markers: Array<{ object: ObjectItem; lat: number; lng: number }> = [];
    let invalidLatitudeCount = 0;
    let invalidLongitudeCount = 0;
    let invalidMarkerCount = 0;

    items.forEach(object => {
        const lat = parseCoordinate(latAttr?.get(object).value, 90);
        const lng = parseCoordinate(lngAttr?.get(object).value, 180);
        invalidLatitudeCount += Number(lat === undefined);
        invalidLongitudeCount += Number(lng === undefined);
        if (lat === undefined || lng === undefined) {
            invalidMarkerCount++;
        } else {
            markers.push({ object, lat, lng });
        }
    });

    return { markers, invalidLatitudeCount, invalidLongitudeCount, invalidMarkerCount };
}
