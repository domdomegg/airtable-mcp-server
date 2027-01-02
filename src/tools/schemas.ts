import {z} from 'zod';
import {FieldSchema} from '../types.js';

// Shared input schema fields for tools that operate on bases
export const baseId = {
	baseId: z.string().describe('The ID of the base'),
};

// Shared input schema fields for tools that operate on tables
export const tableId = {
	...baseId,
	tableId: z.string().describe('The ID or name of the table'),
};

// Shared input schema fields for tools that operate on records
export const recordId = {
	...tableId,
	recordId: z.string().describe('The ID of the record'),
};

// Detail level for table information
export const detailLevel = z.enum(['tableIdentifiersOnly', 'identifiersOnly', 'full']).describe(`Detail level for table information:
- tableIdentifiersOnly: table IDs and names
- identifiersOnly: table, field, and view IDs and names
- full: complete details including field types, descriptions, and configurations

Note for LLMs: To optimize context window usage, request the minimum detail level needed:
- Use 'tableIdentifiersOnly' when you only need to list or reference tables
- Use 'identifiersOnly' when you need to work with field or view references
- Only use 'full' when you need field types, descriptions, or other detailed configuration

If you only need detailed information on a few tables in a base with many complex tables, it might be more efficient for you to use list_tables with tableIdentifiersOnly, then describe_table with full on the specific tables you want.`);

const dateFormat = z.object({
	name: z.enum(['local', 'friendly', 'us', 'european', 'iso']).describe('us is M/D/YYYY, european is D/M/YYYY, iso is YYYY-MM-DD'),
});
const brightColor = z.enum(['greenBright', 'tealBright', 'cyanBright', 'blueBright', 'purpleBright', 'pinkBright', 'redBright', 'orangeBright', 'yellowBright', 'grayBright']);
const linkedFieldOptions = {
	recordLinkFieldId: z.string().describe('ID of the multipleRecordLinks field in this table'),
	fieldIdInLinkedTable: z.string().describe('ID of the field in the linked table'),
};

const fieldShape = <T extends z.ZodType>(types: [string, ...string[]], options: T) => z.object({type: z.enum(types), options});

// The field types Airtable documents a write format for: https://airtable.com/developers/web/api/create-field
const fieldShapes = z.union([
	z.object({
		type: z.enum([
			'singleLineText',
			'multilineText',
			'richText',
			'email',
			'url',
			'phoneNumber',
			'barcode',
			'multipleAttachments',
			'singleCollaborator',
			'multipleCollaborators',
			'createdTime',
			'createdBy',
		]),
	}).describe('Types with no options'),
	fieldShape(['number', 'percent'], z.object({
		precision: z.number().describe('Decimal places, 0-8'),
	})),
	fieldShape(['currency'], z.object({
		precision: z.number().describe('Decimal places, 0-7'),
		symbol: z.string(),
	})),
	fieldShape(['duration'], z.object({
		durationFormat: z.enum(['h:mm', 'h:mm:ss', 'h:mm:ss.S', 'h:mm:ss.SS', 'h:mm:ss.SSS']),
	})),
	fieldShape(['date'], z.object({dateFormat})),
	fieldShape(['dateTime'], z.object({
		dateFormat,
		timeFormat: z.object({name: z.enum(['12hour', '24hour'])}),
		timeZone: z.string().describe('utc, client, or an IANA name like Europe/London'),
	})),
	fieldShape(['singleSelect', 'multipleSelects'], z.object({
		choices: z.array(z.object({
			name: z.string(),
			color: z.string().optional().describe('blue, cyan, teal, green, yellow, orange, red, pink, purple or gray, followed by Light2, Light1, Bright or Dark1. For example blueLight2'),
		})),
	})),
	fieldShape(['checkbox'], z.object({
		icon: z.enum(['check', 'xCheckbox', 'star', 'heart', 'thumbsUp', 'flag', 'dot']),
		color: brightColor,
	})),
	fieldShape(['rating'], z.object({
		icon: z.enum(['star', 'heart', 'thumbsUp', 'flag', 'dot']),
		color: brightColor,
		max: z.number().describe('1-10'),
	})),
	fieldShape(['multipleRecordLinks'], z.object({
		linkedTableId: z.string(),
		viewIdForRecordSelection: z.string().optional().describe('View in the linked table to select records from'),
	})),
	fieldShape(['formula'], z.object({
		formula: z.string().describe('Refers to fields by name or ID, like {My Field}'),
	})),
	fieldShape(['count'], z.object({recordLinkFieldId: linkedFieldOptions.recordLinkFieldId})),
	fieldShape(['multipleLookupValues'], z.object(linkedFieldOptions)),
	fieldShape(['rollup'], z.object({
		...linkedFieldOptions,
		formula: z.string().describe('Aggregates the linked values, like SUM(values)'),
	})),
	fieldShape(['lastModifiedTime', 'lastModifiedBy'], z.object({
		referencedFieldIds: z.array(z.string()).describe('IDs of the fields to track. Omit to track all editable fields'),
	}).optional()),
	z.object({type: z.string()}).describe('Any other type is passed to Airtable as is. Its docs list autoNumber, button, aiText and externalSyncSource as read only'),
]);

// The shapes are only advertised, not enforced: Airtable checks the field itself, and its API changes over time.
// Validating with the union would also drop any keys it doesn't list.
export const fieldDefinition = FieldSchema.meta({anyOf: z.toJSONSchema(fieldShapes, {io: 'input'}).anyOf});
