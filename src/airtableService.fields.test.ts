import {
	describe, test, expect, vi,
} from 'vitest';
import {AirtableService} from './airtableService.js';

describe('AirtableService field operations', () => {
	const fields = [
		{
			id: 'fld1', name: 'Done', type: 'checkbox', options: {icon: 'check', color: 'greenBright'},
		},
		{id: 'fld2', name: 'Code', type: 'barcode'},
		{id: 'fld3', name: 'Notes', type: 'singleLineText'},
	];

	const serviceReplying = (reply: unknown) => new AirtableService(
		'test',
		'https://api.airtable.com',
		vi.fn().mockResolvedValue({ok: true, text: async () => JSON.stringify(reply)}) as typeof fetch,
	);

	test.each(fields)('createField returns the ID of a $type field', async (field) => {
		const result = await serviceReplying(field).createField('app123', 'tbl123', {name: field.name, type: field.type});

		expect(result).toEqual(field);
	});

	test.each(fields)('updateField returns the ID of a $type field', async (field) => {
		const result = await serviceReplying(field).updateField('app123', 'tbl123', field.id, {name: field.name});

		expect(result).toEqual(field);
	});
});
