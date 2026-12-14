// filename: main.go
// RailFlow Estimator — optional single-binary shop server.
//
// The web app lives at the repo root (index.html, css/, js/, vendor/, fonts/)
// and works on its own from any static server (see serve.py). This server adds
// what a static server can't: shared bids and one shared parts/labor library for
// every estimator on the shop LAN, stored as plain JSON files. The server itself
// is FlowCore's (tools/flowcore/flowserver); this file only says what to serve.
//
//	go run .                      -> http://localhost:8090 (next free port if 8090 is busy)
//	go build -o railflow .        -> one file with the app embedded; copy it anywhere
//	railflow -addr :9000 -data D:\RailFlowData
//	railflow -dev                 -> serve the app files from disk (edit JS without rebuilding)
package main

import (
	"embed"

	"github.com/meistro57/railflow/tools/flowcore/flowserver"
)

// Only the app's own files are embedded / served — never main.go, data/, tools/, .git, etc.
//
//go:embed index.html css js vendor fonts
var webFS embed.FS

const version = "1.6.0" // keep in step with js/version.js (test/version.test.mjs)

func main() {
	flowserver.Run(flowserver.App{
		Name:    "RailFlow Estimator",
		Slug:    "railflow",
		Version: version,
		Port:    8090,
		FS:      webFS,
		Roots:   []string{"index.html", "css", "js", "vendor", "fonts"},
	})
}
