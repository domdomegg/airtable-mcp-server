import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {
	describe, test, expect, vi, beforeEach, afterEach,
} from 'vitest';
import type {
	JSONRPCMessage, JSONRPCRequest, JSONRPCResponse, Tool,
} from '@modelcontextprotocol/sdk/types.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import type {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import type {IAirtableService} from './types.js';
import {createServer} from './index.js';

describe('AirtableMCPServer', () => {
	let server: McpServer;
	let mockAirtableService: IAirtableService;
	let serverTransport: InMemoryTransport;
	let clientTransport: InMemoryTransport;

	beforeEach(async () => {
		vi.clearAllMocks();

		// Create mock AirtableService
		mockAirtableService = {
			listBases: vi.fn().mockResolvedValue({
				bases: [
					{id: 'base1', name: 'Test Base', permissionLevel: 'create'},
				],
			}),
			getBaseSchema: vi.fn().mockResolvedValue({
				tables: [
					{
						id: 'tbl1',
						name: 'Test Table',
						description: 'Test Description',
						fields: [],
						views: [],
						primaryFieldId: 'fld1',
					},
				],
			}),
			listRecords: vi.fn().mockResolvedValue([
				{id: 'rec1', fields: {name: 'Test Record'}},
			]),
			getRecord: vi.fn().mockResolvedValue({
				id: 'rec1',
				fields: {name: 'Test Record'},
			}),
			createRecord: vi.fn().mockResolvedValue({
				id: 'rec1',
				fields: {name: 'New Record'},
			}),
			updateRecords: vi.fn().mockResolvedValue([
				{id: 'rec1', fields: {name: 'Updated Record'}},
			]),
			deleteRecords: vi.fn().mockResolvedValue([
				{id: 'rec1', deleted: true},
			]),
			createTable: vi.fn().mockResolvedValue({
				id: 'tbl1',
				name: 'New Table',
				fields: [],
			}),
			updateTable: vi.fn().mockResolvedValue({
				id: 'tbl1',
				name: 'Updated Table',
				fields: [],
			}),
			createField: vi.fn().mockResolvedValue({
				id: 'fld1',
				name: 'New Field',
				type: 'singleLineText',
			}),
			updateField: vi.fn().mockResolvedValue({
				id: 'fld1',
				name: 'Updated Field',
				type: 'singleLineText',
			}),
			searchRecords: vi.fn().mockResolvedValue([
				{id: 'rec1', fields: {name: 'Test Result'}},
			]),
			createComment: vi.fn().mockResolvedValue({
				id: 'com123',
				createdTime: '2021-03-01T09:00:00.000Z',
				lastUpdatedTime: null,
				text: 'Test comment',
				author: {
					id: 'usr123',
					email: 'test@example.com',
					name: 'Test User',
				},
			}),
			listComments: vi.fn().mockResolvedValue({
				comments: [
					{
						id: 'com123',
						createdTime: '2021-03-01T09:00:00.000Z',
						lastUpdatedTime: null,
						text: 'Test comment',
						author: {
							id: 'usr123',
							email: 'test@example.com',
							name: 'Test User',
						},
					},
				],
				offset: null,
			}),
		};

		// Create server instance with test transport
		server = createServer({airtableService: mockAirtableService});
		[serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
		await server.connect(serverTransport);
	});

	const sendRequest = async (message: JSONRPCRequest): Promise<JSONRPCResponse> => new Promise((resolve, reject) => {
		// Set up response handler
		clientTransport.onmessage = (response: JSONRPCMessage) => {
			resolve(response as JSONRPCResponse);
		};

		clientTransport.onerror = (err: Error) => {
			reject(err);
		};

		clientTransport.send(message).catch((err: unknown) => {
			reject(err instanceof Error ? err : new Error(String(err)));
		});
	});

	describe('server functionality', () => {
		test('reports the package.json version, not a hardcoded literal', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'initialize',
				params: {
					protocolVersion: '2024-11-05',
					capabilities: {},
					clientInfo: {name: 'test', version: '0.0.0'},
				},
			});

			const {version: pkgVersion} = JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as {version: string};

			expect((response.result.serverInfo as {version: string}).version).toBe(pkgVersion);
		});

		test('handles list_tools request', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/list',
				params: {},
			});

			expect((response.result.tools as Tool[]).length).toBe(16);
			expect((response.result.tools as Tool[])[0]).toMatchObject({
				name: expect.any(String),
				description: expect.any(String),
				inputSchema: expect.objectContaining({
					type: 'object',
				}),
			});
		});

		test('manifest.json lists exactly the registered tools', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/list',
				params: {},
			});

			const registered = (response.result.tools as Tool[]).map((t) => t.name).sort();

			const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../manifest.json', import.meta.url)), 'utf8')) as {tools: {name: string}[]};
			const listed = manifest.tools.map((t) => t.name).sort();

			expect(listed).toEqual(registered);
		});

		test('create_field and create_table advertise the options of each field type', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/list',
				params: {},
			});

			const inputSchema = (name: string) => (response.result.tools as Tool[]).find((t) => t.name === name)?.inputSchema;
			const field = {
				type: 'object',
				required: ['name', 'type'],
				anyOf: expect.arrayContaining([
					{
						type: 'object',
						properties: {
							type: {type: 'string', enum: ['number', 'percent']},
							options: {
								type: 'object',
								properties: {precision: {type: 'number', description: expect.any(String)}},
								required: ['precision'],
							},
						},
						required: ['type', 'options'],
					},
					// Lets clients that check arguments against the schema send types that aren't listed
					{
						type: 'object',
						properties: {type: {type: 'string'}},
						required: ['type'],
						description: expect.any(String),
					},
				]),
			};

			expect(inputSchema('create_field')).toMatchObject({type: 'object', properties: {nested: {properties: {field}}}});
			expect(inputSchema('create_table')).toMatchObject({type: 'object', properties: {fields: {type: 'array', items: field}}});
			expect(JSON.stringify(response.result.tools)).not.toContain('$ref');
		});

		test.each([
			['an unlisted type', {
				name: 'A', type: 'someFutureType', options: {anything: [1]}, newKey: true,
			}],
			['a listed type with unlisted options', {
				name: 'A', type: 'singleSelect', options: {choices: [{id: 'sel1', name: 'B', newKey: 1}], newKey: 1},
			}],
			['a type with options it does not normally have', {name: 'A', type: 'barcode', options: {newKey: 1}}],
			['missing options', {name: 'A', type: 'number'}],
			['invalid options', {name: 'A', type: 'checkbox', options: {icon: 'newIcon'}}],
		])('create_field and create_table pass on %s unchanged', async (_, field) => {
			const call = async (name: string, args: Record<string, unknown>) => sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/call',
				params: {name, arguments: args},
			});

			await call('create_field', {baseId: 'base1', tableId: 'tbl1', nested: {field}});
			await call('create_table', {baseId: 'base1', name: 'Table', fields: [field]});

			expect(mockAirtableService.createField).toHaveBeenCalledWith('base1', 'tbl1', field);
			expect(mockAirtableService.createTable).toHaveBeenCalledWith('base1', 'Table', [field], undefined);
		});

		test('handles list_records tool call', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/call',
				params: {
					name: 'list_records',
					arguments: {
						baseId: 'base1',
						tableId: 'tbl1',
						maxRecords: 100,
					},
				},
			});

			expect(response.result).toEqual({
				content: [{
					type: 'text',
					text: JSON.stringify({
						records: [{id: 'rec1', fields: {name: 'Test Record'}}],
					}, null, 2),
				}],
				structuredContent: {
					records: [{id: 'rec1', fields: {name: 'Test Record'}}],
				},
			});
		});

		test.each(['tbl1', 'Test Table'])('handles describe_table tool call with table ID or name: %s', async (tableId) => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/call',
				params: {
					name: 'describe_table',
					arguments: {
						baseId: 'base1',
						tableId,
						detailLevel: 'tableIdentifiersOnly',
					},
				},
			});

			expect(response.result.structuredContent).toEqual({
				table: {id: 'tbl1', name: 'Test Table'},
			});
		});

		test('handles create_comment tool call', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/call',
				params: {
					name: 'create_comment',
					arguments: {
						baseId: 'base1',
						tableId: 'tbl1',
						recordId: 'rec1',
						text: 'Test comment',
					},
				},
			});

			expect(mockAirtableService.createComment).toHaveBeenCalledWith(
				'base1',
				'tbl1',
				'rec1',
				'Test comment',
				undefined,
			);

			expect(response.result).toEqual({
				content: [{
					type: 'text',
					text: JSON.stringify({
						comment: {
							id: 'com123',
							createdTime: '2021-03-01T09:00:00.000Z',
							lastUpdatedTime: null,
							text: 'Test comment',
							author: {
								id: 'usr123',
								email: 'test@example.com',
								name: 'Test User',
							},
						},
					}, null, 2),
				}],
				structuredContent: {
					comment: {
						id: 'com123',
						createdTime: '2021-03-01T09:00:00.000Z',
						lastUpdatedTime: null,
						text: 'Test comment',
						author: {
							id: 'usr123',
							email: 'test@example.com',
							name: 'Test User',
						},
					},
				},
			});
		});

		test('handles create_comment tool call with parent comment', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/call',
				params: {
					name: 'create_comment',
					arguments: {
						baseId: 'base1',
						tableId: 'tbl1',
						recordId: 'rec1',
						text: 'Reply comment',
						parentCommentId: 'com123',
					},
				},
			});

			expect(mockAirtableService.createComment).toHaveBeenCalledWith(
				'base1',
				'tbl1',
				'rec1',
				'Reply comment',
				'com123',
			);

			expect(response.result).toEqual({
				content: [{
					type: 'text',
					text: JSON.stringify({
						comment: {
							id: 'com123',
							createdTime: '2021-03-01T09:00:00.000Z',
							lastUpdatedTime: null,
							text: 'Test comment',
							author: {
								id: 'usr123',
								email: 'test@example.com',
								name: 'Test User',
							},
						},
					}, null, 2),
				}],
				structuredContent: {
					comment: {
						id: 'com123',
						createdTime: '2021-03-01T09:00:00.000Z',
						lastUpdatedTime: null,
						text: 'Test comment',
						author: {
							id: 'usr123',
							email: 'test@example.com',
							name: 'Test User',
						},
					},
				},
			});
		});

		test('handles list_comments tool call', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/call',
				params: {
					name: 'list_comments',
					arguments: {
						baseId: 'base1',
						tableId: 'tbl1',
						recordId: 'rec1',
					},
				},
			});

			expect(mockAirtableService.listComments).toHaveBeenCalledWith(
				'base1',
				'tbl1',
				'rec1',
				undefined,
				undefined,
			);

			expect(response.result).toEqual({
				content: [{
					type: 'text',
					text: JSON.stringify({
						comments: [{
							id: 'com123',
							createdTime: '2021-03-01T09:00:00.000Z',
							lastUpdatedTime: null,
							text: 'Test comment',
							author: {
								id: 'usr123',
								email: 'test@example.com',
								name: 'Test User',
							},
						}],
						offset: null,
					}, null, 2),
				}],
				structuredContent: {
					comments: [{
						id: 'com123',
						createdTime: '2021-03-01T09:00:00.000Z',
						lastUpdatedTime: null,
						text: 'Test comment',
						author: {
							id: 'usr123',
							email: 'test@example.com',
							name: 'Test User',
						},
					}],
					offset: null,
				},
			});
		});

		test('handles list_comments tool call with pagination', async () => {
			const response = await sendRequest({
				jsonrpc: '2.0',
				id: '1',
				method: 'tools/call',
				params: {
					name: 'list_comments',
					arguments: {
						baseId: 'base1',
						tableId: 'tbl1',
						recordId: 'rec1',
						pageSize: 50,
						offset: 'offset123',
					},
				},
			});

			expect(mockAirtableService.listComments).toHaveBeenCalledWith(
				'base1',
				'tbl1',
				'rec1',
				50,
				'offset123',
			);

			expect(response.result).toEqual({
				content: [{
					type: 'text',
					text: JSON.stringify({
						comments: [{
							id: 'com123',
							createdTime: '2021-03-01T09:00:00.000Z',
							lastUpdatedTime: null,
							text: 'Test comment',
							author: {
								id: 'usr123',
								email: 'test@example.com',
								name: 'Test User',
							},
						}],
						offset: null,
					}, null, 2),
				}],
				structuredContent: {
					comments: [{
						id: 'com123',
						createdTime: '2021-03-01T09:00:00.000Z',
						lastUpdatedTime: null,
						text: 'Test comment',
						author: {
							id: 'usr123',
							email: 'test@example.com',
							name: 'Test User',
						},
					}],
					offset: null,
				},
			});
		});
	});

	afterEach(async () => {
		await server.close();
	});
});
