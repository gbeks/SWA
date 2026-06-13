'use strict';

const fastify = require('fastify')({ logger: false });
const path = require('path');
const { getRoute, searchNodes, nodeById } = require('./src/router');

fastify.register(require('@fastify/compress'));
fastify.register(require('@fastify/static'), {
  root: path.join(__dirname, 'public'),
  prefix: '/',
});

// Autocomplete endpoint
fastify.get('/api/search', async (req, reply) => {
  const { q } = req.query;
  const results = searchNodes(q || '');
  return reply.send({ results });
});

// Route query endpoint
fastify.post('/api/route', async (req, reply) => {
  const { origin_id, destination_id } = req.body || {};

  if (!origin_id || !destination_id) {
    return reply.code(400).send({ error: 'origin_id and destination_id are required.' });
  }

  if (!nodeById(origin_id)) {
    return reply.code(404).send({ error: `Origin node '${origin_id}' not found.` });
  }
  if (!nodeById(destination_id)) {
    return reply.code(404).send({ error: `Destination node '${destination_id}' not found.` });
  }

  // WAT = UTC+1
  const nowWAT = new Date(Date.now() + 60 * 60 * 1000);

  const routes = getRoute(origin_id, destination_id, nowWAT);

  if (!routes || routes.length === 0) {
    return reply.send({
      routes: [],
      message: 'No direct transit routes found. Consider routing through a major hub like Oshodi or CMS.',
    });
  }

  return reply.send({ routes });
});

// All nodes (for preloading autocomplete offline)
fastify.get('/api/nodes', async (req, reply) => {
  const nodesData = require('./data/nodes.json');
  return reply.send({ nodes: nodesData.nodes.map(n => ({
    node_id: n.node_id,
    display_name: n.display_name,
    colloquial_aliases: n.colloquial_aliases,
    lga: n.lga,
  }))});
});

const PORT = process.env.PORT || 3000;
fastify.listen({ port: PORT, host: '0.0.0.0' }, (err, address) => {
  if (err) { console.error(err); process.exit(1); }
  console.log(`DanfoRoute server running at ${address}`);
});
