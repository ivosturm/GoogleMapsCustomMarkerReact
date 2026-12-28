const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const React = require("react");
const { act, create } = require("react-test-renderer");

require("ts-node").register({ transpileOnly: true, compilerOptions: { module: "commonjs", moduleResolution: "node" } });

const MapMock = () => null;
const DrawingControlsMock = () => null;
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === "mendix") return { ValueStatus: { Available: "available" } };
    if (request === "@vis.gl/react-google-maps") return { APIProvider: ({ children }) => children };
    if (request === "./TerraDrawLayer") return { __esModule: true, default: ({ children }) => children(null) };
    if (request === "./Map") return { __esModule: true, default: MapMock };
    if (request === "./DrawingControls") return { __esModule: true, default: DrawingControlsMock };
    return originalLoad.call(this, request, parent, isMain);
};
const { GoogleMapsContainer } = require("../src/components/GoogleMapsContainer");
Module._load = originalLoad;

const attribute = key => ({ get: object => ({ value: object[key] }) });
const props = items => ({
    markerObjects: { status: "available", items },
    latAttr: attribute("lat"),
    lngAttr: attribute("lng"),
    latAttrUpdate: { status: "available", readOnly: false },
    markerImages: [],
    mapHeight: 600,
    mapWidth: 800,
    defaultLat: "0",
    defaultLng: "0",
    showLines: true,
    lineType: "Normal",
    lineOpacity: "1"
});

test("warns about invalid coordinates and passes only valid markers and line positions to the map", () => {
    const warnings = [];
    const originalWarn = console.warn;
    console.warn = message => warnings.push(message);
    try {
        let renderer;
        const items = [
            { id: "invalid", lat: "no", lng: "" },
            { id: "valid", lat: "0", lng: "5" }
        ];
        act(() => { renderer = create(React.createElement(GoogleMapsContainer, props(items))); });
        const map = renderer.root.findByType(MapMock);
        assert.deepEqual(map.props.locations.map(location => location.guid), ["valid"]);
        assert.deepEqual(map.props._lineCoordinateList, [{ lat: 0, lng: 5 }]);
        assert.match(warnings[0], /1 marker\(s\) cannot be displayed because 1 latitude value\(s\) and 1 longitude value\(s\) are invalid/);
        assert.equal(renderer.root.findByType(DrawingControlsMock).props.editable, false);

        act(() => { renderer.update(React.createElement(GoogleMapsContainer, props([{ id: "valid", lat: "", lng: "" }]))); });
        assert.equal(warnings.length, 1);
        assert.deepEqual(renderer.root.findByType(MapMock).props.locations, []);
        assert.equal(renderer.root.findByType(MapMock).props.singleItemMissingPosition, true);
        assert.equal(renderer.root.findByType(DrawingControlsMock).props.editable, true);

        act(() => { renderer.update(React.createElement(GoogleMapsContainer, props([{ id: "valid", lat: "52", lng: "5" }]))); });
        assert.equal(renderer.root.findByType(MapMock).props.locations.length, 1);
        assert.equal(renderer.root.findByType(DrawingControlsMock).props.editable, false);
        assert.equal(warnings.length, 1);
        act(() => { renderer.update(React.createElement(GoogleMapsContainer, props(items))); });
        assert.equal(warnings.length, 2);
        act(() => { renderer.update(React.createElement(GoogleMapsContainer, props([{ id: "invalid", lat: "", lng: "5" }]))); });
        assert.match(warnings[2], /1 marker\(s\).*1 latitude value\(s\) and 0 longitude value\(s\)/);
        act(() => { renderer.update(React.createElement(GoogleMapsContainer, props([{ id: "invalid", lat: "52", lng: "" }]))); });
        assert.match(warnings[3], /1 marker\(s\).*0 latitude value\(s\) and 1 longitude value\(s\)/);
        act(() => { renderer.unmount(); });
    } finally {
        console.warn = originalWarn;
    }
});

test("passes each marker's opacity to the map and defaults missing or invalid values", () => {
    const warnings = [];
    const originalWarn = console.warn;
    console.warn = message => warnings.push(message);
    try {
        const items = [
            { id: "half", lat: "1", lng: "2", opacity: "0.5" },
            { id: "zero", lat: "1", lng: "2", opacity: "0" },
            { id: "empty", lat: "1", lng: "2" },
            { id: "invalid", lat: "1", lng: "2", opacity: "1.5" }
        ];
        let renderer;
        const markerProps = { ...props(items), opacityAttr: attribute("opacity") };
        act(() => { renderer = create(React.createElement(GoogleMapsContainer, markerProps)); });
        assert.deepEqual(renderer.root.findByType(MapMock).props.locations.map(location => location.opacity), [0.5, 0, 1, 1]);
        assert.match(warnings[0], /Marker invalid has an invalid opacity/);

        act(() => { renderer.update(React.createElement(GoogleMapsContainer, props(items))); });
        assert.deepEqual(renderer.root.findByType(MapMock).props.locations.map(location => location.opacity), [1, 1, 1, 1]);
        act(() => { renderer.unmount(); });
    } finally {
        console.warn = originalWarn;
    }
});
