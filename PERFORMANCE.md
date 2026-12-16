# Performance-first rendering

The default profile uses CSS and works without WebGL. Enable optical rendering with `setGlassRendering('optical')` before mounting the app.

## Browser measurements

    npm ci
    npm run build
    npm run perf

The runner writes `perf-report.json` with home page paint times, drag frame intervals, and idle WebGL draw counts on the button documentation page. It uses headless Chromium with SwiftShader. Measure on physical hardware separately for device-specific results.