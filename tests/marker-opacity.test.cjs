const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const React = require("react");
const { act, create } = require("react-test-renderer");

require("ts-node").register({ transpileOnly: true, compilerOptions: { module: "commonjs", moduleResolution: "node" } });

const originalLoad = Module._load;
const ClusterMock = () => null;
const MarkerMock = () => null;
const passthrough = ({ children }) => children;
const mapApi = {
    Map: passthrough,
    useApiIsLoaded: () => true,
    useMap: () => null
};
Module._load = function (request, parent, isMain) {
    if (request === "@vis.gl/react-google-maps") return mapApi;
    if (request === "./ClusteredMarkers") return { ClusteredMarkers: ClusterMock };
    if (request === "./Marker") return { __esModule: true, default: MarkerMock };
    if (["./InfoWindow", "./Legend", "./MapHandler"].includes(request)) return { __esModule: true, default: () => null };
    if (request === "./InfoWindowContent") return { InfoWindowContent: () => null };
    if (request === "./Polyline") return { Polyline: () => null };
    if (request === "./MapControl") return { ActionButtonsMapControl: () => null, CustomMapControl: () => null };
    return originalLoad.call(this, request, parent, isMain);
};
const Map = require("../src/components/Map").default;
Module._load = originalLoad;

test("map passes opacity to markers and to clustered feature properties on updates", () => {
    global.window = { addEventListener() {}, removeEventListener() {} };
    global.google = { maps: { ControlPosition: {}, MapTypeId: { ROADMAP: "roadmap" } } };
    const location = { guid: "one", position: { lat: 1, lng: 2 }, opacity: 0.3 };
    const props = { locations: [location], defaultLat: "0", defaultLng: "0", opt_tilt: "d0" };
    let renderer;
    try {
        act(() => { renderer = create(React.createElement(Map, props)); });
        assert.equal(renderer.root.findByType(MarkerMock).props.opacity, 0.3);

        act(() => { renderer.update(React.createElement(Map, { ...props, enableMarkerClusterer: true })); });
        assert.equal(renderer.root.findByType(ClusterMock).props.geojson.features[0].properties.opacity, 0.3);

        act(() => {
            renderer.update(React.createElement(Map, {
                ...props, enableMarkerClusterer: true, locations: [{ ...location, opacity: 0 }]
            }));
        });
        assert.equal(renderer.root.findByType(ClusterMock).props.geojson.features[0].properties.opacity, 0);
    } finally {
        if (renderer) act(() => { renderer.unmount(); });
        delete global.window;
        delete global.google;
    }
});

const clusterMap = { getZoom: () => 12 };
const ClusterIconMock = () => null;
let clusters;
let leaves;
Module._load = function (request, parent, isMain) {
    if (request === "@vis.gl/react-google-maps") return { useMap: () => clusterMap };
    if (request === "./Marker") return { __esModule: true, default: MarkerMock };
    if (request === "./FeaturesClusterMarker") return { FeaturesClusterMarker: ClusterIconMock };
    if (request === "./Polyline") return { Polyline: () => null };
    if (request === "./SuperCluster") return {
        useSupercluster: () => ({ clusters, getLeaves: () => leaves, getClusterExpansionZoom: () => 12 })
    };
    return originalLoad.call(this, request, parent, isMain);
};
const { ClusteredMarkers } = require("../src/components/ClusteredMarkers");
Module._load = originalLoad;

test("individual and spiderfied cluster markers receive their own opacity", () => {
    class LatLng {
        constructor(lat, lng) { this.latitude = lat; this.longitude = lng; }
        lat() { return this.latitude; }
        lng() { return this.longitude; }
    }
    global.google = { maps: { LatLng } };
    const feature = (guid, opacity) => ({
        type: "Feature", geometry: { type: "Point", coordinates: [2, 1] }, properties: { guid, opacity }
    });
    leaves = [feature("one", 0), feature("two", 0.6)];
    clusters = [feature("one", 0)];
    const props = { geojson: { type: "FeatureCollection", features: leaves }, radius: 20, maxZoom: 12 };
    let renderer;
    try {
        act(() => { renderer = create(React.createElement(ClusteredMarkers, props)); });
        assert.equal(renderer.root.findByType(MarkerMock).props.opacity, 0);

        clusters = [{
            type: "Feature", geometry: { type: "Point", coordinates: [2, 1] },
            properties: { cluster: true, cluster_id: 1, point_count: 2 }
        }];
        act(() => { renderer.update(React.createElement(ClusteredMarkers, props)); });
        act(() => { renderer.root.findByType(ClusterIconMock).props.onMarkerClick(null, 1); });
        assert.deepEqual(renderer.root.findAllByType(MarkerMock).map(marker => marker.props.opacity), [0, 0.6]);

        const updatedProps = {
            ...props,
            geojson: { ...props.geojson, features: [feature("one", 0.8), feature("two", 0.2)] }
        };
        act(() => { renderer.update(React.createElement(ClusteredMarkers, updatedProps)); });
        assert.deepEqual(renderer.root.findAllByType(MarkerMock).map(marker => marker.props.opacity), [0.8, 0.2]);
    } finally {
        if (renderer) act(() => { renderer.unmount(); });
        delete global.google;
    }
});
