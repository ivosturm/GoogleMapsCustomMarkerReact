const test = require("node:test");
const assert = require("node:assert/strict");
require("ts-node").register({ transpileOnly: true, compilerOptions: { module: "commonjs", moduleResolution: "node" } });
const { Big } = require("big.js");
const { getValidMarkerPositions } = require("../src/components/MarkerPositions");

const attribute = key => ({ get: object => ({ value: object[key] }) });
const latAttr = attribute("lat");
const lngAttr = attribute("lng");

test("skips invalid coordinates without hiding subsequent valid markers", () => {
    const items = [
        { id: "before", lat: new Big(52), lng: new Big(5) },
        { id: "bad-lat", lat: "invalid", lng: "5" },
        { id: "bad-lng", lat: "52", lng: undefined },
        { id: "both", lat: "", lng: " " },
        { id: "after", lat: "0", lng: "0" }
    ];
    const result = getValidMarkerPositions(items, latAttr, lngAttr);
    assert.deepEqual(result.markers.map(marker => [marker.object.id, marker.lat, marker.lng]), [
        ["before", 52, 5],
        ["after", 0, 0]
    ]);
    assert.equal(result.invalidLatitudeCount, 2);
    assert.equal(result.invalidLongitudeCount, 2);
    assert.equal(result.invalidMarkerCount, 3);
});

test("accepts boundary coordinates and rejects non-finite and out-of-range values", () => {
    const items = [
        { id: "min", lat: "-90", lng: "-180" },
        { id: "max", lat: "90", lng: "180" },
        { id: "outside", lat: "90.01", lng: "-180.01" },
        { id: "infinite", lat: "Infinity", lng: "NaN" },
        { id: "empty", lat: null, lng: "" }
    ];
    const result = getValidMarkerPositions(items, latAttr, lngAttr);
    assert.deepEqual(result.markers.map(marker => marker.object.id), ["min", "max"]);
    assert.equal(result.invalidLatitudeCount, 3);
    assert.equal(result.invalidLongitudeCount, 3);
    assert.equal(result.invalidMarkerCount, 3);
});
