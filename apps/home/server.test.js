
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from './server.js';



describe('Home server', () => {

    it('GET / should return status 200', async () => {
        const response = await request(app).get('/');

        expect(response.status).toBe(200);
    });

    it('GET / should return "working"', async () => {
        const response = await request(app).get('/');

        expect(response.text).toBe('working');
    });

});
