import { Schema } from 'mongoose';

const maxItems = (max, what) => ({
	validator: v => v.length <= max,
	message: `Maximum ${max} ${what} allowed.`,
});

const NsfwSchema = new Schema({
	safe: Number,
	suggestive: Number,
	questionable: Number,
	nsfw: Number,
}, { _id: false });

const ColorsSchema = new Schema({
	dominant: { type: String, lowercase: true, match: /^#[0-9a-f]{6}$/ },
	palette: [{ type: String, lowercase: true, match: /^#[0-9a-f]{6}$/ }],
}, { _id: false });

const ImageSchema = new Schema({
	path: { type: String, required: true, trim: true, match: /^\/[^\s?#]+$/ },
	width: { type: Number, required: true, min: 1 },
	height: { type: Number, required: true, min: 1 },
	hash: { type: String, lowercase: true, match: /^[0-9a-f]{64}$/ },
	nsfw: { type: NsfwSchema, default: undefined },
	colors: { type: ColorsSchema, default: undefined },
}, { _id: false });

export { ImageSchema, maxItems };
