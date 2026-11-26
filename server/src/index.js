const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const port = Number(process.env.PORT) || 4000;
const mongoUri = process.env.MONGO_URI;
const inferenceUrl = process.env.INFERENCE_URL;

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/proteins', require('./routes/proteins'));
app.use('/api/search', require('./routes/search'));

app.get('/api/health', async (req, res) => {
  let inference = 'unknown';
  try {
    const probe = await fetch(`${inferenceUrl}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    inference = probe.ok ? 'up' : `http ${probe.status}`;
  } catch (err) {
    // Expected on a cold start: the model download takes several minutes.
    inference = `down (${err.message})`;
  }

  res.json({
    status: 'ok',
    mongo: mongoose.connection.readyState === 1 ? 'up' : 'down',
    inference,
  });
});

// Non-fatal: the API still serves external data sources without mongo.
mongoose
  .connect(mongoUri)
  .then(() => console.log('mongo connected'))
  .catch((err) => console.error('mongo connection failed:', err.message));

app.listen(port, () => console.log(`server listening on ${port}`));
