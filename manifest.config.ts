import { defineManifest } from "@crxjs/vite-plugin";

export default defineManifest({
    manifest_version: 3,
    name: "Fila LinkedIn",
    version: "0.1.1",
    minimum_chrome_version: "116",
    description: "Monta uma fila diária de conexões e deixa um clique humano em cada convite, com ou sem nota.",
    icons: {
        "16": "icons/icon-16.png",
        "32": "icons/icon-32.png",
        "48": "icons/icon-48.png",
        "128": "icons/icon-128.png"
    },
    action: {
        default_title: "Abrir a fila do dia",
        default_icon: {
            "16": "icons/icon-16.png",
            "32": "icons/icon-32.png",
            "48": "icons/icon-48.png",
            "128": "icons/icon-128.png"
        }
    },
    side_panel: {
        default_path: "src/sidepanel/index.html"
    },
    background: {
        service_worker: "src/background/service-worker.ts",
        type: "module"
    },
    permissions: [
        "storage",
        "sidePanel",
        "tabs"
    ],
    host_permissions: [
        "https://www.linkedin.com/*"
    ],
    content_scripts: [
        {
            matches: [
                "https://www.linkedin.com/*"
            ],
            js: [
                "src/content/main.ts"
            ],
            run_at: "document_idle"
        }
    ]
});
