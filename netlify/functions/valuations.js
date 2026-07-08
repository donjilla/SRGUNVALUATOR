// GET    /api/valuations         -> list all saved valuation records, newest first
// POST   /api/valuations         -> save a new valuation record (body = record fields)
// DELETE /api/valuations?id=...  -> remove a record
//
// Uses Netlify Blobs for storage. No extra setup is required when this site is
// deployed on Netlify — the store is automatically scoped to the site.

const { getStore } = require('@netlify/blobs');

exports.handler = async (event) => {
  const store = getStore('valuations');

  if (event.httpMethod === 'GET') {
    const { blobs } = await store.list();
    const records = await Promise.all(
      blobs.map((b) => store.get(b.key, { type: 'json' }))
    );
    records.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    return {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(records)
    };
  }

  if (event.httpMethod === 'POST') {
    let payload;
    try {
      payload = JSON.parse(event.body || '{}');
    } catch (err) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON body.' }) };
    }

    if (!payload.make || !payload.model) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Make and model are required.' }) };
    }

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const record = { id, timestamp: new Date().toISOString(), ...payload };
    await store.setJSON(id, record);

    return {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(record)
    };
  }

  if (event.httpMethod === 'DELETE') {
    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing id query parameter.' }) };
    }
    await store.delete(id);
    return { statusCode: 200, body: JSON.stringify({ deleted: id }) };
  }

  return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
};
