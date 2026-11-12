'use strict';

const {build, validTrip} = require('../../pwa-manifest.js');

const headers = {
  'Content-Type': 'application/manifest+json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Netlify-CDN-Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff'
};

exports.handler = async function (event = {}) {
  const method = event.httpMethod || 'GET';
  if (!['GET', 'HEAD'].includes(method)) {
    return {statusCode: 405, headers: {...headers, Allow: 'GET, HEAD'}, body: ''};
  }
  const query = event.queryStringParameters || {};
  const suppliedTrip = Object.hasOwn(query, 'trip');
  const suppliedLanguage = Object.hasOwn(query, 'lang');
  if ((suppliedTrip && !validTrip(query.trip)) ||
      (suppliedLanguage && !['he', 'en'].includes(query.lang))) {
    return {statusCode: 400, headers, body: ''};
  }
  const manifest = build({trip: suppliedTrip ? query.trip : undefined, language: query.lang});
  return {statusCode: 200, headers, body: method === 'HEAD' ? '' : JSON.stringify(manifest)};
};
