const http = require("http");
const fs = require("fs");
const {URL} = require("url");
const {Command} = require("commander");
const {XMLBuilder} = require("fast-xml-parser");

const program = new Command();

program
  .option("-i, --input <path>", "input JSON file (weather.json)")
  .option("-h, --host <host>", "host", "localhost")
  .option("-p, --port <port>", "port", (v) => parseInt(v, 10), 3000);

program.parse(process.argv);
const opts = program.opts();

if (!opts.input) {
  console.error("Please, specify input file");
  process.exit(1);
}
if (!fs.existsSync(opts.input)) {
  console.error("Cannot find input file");
  process.exit(1);
}

const builder = new XMLBuilder({format: true});

const server = http.createServer((req, res) => {

  const url = new URL(req.url, `http://${opts.host}:${opts.port}`);
  const minRainfallRaw = url.searchParams.get("min_rainfall");
  const wantHumidity = url.searchParams.get("humidity") === "true";

  const minRainfall = Number.isFinite(parseFloat(minRainfallRaw))
    ? parseFloat(minRainfallRaw)
    : null;

  fs.readFile(opts.input, "utf-8", (err, raw) => {
    if (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Internal server error: cannot read input file");
      return;
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      data = [];
    }

    let list = Array.isArray(data) ? data : [];

    if (minRainfall !== null) {
      list = list.filter((r) => (Number(r?.Rainfall) || 0) > minRainfall);
    }

    const records = list.map((r) => {
      const base = {
        rainfall: r?.Rainfall ?? "",
        pressure3pm: r?.Pressure3pm ?? "",
      };
      if (wantHumidity) {
        base.humidity = r?.Humidity3pm ?? "";
      }
      return base;
    });

    const xmlObj = { weather_data: { record: records } };
    const xml = builder.build(xmlObj);

    res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
    res.end(xml);
  });
});

server.listen(opts.port, opts.host, () => {
  console.log(`Server running at http://${opts.host}:${opts.port}/`);
});