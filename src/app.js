// Builds the Express app. Does NOT start listening - server.js does that.
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const routes = require('./routes');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');
const path = require('path');

const app = express();

app.set('trust proxy', 1);                             // Render sits in front of the API
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // safe headers
// Only the pages listed in CORS_ORIGINS may read answers in a browser.
app.use(cors({ origin: (origin, done) => done(null, !origin || env.corsOrigins.includes(origin)) }));

if (env.nodeEnv !== 'test') app.use(morgan('dev'));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Hub Contract: every endpoint lives under /api/v1
app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;