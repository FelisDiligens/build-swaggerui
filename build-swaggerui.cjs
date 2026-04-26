#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const fetch = require("sync-fetch");
const YAML = require("yaml");
const minify = require("html-minifier").minify;
const { program } = require("commander");
const pkg = require("./package.json");

program
  .name(pkg.name)
  .description(pkg.description)
  .requiredOption("-i, --input <path>", "OpenAPI documentation (yaml or json)")
  .option(
    "-o, --output <path>",
    "HTML file, defaults to the input file + .html"
  )
  .option(
    "-b, --bundle",
    "Include SwaggerUI in the standalone HTML file (for offline use). Defaults to using CDN instead."
  );

program.parse();
const options = program.opts();

const template = `
  <!DOCTYPE html>
  <!--
  Based on: https://stackoverflow.com/a/50868795
  -->
  <html>
    <head>
      {{swagger-ui-js}}
      {{swagger-ui-css}}
      <title>{{title}}</title>
      <script>
        function render() {
          var ui = SwaggerUIBundle({
            spec: {{spec}},
            dom_id: "#swagger-ui",
            presets: [
              SwaggerUIBundle.presets.apis,
              SwaggerUIBundle.SwaggerUIStandalonePreset,
            ],
          });
        }
      </script>
    </head>
    <body onload="render()">
      <div id="swagger-ui"></div>
    </body>
  </html>
`;

function fetchLatestCDN() {
  let res = fetch("https://api.cdnjs.com/libraries/swagger-ui").json();
  let asset = res.assets[0];

  if (
    !asset.files.includes("swagger-ui-bundle.min.js") ||
    !asset.files.includes("swagger-ui.min.css")
  ) {
    throw new Error(
      `cdnjs does not serve the required files for version ${asset.version}`
    );
  }

  let cdn = {
    version: asset.version,
    js: {
      url: `https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/${asset.version}/swagger-ui-bundle.min.js`,
      filename: "swagger-ui-bundle.min.js",
      integrity: asset.sri["swagger-ui-bundle.min.js"],
      content: null,
    },
    css: {
      url: `https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/${asset.version}/swagger-ui.min.css`,
      filename: "swagger-ui.min.css",
      integrity: asset.sri["swagger-ui.min.css"],
      content: null,
    },
  };
  return cdn;
}

// https://cdnjs.com/libraries/swagger-ui
let cdn = {
  version: "5.17.14",
  js: {
    url: "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui-bundle.min.js",
    filename: "swagger-ui-bundle.min.js",
    integrity:
      "sha512-7ihPQv5ibiTr0DW6onbl2MIKegdT6vjpPySyIb4Ftp68kER6Z7Yiub0tFoMmCHzZfQE9+M+KSjQndv6NhYxDgg==",
    content: null,
  },
  css: {
    url: "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui.min.css",
    filename: "swagger-ui.min.css",
    integrity:
      "sha512-+9UD8YSD9GF7FzOH38L9S6y56aYNx3R4dYbOCgvTJ2ZHpJScsahNdaMQJU/8osUiz9FPu0YZ8wdKf4evUbsGSg==",
    content: null,
  },
};

function replaceExtension(filename, extension) {
  return path.format({ ...path.parse(filename), base: "", ext: extension });
}

function minifyHTML(html) {
  return minify(html, {
    collapseWhitespace: true,
    collapseBooleanAttributes: true,
    collapseInlineTagWhitespace: true,
    removeComments: true,
    html5: true,
    minifyCSS: true,
    minifyJS: true,
    quoteCharacter: '"',
  });
}

function formatFileSize(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

try {
  // Gather options:
  const inputFile = options.input;
  const outputFile = options.output || replaceExtension(inputFile, ".html");
  const bundle = options.bundle;

  // Read OpenAPI spec file:
  let spec;
  if (inputFile.endsWith(".yaml") || inputFile.endsWith(".yml")) {
    spec = YAML.parse(fs.readFileSync(inputFile, "utf8"));
  } else if (inputFile.endsWith(".json")) {
    spec = JSON.parse(fs.readFileSync(inputFile, "utf8"));
  } else {
    throw new Error(`Unsupported file format: ${path.extname(inputFile)}`);
  }

  // Fetch current version and integrity:
  try {
    cdn = fetchLatestCDN();
  } catch (err) {
    console.error(err);
    console.log(`Falling back to ${cdn.version}`);
  }

  // If `--bundle` option is used, download SwaggerUI JavaScript and CSS:
  if (bundle) {
    if (!fs.existsSync(".cache")) {
      fs.mkdirSync(".cache");
    }
    // Download files from CDN or read already downloaded files from cache folder:
    for (const cdnFile of [cdn.js, cdn.css]) {
      const filePath = path.join(".cache", cdnFile.filename);
      if (!fs.existsSync(filePath)) {
        cdnFile.content = fetch(cdnFile.url).text();
        fs.writeFileSync(filePath, cdnFile.content);
      } else {
        cdnFile.content = fs.readFileSync(filePath, "utf8");
      }
    }
  }

  // Fill the HTML template and minify it:
  const output = minifyHTML(
    template
      .replace("{{spec}}", () => JSON.stringify(spec))
      .replace("{{title}}", () => `${spec.info.title} ${spec.info.version}`)
      .replace("{{swagger-ui-js}}", () =>
        bundle
          ? `<script>${cdn.js.content}</script>`
          : `<script src="${cdn.js.url}" integrity="${cdn.js.integrity}" crossorigin="anonymous" referrerpolicy="no-referrer"></script>`
      )
      .replace("{{swagger-ui-css}}", () =>
        bundle
          ? `<style>${cdn.css.content}</style>`
          : `<link href="${cdn.css.url}" rel="stylesheet" integrity="${cdn.css.integrity}" crossorigin="anonymous" referrerpolicy="no-referrer" />`
      )
  );

  // Write standalone HTML file:
  fs.writeFileSync(outputFile, output);
  console.log(
    `Generated ${outputFile} (${formatFileSize(fs.statSync(outputFile).size)})`
  );
} catch (err) {
  console.error(err);
  process.exit(1);
}
