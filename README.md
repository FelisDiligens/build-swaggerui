# Build Swagger UI from OpenAPI document

Pass an OpenAPI JSON or YAML file to the program and get a standalone HTML file.

![](demo.png)

**Installation:**

```bash
git clone https://github.com/FelisDiligens/build-swaggerui.git
cd build-swaggerui
npm i
npm i -g .
```

**Usage:**

```txt
Usage: build-swaggerui [options]

Generates a standalone HTML page with SwaggerUI from an OpenAPI yaml or json

Options:
  -i, --input <path>   OpenAPI documentation (yaml or json)
  -o, --output <path>  HTML file, defaults to the input file + .html
  -b, --bundle         Include SwaggerUI in the standalone HTML file (for offline use). Defaults to using CDN instead.
  -h, --help           display help for command
```

**Usage example:**

```bash
# Generate a bundled HTML for offline viewing:
build-swaggerui -i path/to/openapi.yaml -o path/to/output.html -b
```

**Development:**

```bash
git clone https://github.com/FelisDiligens/build-swaggerui.git
cd build-swaggerui
npm i
npm link
```

`npm link` creates a symlink to the project so `build-swaggerui` is available globally.
To "unlink" it, remove the package globally: `npm r -g build-swaggerui`.
