
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from './server.js';



describe('Home server', () => {

it('GET / should serve index.html', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/text\/html/);
});

  

});
