const express = require('express');
const client = require('prom-client');
const { MongoClient } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3000;
const VERSION = process.env.APP_VERSION || 'v1';
const TITLE = process.env.APP_TITLE || 'Cats vs Dogs';
const MONGO_URL = process.env.MONGO_URL;

// prometheus metrics
client.collectDefaultMetrics();
const requests = new client.Counter({ name: 'http_requests_total', help: 'Total HTTP requests', labelNames: ['path'] });
app.use((req, res, next) => { requests.inc({ path: req.path }); next(); });

// votes are kept in memory, or in MongoDB when MONGO_URL is set
let votes = { cats: 0, dogs: 0 };
let col = null;
if (MONGO_URL) {
  MongoClient.connect(MONGO_URL).then(c => {
    col = c.db('catsdogs').collection('votes');
    console.log('Connected to MongoDB');
  }).catch(e => console.log('Mongo error:', e.message));
}

async function getVotes() {
  if (!col) return votes;
  const out = { cats: 0, dogs: 0 };
  for (const d of await col.find().toArray()) out[d._id] = d.count;
  return out;
}

app.get('/', async (req, res) => {
  const v = await getVotes();
  res.send(`<!DOCTYPE html><html><head><title>${TITLE}</title>
<style>body{font-family:Arial;text-align:center;background:#f4f6fb;padding-top:60px}
a{display:inline-block;margin:15px;padding:20px 40px;font-size:28px;border-radius:12px;color:#fff;text-decoration:none}
.c{background:#e67e22}.d{background:#2980b9}</style></head>
<body><h1>${TITLE} &#128049; vs &#128054;</h1><p>Version: <b>${VERSION}</b> | Pod: ${require('os').hostname()} | DB: ${col ? 'MongoDB' : 'memory'}</p>
<a class="c" href="/vote/cats">Cats (${v.cats})</a><a class="d" href="/vote/dogs">Dogs (${v.dogs})</a><footer style="margin-top:40px;color:#777">Made by Paavan Gupta (2547238)</footer></body></html>`);
});

app.get('/vote/:pet', async (req, res) => {
  const pet = req.params.pet;
  if (!['cats', 'dogs'].includes(pet)) return res.status(400).send('Invalid vote');
  if (col) await col.updateOne({ _id: pet }, { $inc: { count: 1 } }, { upsert: true });
  else votes[pet]++;
  res.redirect('/');
});

app.get('/health', (req, res) => res.json({ status: 'ok', version: VERSION }));
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

if (require.main === module) app.listen(PORT, () => console.log(`Cats vs Dogs ${VERSION} running on port ${PORT}`));
module.exports = app;
