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

	test('getBaseSchema keeps every field as Airtable returned it', async () => {
		const result = {type: 'number', options: {precision: 0}};
		const responseFields = [
			...fields,
			{
				id: 'fld4', name: 'Created', type: 'createdTime', options: {result: {type: 'date', options: {dateFormat: {name: 'iso', format: 'YYYY-MM-DD'}}}},
			},
			{
				id: 'fld5', name: 'Broken count', type: 'count', options: {isValid: false, recordLinkFieldId: null, newOption: 1},
			},
			{
				id: 'fld6', name: 'Formula', type: 'formula', options: {
					isValid: true, formula: '1', referencedFieldIds: [], result,
				},
			},
			{
				id: 'fld7', name: 'Broken rollup', type: 'rollup', options: {isValid: false, result: null},
			},
			{
				id: 'fld8', name: 'Lookup', type: 'multipleLookupValues', options: {
					isValid: true, recordLinkFieldId: 'fld9', fieldIdInLinkedTable: 'fld10', result,
				},
			},
			{
				id: 'fld9', name: 'Links', type: 'multipleRecordLinks', options: {
					linkedTableId: 'tbl2', isReversed: false, prefersSingleRecordLink: false, inverseLinkFieldId: 'fld11',
				},
			},
			{
				id: 'fld12', name: 'AI', type: 'aiText', options: {},
			},
			{
				id: 'fld13', name: 'Source', type: 'externalSyncSource', options: {choices: [{id: 'sel1', name: 'A'}]},
			},
			{
				id: 'fld14', name: 'Button', type: 'button', options: {newOption: 1},
			},
			{id: 'fld15', name: 'Sort', type: 'manualSort'},
			{
				id: 'fld16', name: 'Checkbox with a new icon', type: 'checkbox', options: {icon: 'newIcon', color: 'newColor', newOption: 1},
			},
			{
				id: 'fld17', name: 'Future', type: 'someFutureType', options: {anything: [1]}, newKey: true,
			},
		];
		const reply = {
			tables: [{
				id: 'tbl123', name: 'Table', primaryFieldId: 'fld3', fields: responseFields, views: [],
			}],
		};

		expect(await serviceReplying(reply).getBaseSchema('app123')).toEqual(reply);
	});
});
