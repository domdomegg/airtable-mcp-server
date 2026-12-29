import {
	describe, expect, test, vi,
} from 'vitest';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import {createServer} from '../index.js';
import type {IAirtableService} from '../types.js';

describe('list_comments', () => {
	test('returns the mentions and reactions of a comment', async () => {
		const response = {
			comments: [{
				id: 'com1',
				createdTime: '2026-12-01T09:00:00.000Z',
				lastUpdatedTime: null,
				text: '@[usrAlice] can you approve this?',
				author: {id: 'usrBob', email: 'bob@example.com', name: 'Bob'},
				mentioned: {
					usrAlice: {
						type: 'user', id: 'usrAlice', displayName: 'Alice', email: 'alice@example.com',
					},
				},
				reactions: [{
					emoji: {unicodeCharacter: '👍'},
					reactingUser: {userId: 'usrAlice', email: 'alice@example.com', name: 'Alice'},
				}],
			}],
			offset: null,
		};
		const airtableService = {listComments: vi.fn().mockResolvedValue(response)} as unknown as IAirtableService;
		const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
		const client = new Client({name: 'test', version: '1.0.0'});
		await createServer({airtableService}).connect(serverTransport);
		await client.connect(clientTransport);

		const result = await client.callTool({
			name: 'list_comments',
			arguments: {baseId: 'app1', tableId: 'tbl1', recordId: 'rec1'},
		});

		expect(result.structuredContent).toEqual(response);
		await client.close();
	});
});
