import {type Transport} from '@modelcontextprotocol/sdk/shared/transport.js';
import {z} from 'zod';

// Zod schemas for API responses
export const BaseSchema = z.object({
	id: z.string(),
	name: z.string(),
	permissionLevel: z.string(),
});

export const ListBasesResponseSchema = z.object({
	bases: z.array(BaseSchema),
	offset: z.string().optional(),
});

export const FieldOptionsSchema = z.looseObject({
	isReversed: z.boolean().optional(),
	inverseLinkFieldId: z.string().optional(),
	linkedTableId: z.string().optional(),
	prefersSingleRecordLink: z.boolean().optional(),
	color: z.string().optional(),
	icon: z.string().optional(),
});

// Deliberately loose. Options vary by type and Airtable adds new types, so unknown types and keys are kept as they are.
export const FieldSchema = z.looseObject({
	name: z.string(),
	type: z.string(),
	description: z.string().optional(),
});

// A field as Airtable returns it
export const FieldResponseSchema = FieldSchema.extend({id: z.string()});

export const ViewSchema = z.object({
	id: z.string(),
	name: z.string(),
	type: z.string(),
});

export const TableSchema = z.object({
	id: z.string(),
	name: z.string(),
	description: z.string().optional(),
	primaryFieldId: z.string(),
	fields: z.array(FieldResponseSchema),
	views: z.array(ViewSchema),
});

export const BaseSchemaResponseSchema = z.object({
	tables: z.array(TableSchema),
});

// Zod schemas for tool arguments
export const ListRecordsArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	view: z.string().optional().describe('View name or ID to use for filtering and sorting records. If provided, the view\'s filters and sorts will be applied.'),
	maxRecords: z.number().optional().describe('Maximum number of records to return. Defaults to 100.'),
	filterByFormula: z.string().optional().describe('Airtable formula to filter records'),
	fields: z.array(z.string()).optional().describe('An array of field names or IDs to include in the response. Omit this to return all fields, which is usually what you want. Only set it if the table has many fields and you don\'t need most of them, AND you already know the exact field names or IDs (e.g. from describe_table) - guessing them will silently return the wrong data.'),
	sort: z.array(z.object({
		field: z.string().describe('Field name to sort by'),
		direction: z.enum(['asc', 'desc']).optional().describe('Sort direction. Defaults to asc (ascending)'),
	})).optional().describe('Specifies how to sort the records'),
});

export const SearchRecordsArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	view: z.string().optional().describe('View name or ID to use for filtering and sorting records. If provided, the view\'s filters and sorts will be applied.'),
	searchTerm: z.string().describe('Text to search for in records'),
	fieldIds: z.array(z.string()).optional().describe('Specific field ids to search in. If not provided, searches all text-based fields.'),
	maxRecords: z.number().optional().describe('Maximum number of records to return. Defaults to 100.'),
});

export const TableDetailLevelSchema = z.enum(['tableIdentifiersOnly', 'identifiersOnly', 'full']).describe(`Detail level for table information:
- tableIdentifiersOnly: table IDs and names
- identifiersOnly: table, field, and view IDs and names
- full: complete details including field types, descriptions, and configurations

Note for LLMs: To optimize context window usage, request the minimum detail level needed:
- Use 'tableIdentifiersOnly' when you only need to list or reference tables
- Use 'identifiersOnly' when you need to work with field or view references
- Only use 'full' when you need field types, descriptions, or other detailed configuration

If you only need detailed information on a few tables in a base with many complex tables, it might be more efficient for you to use list_tables with tableIdentifiersOnly, then describe_table with full on the specific tables you want.`);

export const DescribeTableArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	detailLevel: TableDetailLevelSchema.optional().default('full'),
});

export const ListTablesArgsSchema = z.object({
	baseId: z.string(),
	detailLevel: TableDetailLevelSchema.optional().default('full'),
});

export const GetRecordArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	recordId: z.string(),
});

export const CreateRecordArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	fields: z.record(z.string(), z.any()),
});

export const UpdateRecordsArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	records: z.array(z.object({
		id: z.string(),
		fields: z.record(z.string(), z.any()),
	})),
});

export const DeleteRecordsArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	recordIds: z.array(z.string()),
});

export const UpdateTableArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	name: z.string().optional(),
	description: z.string().optional(),
});

export const UpdateFieldArgsSchema = z.object({
	baseId: z.string(),
	tableId: z.string(),
	fieldId: z.string(),
	name: z.string().optional(),
	description: z.string().optional(),
});

// Comment schemas
export const CommentAuthorSchema = z.object({
	id: z.string().describe('A user ID'),
	email: z.string(),
	name: z.string().optional(),
});

