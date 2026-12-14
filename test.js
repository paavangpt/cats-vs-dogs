// basic test: start the app and check the main routes
const http = require('http');
const app = require('./app');
const server = app.listen(0, async () => {
  const port = server.address().port;
  const get = p => new Promise(r => http.get(`http://localhost:${port}${p}`, res => r(res.statusCode)));
  const checks = { '/': 200, '/health': 200, '/metrics': 200, '/vote/birds': 400 };
  let failed = 0;
  for (const [p, code] of Object.entries(checks)) {
    const got = await get(p);
    console.log(`${got === code ? 'PASS' : 'FAIL'} GET ${p} -> ${got}`);
    if (got !== code) failed++;
  }
  server.close();
  process.exit(failed ? 1 : 0);
});