export const CommentReactionSchema = z.object({
	emoji: z.object({
		unicodeCharacter: z.string(),
	}),
	reactingUser: z.object({
		userId: z.string().describe('A user ID'),
		email: z.string(),
		name: z.string().optional(),
	}),
});

export const CommentSchema = z.object({
	id: z.string().describe('A comment ID'),
	createdTime: z.string().describe('A date timestamp in the ISO format'),
	lastUpdatedTime: z.string().nullable().describe('A date timestamp in the ISO format, or null if not updated'),
	text: z.string().describe('The comment text'),
	author: CommentAuthorSchema,
	parentCommentId: z.string().optional().describe('The comment ID of the parent comment, if this is a threaded reply'),
	mentioned: z.record(z.string(), z.any()).optional().describe('User mentions in the comment'),
	reactions: z.array(CommentReactionSchema).optional().describe('List of reactions on this comment'),
});

export const ListCommentsResponseSchema = z.object({
	comments: z.array(CommentSchema),
	offset: z.string().nullable(),
});

export const CreateCommentArgsSchema = z.object({
	baseId: z.string().describe('The ID of the base'),
	tableId: z.string().describe('The ID or name of the table'),
	recordId: z.string().describe('The ID of the record'),
	text: z.string().describe('The comment text'),
	parentCommentId: z.string().optional().describe('Optional parent comment ID for threaded replies'),
});

export const ListCommentsArgsSchema = z.object({
	baseId: z.string().describe('The ID of the base'),
	tableId: z.string().describe('The ID or name of the table'),
	recordId: z.string().describe('The ID of the record'),
	pageSize: z.number().optional().describe('Number of comments to return (max 100, default 100)'),
	offset: z.string().optional().describe('Offset for pagination'),
});

export type ListBasesResponse = z.infer<typeof ListBasesResponseSchema>;
export type BaseSchemaResponse = z.infer<typeof BaseSchemaResponseSchema>;
export type Base = z.infer<typeof BaseSchema>;
export type Table = z.infer<typeof TableSchema>;
export type Field = z.infer<typeof FieldSchema>;
export type Comment = z.infer<typeof CommentSchema>;
export type ListCommentsResponse = z.infer<typeof ListCommentsResponseSchema>;

export type FieldSet = Record<string, any>;
export const AirtableRecordSchema = z.object({id: z.string(), fields: z.record(z.string(), z.any())});
export type AirtableRecord = z.infer<typeof AirtableRecordSchema>;

export type ListRecordsOptions = {
	view?: z.infer<typeof ListRecordsArgsSchema.shape.view>;
	maxRecords?: z.infer<typeof ListRecordsArgsSchema.shape.maxRecords>;
	filterByFormula?: z.infer<typeof ListRecordsArgsSchema.shape.filterByFormula>;
	sort?: z.infer<typeof ListRecordsArgsSchema.shape.sort>;
	fields?: z.infer<typeof ListRecordsArgsSchema.shape.fields>;
};

export type IAirtableService = {
	listBases(): Promise<ListBasesResponse>;
	getBaseSchema(baseId: string): Promise<BaseSchemaResponse>;
	listRecords(baseId: string, tableId: string, options?: ListRecordsOptions): Promise<AirtableRecord[]>;
	getRecord(baseId: string, tableId: string, recordId: string): Promise<AirtableRecord>;
	createRecord(baseId: string, tableId: string, fields: FieldSet): Promise<AirtableRecord>;
	updateRecords(baseId: string, tableId: string, records: {id: string; fields: FieldSet}[]): Promise<AirtableRecord[]>;
	deleteRecords(baseId: string, tableId: string, recordIds: string[]): Promise<{id: string}[]>;
	createTable(baseId: string, name: string, fields: Field[], description?: string): Promise<Table>;
	updateTable(baseId: string, tableId: string, updates: {name?: string | undefined; description?: string | undefined}): Promise<Table>;
	createField(baseId: string, tableId: string, field: Field): Promise<Field & {id: string}>;
	updateField(baseId: string, tableId: string, fieldId: string, updates: {name?: string | undefined; description?: string | undefined}): Promise<Field & {id: string}>;
	searchRecords(baseId: string, tableId: string, searchTerm: string, fieldIds?: string[], maxRecords?: number, view?: string): Promise<AirtableRecord[]>;
	createComment(baseId: string, tableId: string, recordId: string, text: string, parentCommentId?: string): Promise<Comment>;
	listComments(baseId: string, tableId: string, recordId: string, pageSize?: number, offset?: string): Promise<ListCommentsResponse>;
	uploadAttachment(
		baseId: string,
		recordId: string,
		attachmentFieldIdOrName: string,
		file: string,
		filename: string,
		contentType: string,
	): Promise<AirtableRecord>;
};

export type IAirtableMCPServer = {
	connect(transport: Transport): Promise<void>;
};
